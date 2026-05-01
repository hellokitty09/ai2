import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import prisma from '@/lib/prisma'
import OpenAI from 'openai'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

const triageSystem = `You are Sahay, a warm clinical triage assistant for the Indian AHCS system. Speak briefly (1-3 sentences), with empathy. Ask one focused follow-up at a time about: symptom location, duration, severity (1-10), associated symptoms.

After 1-3 turns, when you have enough signal, output a JSON object on the LAST line of your response in this exact form (and ONLY at the end):
\`\`\`json
{"triage":"red|yellow|green","confidence":0.0-1.0,"reason":"short clinical reason","redFlags":["..."],"recommend":"short next step"}
\`\`\`
Rules: chest pain + radiation/sweating, stroke signs (FAST), severe breathing trouble, anaphylaxis, severe bleeding, suicidal ideation → RED. Moderate but non-life-threatening (high fever 3+ days, persistent vomiting, moderate injury) → YELLOW. Mild self-limiting (cold, mild ache, minor rash) → GREEN. If confidence < 0.7, default to YELLOW.`

const bookingSystem = `You are Sahay, a friendly appointment booking assistant for an Indian hospital using HIS over OAuth 2.0. Be concise. Ask the patient for department/specialty if not given. When ready to show slots, end your reply with a JSON block on its own line:
\`\`\`json
{"action":"showSlots","department":"...","slots":[{"id":"S1","doctor":"Dr. ...","time":"Tue 30 Apr, 10:30 AM","mode":"In-person|Tele"}]}
\`\`\`
Provide exactly 3 plausible slots across the next 3 days. After user confirms a slot, respond with confirmation and JSON {"action":"booked","bookingId":"BK-...","slot":{...}}.`

const medsSystem = `You are Sahay, a medication reminder assistant. Help the patient set up a reminder. Ask only what's missing: drug name, dose, frequency (e.g. "twice daily"), times, channel (WhatsApp/SMS). When complete, end with:
\`\`\`json
{"action":"reminderSet","drug":"...","dose":"...","schedule":["08:00","20:00"],"channel":"WhatsApp"}
\`\`\`
Be warm, very brief (1-2 sentences).`

const systems = { triage: triageSystem, booking: bookingSystem, meds: medsSystem }

function extractJson(text) {
  const fence = text.match(/```json\s*([\s\S]*?)```/i)
  const raw = fence ? fence[1] : (text.match(/\{[\s\S]*\}\s*$/)?.[0] ?? null)
  if (!raw) return { clean: text, data: null }
  try {
    const data = JSON.parse(raw)
    const clean = text.replace(/```json[\s\S]*?```/i, '').replace(/\{[\s\S]*\}\s*$/, '').trim()
    return { clean: clean || text.replace(raw, '').trim(), data }
  } catch {
    return { clean: text, data: null }
  }
}

export async function POST(req) {
  try {
    const session = await auth()
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { messages, mode } = await req.json()

    const systemPrompt = systems[mode] || systems.triage

    const hasApiKey = process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your-openai-api-key-here'

    let replyText

    if (hasApiKey) {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages,
        ],
        max_tokens: 500,
      })
      replyText = completion.choices[0].message.content
    } else {
      // Demo mode — return realistic mock responses
      replyText = getDemoResponse(mode, messages)
    }

    const { clean, data } = extractJson(replyText)

    // Persist triage results to DB
    if (mode === 'triage' && data?.triage && session.user?.id) {
      try {
        const patient = await prisma.patientProfile.findFirst({
          where: { userId: session.user.id },
        })
        if (patient) {
          const userMessages = messages.filter(m => m.role === 'user').map(m => m.content).join('; ')
          const tc = await prisma.triageCase.create({
            data: {
              patientId: patient.id,
              symptom: userMessages.slice(0, 500),
              level: data.triage.toUpperCase(),
              confidence: data.confidence || 0.7,
              reason: data.reason || '',
              recommend: data.recommend || '',
              redFlags: JSON.stringify(data.redFlags || []),
            },
          })
          await prisma.auditLog.create({
            data: {
              event: `Triage ${data.triage.toUpperCase()} · confidence ${Math.round((data.confidence || 0.7) * 100)}%`,
              code: 'FR-07.1',
              triageCaseId: tc.id,
            },
          })
          if (data.triage === 'red') {
            await prisma.auditLog.create({
              data: {
                event: `Triage RED · SOS dispatched to Doctor Dashboard`,
                code: 'FR-10.1',
                triageCaseId: tc.id,
              },
            })
          }
        }
      } catch (dbErr) {
        console.error('DB write error:', dbErr)
      }
    }

    // Persist appointments
    if (mode === 'booking' && data?.action === 'booked' && session.user?.id) {
      try {
        const patient = await prisma.patientProfile.findFirst({
          where: { userId: session.user.id },
        })
        if (patient) {
          await prisma.appointment.create({
            data: {
              patientId: patient.id,
              doctor: data.slot?.doctor || 'Unknown',
              time: data.slot?.time || '',
              mode: data.slot?.mode || 'In-person',
              department: data.department || '',
            },
          })
          await prisma.auditLog.create({
            data: {
              event: `Booking confirmed · ${data.slot?.doctor} · ${data.slot?.time}`,
              code: 'FR-11.1',
            },
          })
        }
      } catch (dbErr) {
        console.error('DB write error:', dbErr)
      }
    }

    // Persist medication reminders
    if (mode === 'meds' && data?.action === 'reminderSet' && session.user?.id) {
      try {
        const patient = await prisma.patientProfile.findFirst({
          where: { userId: session.user.id },
        })
        if (patient) {
          await prisma.medicationReminder.create({
            data: {
              patientId: patient.id,
              drug: data.drug || 'Unknown',
              dose: data.dose || '',
              schedule: JSON.stringify(data.schedule || []),
              channel: data.channel || 'WhatsApp',
            },
          })
          await prisma.auditLog.create({
            data: {
              event: `Reminder set · ${data.drug} · via ${data.channel}`,
              code: 'FR-19.1',
            },
          })
        }
      } catch (dbErr) {
        console.error('DB write error:', dbErr)
      }
    }

    return NextResponse.json({ text: clean, data })
  } catch (error) {
    console.error('Chat API error:', error)
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}

function getDemoResponse(mode, messages) {
  const lastMsg = messages[messages.length - 1]?.content?.toLowerCase() || ''
  const msgCount = messages.filter(m => m.role === 'user').length

  if (mode === 'triage') {
    if (msgCount === 1) {
      return "I'm sorry to hear you're not feeling well. On a scale of 1-10, how severe is your pain? And does it spread anywhere else, like your arm, jaw, or back?"
    }
    if (msgCount >= 2) {
      if (lastMsg.includes('arm') || lastMsg.includes('chest') || lastMsg.includes('sweat') || lastMsg.includes('8') || lastMsg.includes('9') || lastMsg.includes('10')) {
        return `This sounds very serious and needs immediate attention.\n\n\`\`\`json\n{"triage":"red","confidence":0.92,"reason":"Chest pain radiating to left arm with diaphoresis — classic ACS presentation","redFlags":["chest pain","left arm radiation","diaphoresis"],"recommend":"Immediate ECG, troponin, cardiology consult"}\n\`\`\``
      }
      return `Based on your symptoms, this needs prompt medical attention.\n\n\`\`\`json\n{"triage":"yellow","confidence":0.78,"reason":"Significant symptoms requiring same-day review","redFlags":[],"recommend":"Same-day GP review, baseline labs"}\n\`\`\``
    }
    return "Could you tell me more about your symptoms? When did they start?"
  }

  if (mode === 'booking') {
    if (msgCount === 1) {
      return "I'd be happy to help you book an appointment. Which department or specialty are you looking for? For example, Cardiology, General Medicine, or Orthopedics?"
    }
    const dept = lastMsg.includes('cardio') ? 'Cardiology' : lastMsg.includes('ortho') ? 'Orthopedics' : 'General Medicine'
    return `I found 3 available slots in ${dept}:\n\n\`\`\`json\n{"action":"showSlots","department":"${dept}","slots":[{"id":"S1","doctor":"Dr. Priya Mehta","time":"Tomorrow, 10:30 AM","mode":"In-person"},{"id":"S2","doctor":"Dr. Arjun Sharma","time":"Tomorrow, 2:00 PM","mode":"Tele"},{"id":"S3","doctor":"Dr. Priya Mehta","time":"Day after, 11:00 AM","mode":"In-person"}]}\n\`\`\``
  }

  if (mode === 'meds') {
    if (msgCount === 1) {
      return "I'll help you set up a medication reminder. What medication would you like reminders for, and what's the dosage?"
    }
    const drug = lastMsg.includes('metformin') ? 'Metformin' : lastMsg.includes('amlodipine') ? 'Amlodipine' : 'Medication'
    return `Great! I'll set up your reminder for ${drug}. I'll send it via WhatsApp.\n\n\`\`\`json\n{"action":"reminderSet","drug":"${drug} 500mg","dose":"500mg","schedule":["08:00","20:00"],"channel":"WhatsApp"}\n\`\`\``
  }

  return "How can I help you today?"
}
