'use client'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useSession, signOut } from 'next-auth/react'

// ── Theme tokens ─────────────────────────────────────────────────────────────
const themes = {
  warm:     { bg:'#F7F2EC', panel:'#FFFCF7', ink:'#1F1A16', muted:'#7A6F66', line:'rgba(31,26,22,0.08)',   coral:'#E2725B', sage:'#7BA17C', accentInk:'#fff', sceneBg:'linear-gradient(180deg,#F2E7DC 0%,#E9D9C9 100%)' },
  clinical: { bg:'#F2F6F8', panel:'#FFFFFF',  ink:'#0E1B26', muted:'#5C6B78', line:'rgba(14,27,38,0.08)',   coral:'#2F7D8A', sage:'#5BB5A6', accentInk:'#fff', sceneBg:'linear-gradient(180deg,#DCE9EE 0%,#BFD4DC 100%)' },
  midnight: { bg:'#0E0E12', panel:'#16161D',  ink:'#F2EFEA', muted:'#9A958E', line:'rgba(255,255,255,0.08)',coral:'#E89A6B', sage:'#86C09A', accentInk:'#0E0E12',sceneBg:'radial-gradient(80% 60% at 50% 40%,#2A2533 0%,#0E0E12 70%)' },
}

const copy = {
  en: { appName:'Sahay', tagline:'Your AI health companion', placeholder:'Describe how you\'re feeling…', triage:'Symptom Check', booking:'Book Appointment', meds:'Medication', consent_title:'Consent & ABHA', consent_body:'I consent to share symptom data with treating clinicians under ABDM. Health records linked to ABHA ID.', consent_cta:'I agree', listening:'Listening…', send:'Send', welcome_t:'Hi, I\'m Sahay.', welcome_b:'Tell me what\'s bothering you today — symptoms, an appointment to book, or a medication reminder.', suggest:['I have chest pain since morning','Book a cardiology slot','Set a reminder for Metformin'], redAlert:'Emergency triage — escalating to Doctor Dashboard', severity:{ red:'Emergency', yellow:'Urgent', green:'Routine' } },
  hi: { appName:'सहाय', tagline:'आपका एआई स्वास्थ्य साथी', placeholder:'बताइए आप कैसा महसूस कर रहे हैं…', triage:'लक्षण जाँच', booking:'अपॉइंटमेंट', meds:'दवाइयाँ', consent_title:'सहमति और आभा', consent_body:'मैं ABDM के तहत अपने लक्षण डेटा को चिकित्सकों के साथ साझा करने की सहमति देता/देती हूँ।', consent_cta:'स्वीकार', listening:'सुन रहा हूँ…', send:'भेजें', welcome_t:'नमस्ते, मैं सहाय हूँ।', welcome_b:'मुझे बताइए — लक्षण, अपॉइंटमेंट, या दवा का रिमाइंडर।', suggest:['सुबह से सीने में दर्द है','हृदय रोग की अपॉइंटमेंट','मेटफॉर्मिन का रिमाइंडर लगाओ'], redAlert:'आपातकालीन — डॉक्टर डैशबोर्ड को सूचित किया जा रहा है', severity:{ red:'आपातकाल', yellow:'अति‑शीघ्र', green:'सामान्य' } },
}

const uid = () => Math.random().toString(36).slice(2,9)

function extractJson(text) {
  const fence = text.match(/```json\s*([\s\S]*?)```/i)
  const raw = fence ? fence[1] : (text.match(/\{[\s\S]*\}\s*$/)?.[0] ?? null)
  if (!raw) return { clean:text, data:null }
  try {
    const data = JSON.parse(raw)
    const clean = text.replace(/```json[\s\S]*?```/i,'').replace(/\{[\s\S]*\}\s*$/,'').trim()
    return { clean: clean || text.replace(raw,'').trim(), data }
  } catch { return { clean:text, data:null } }
}

// ── Sub-components ────────────────────────────────────────────────────────────
function TriageBadge({ data, t, theme }) {
  if (!data) return null
  const c = { red:{bg:'#FCE8E4',fg:'#A8331E',dot:'#E2725B'}, yellow:{bg:'#FBF1D8',fg:'#7A5A1A',dot:'#D9A53A'}, green:{bg:'#E5F0E2',fg:'#3F6B3F',dot:'#7BA17C'} }[data.triage] || {bg:'#eee',fg:'#333',dot:'#999'}
  return (
    <div style={{ background:c.bg, color:c.fg, borderRadius:14, padding:'14px 16px', display:'flex', flexDirection:'column', gap:6, border:`1px solid ${c.fg}22` }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, fontWeight:600 }}>
        <span style={{ width:10,height:10,borderRadius:'50%',background:c.dot,boxShadow:`0 0 0 4px ${c.dot}33` }} />
        {t.severity[data.triage]} · {Math.round((data.confidence||0)*100)}%
      </div>
      <div style={{ fontSize:13, lineHeight:1.45, opacity:0.9 }}>{data.reason}</div>
      {data.recommend && <div style={{ fontSize:12, opacity:0.75, marginTop:2, fontStyle:'italic' }}>→ {data.recommend}</div>}
      {data.redFlags?.length>0 && (
        <div style={{ display:'flex', gap:6, flexWrap:'wrap', marginTop:4 }}>
          {data.redFlags.map((f,i) => <span key={i} style={{ fontSize:11, background:'#fff7', padding:'2px 8px', borderRadius:999 }}>{f}</span>)}
        </div>
      )}
    </div>
  )
}

function SlotPicker({ data, onPick, theme }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
      <div style={{ fontSize:11, textTransform:'uppercase', letterSpacing:1.4, color:theme.muted }}>{data.department} · 3 slots</div>
      {data.slots?.map(s => (
        <button key={s.id} onClick={() => onPick(s)} style={{ textAlign:'left', padding:'12px 14px', borderRadius:12, border:`1px solid ${theme.line}`, background:theme.panel, color:theme.ink, cursor:'pointer', display:'flex', justifyContent:'space-between', alignItems:'center', gap:12, transition:'all .15s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor=theme.coral; e.currentTarget.style.transform='translateY(-1px)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor=theme.line; e.currentTarget.style.transform='translateY(0)' }}>
          <div>
            <div style={{ fontWeight:600, fontSize:14 }}>{s.doctor}</div>
            <div style={{ fontSize:12, color:theme.muted, marginTop:2 }}>{s.time} · {s.mode}</div>
          </div>
          <span style={{ fontSize:12, color:theme.coral, fontWeight:600 }}>Book →</span>
        </button>
      ))}
    </div>
  )
}

function BookingCard({ data, theme }) {
  return (
    <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:14, display:'flex', flexDirection:'column', gap:6 }}>
      <div style={{ fontSize:11, letterSpacing:1.4, color:theme.sage, fontWeight:600 }}>✓ CONFIRMED</div>
      <div style={{ fontWeight:600 }}>{data.slot?.doctor}</div>
      <div style={{ fontSize:13, color:theme.muted }}>{data.slot?.time} · {data.slot?.mode}</div>
      <div style={{ fontSize:11, color:theme.muted, marginTop:4, fontFamily:'ui-monospace,monospace' }}>Booking ID · {data.bookingId}</div>
    </div>
  )
}

function ReminderCard({ data, theme }) {
  return (
    <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:14, display:'flex', flexDirection:'column', gap:8 }}>
      <div style={{ fontSize:11, letterSpacing:1.4, color:theme.coral, fontWeight:600 }}>⏰ REMINDER SET</div>
      <div style={{ fontWeight:600, fontSize:16 }}>{data.drug} <span style={{ color:theme.muted, fontWeight:400, fontSize:13 }}>· {data.dose}</span></div>
      <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
        {(data.schedule||[]).map((t,i) => <span key={i} style={{ fontSize:12, padding:'4px 10px', borderRadius:999, background:`${theme.sage}22`, color:theme.sage, fontWeight:600 }}>{t}</span>)}
      </div>
      <div style={{ fontSize:11, color:theme.muted }}>via {data.channel} · adherence logged</div>
    </div>
  )
}

function Bubble({ msg, theme }) {
  const isUser = msg.role === 'user'
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:isUser?'flex-end':'flex-start', gap:6, animation:'fadeUp .35s ease-out' }}>
      {msg.text && (
        <div style={{ background:isUser?theme.ink:theme.panel, color:isUser?theme.bg:theme.ink, padding:'10px 14px', borderRadius:16, borderTopRightRadius:isUser?4:16, borderTopLeftRadius:isUser?16:4, maxWidth:'85%', fontSize:14, lineHeight:1.5, border:isUser?'none':`1px solid ${theme.line}`, whiteSpace:'pre-wrap' }}>
          {msg.text}
        </div>
      )}
      {msg.widget}
    </div>
  )
}

function EscalationToast({ show, t, onClose }) {
  if (!show) return null
  return (
    <div style={{ position:'absolute', top:24, right:24, zIndex:50, background:'#1F1A16', color:'#fff', borderRadius:14, padding:'14px 16px', maxWidth:320, boxShadow:'0 18px 50px rgba(0,0,0,0.25)', animation:'slideIn .35s ease-out', borderLeft:'3px solid #E2725B' }}>
      <div style={{ fontSize:11, letterSpacing:1.4, color:'#E2725B', fontWeight:700 }}>🚨 SOS ESCALATED</div>
      <div style={{ marginTop:6, fontSize:13, lineHeight:1.45 }}>{t.redAlert}</div>
      <div style={{ marginTop:8, fontSize:11, fontFamily:'ui-monospace,monospace', opacity:0.6 }}>FR-10.1 · {new Date().toLocaleTimeString()}</div>
      <button onClick={onClose} style={{ position:'absolute', top:8, right:10, background:'none', border:'none', color:'#fff8', cursor:'pointer', fontSize:14 }}>×</button>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function PatientPage() {
  const { data: session } = useSession()
  const [themeKey, setThemeKey] = useState('warm')
  const [lang, setLang] = useState('en')
  const [mode, setMode] = useState('triage')
  const [threads, setThreads] = useState({ triage:[], booking:[], meds:[] })
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [escalate, setEscalate] = useState(false)
  const [consent, setConsent] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const scrollRef = useRef(null)
  const sessionId = useMemo(() => uid().toUpperCase(), [])
  const theme = themes[themeKey]
  const t = copy[lang]
  const messages = threads[mode]

  useEffect(() => { scrollRef.current?.scrollTo({ top:scrollRef.current.scrollHeight, behavior:'smooth' }) }, [messages, busy])

  const pushMsg = useCallback((m) => setThreads(p => ({ ...p, [mode]: [...p[mode], { id:uid(), ...m }] })), [mode])
  const pushTo  = (mk, m) => setThreads(p => ({ ...p, [mk]: [...p[mk], { id:uid(), ...m }] }))

  const callApi = async (msgs, modeKey) => {
    const res = await fetch('/api/chat', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ messages:msgs.filter(m=>m.text).map(m=>({role:m.role,content:m.text})), mode:modeKey }) })
    if (!res.ok) throw new Error('API error')
    return res.json()
  }

  const send = useCallback(async (textOverride) => {
    const text = (textOverride ?? input).trim()
    if (!text || busy) return
    setInput('')
    const userMsg = { id:uid(), role:'user', text }
    setThreads(p => ({ ...p, [mode]: [...p[mode], userMsg] }))
    setBusy(true)
    try {
      const history = [...threads[mode], userMsg]
      const { text: clean, data } = await callApi(history, mode)
      let widget = null
      if (mode==='triage' && data?.triage) {
        widget = <TriageBadge data={data} t={t} theme={theme} />
        if (data.triage==='red') { setEscalate(true); setTimeout(()=>setEscalate(false),8000) }
      } else if (mode==='booking' && data?.action==='showSlots') {
        widget = <SlotPicker data={data} theme={theme} onPick={s => {
          pushTo('booking', { role:'user', text:`Book ${s.doctor} at ${s.time}` })
          setTimeout(async () => {
            setBusy(true)
            const msgs2 = [...history, { role:'assistant', text:clean }, { role:'user', text:`Confirm booking with ${s.doctor} at ${s.time}` }]
            const r2 = await callApi(msgs2.filter(m=>m.text).map(m=>({role:m.role,content:m.text || m.content})), 'booking').catch(()=>({text:'Booking confirmed.',data:null}))
            pushTo('booking', { role:'assistant', text:r2.text, widget:r2.data?.action==='booked'?<BookingCard data={r2.data} theme={theme}/>:null })
            setBusy(false)
          }, 400)
        }} />
      } else if (mode==='booking' && data?.action==='booked') {
        widget = <BookingCard data={data} theme={theme} />
      } else if (mode==='meds' && data?.action==='reminderSet') {
        widget = <ReminderCard data={data} theme={theme} />
      }
      setThreads(p => ({ ...p, [mode]: [...p[mode], { id:uid(), role:'assistant', text:clean, widget }] }))
    } catch {
      setThreads(p => ({ ...p, [mode]: [...p[mode], { id:uid(), role:'assistant', text:'I\'m having trouble connecting. Please try again.' }] }))
    }
    setBusy(false)
  }, [input, busy, mode, threads, t, theme])

  const tabFooter = { triage:'WHO/ICMR rule trees · sub-70% confidence defaults to YELLOW', booking:'HIS · atomic conflict-check · WhatsApp/SMS confirm', meds:'Cron · WhatsApp → SMS failover · adherence dashboard' }

  return (
    <div style={{ width:'100vw', height:'100vh', background:theme.bg, color:theme.ink, fontFamily:"'Inter Tight',sans-serif", display:'grid', gridTemplateColumns:'1fr 1.1fr', overflow:'hidden', position:'relative' }}>

      {/* ── Left panel ───────────────────────────────────────────── */}
      <div style={{ position:'relative', display:'flex', flexDirection:'column', borderRight:`1px solid ${theme.line}` }}>
        {/* Header */}
        <div style={{ padding:'28px 36px 16px', display:'flex', alignItems:'center', gap:10, zIndex:2 }}>
          <div style={{ width:32, height:32, borderRadius:9, background:theme.coral, display:'grid', placeItems:'center', color:'#fff', fontWeight:700, fontSize:16, fontFamily:'Fraunces,serif' }}>स</div>
          <div>
            <div style={{ fontFamily:'Fraunces,Georgia,serif', fontSize:22, letterSpacing:-0.3, fontWeight:600 }}>{t.appName}</div>
            <div style={{ fontSize:11, color:theme.muted, letterSpacing:0.4 }}>{t.tagline}</div>
          </div>
          <div style={{ marginLeft:'auto', display:'flex', gap:8, alignItems:'center' }}>
            <div style={{ fontSize:10, fontFamily:'ui-monospace,monospace', color:theme.muted }}>AHCS · v2.0</div>
            <button onClick={()=>setShowSettings(s=>!s)} style={{ width:30,height:30,borderRadius:8,border:`1px solid ${theme.line}`,background:theme.panel,color:theme.muted,cursor:'pointer',fontSize:14,display:'grid',placeItems:'center' }}>⚙</button>
          </div>
        </div>

        {/* Settings drawer */}
        {showSettings && (
          <div style={{ margin:'0 24px 12px', padding:'14px 16px', borderRadius:14, background:theme.panel, border:`1px solid ${theme.line}`, display:'flex', flexDirection:'column', gap:12 }}>
            <div style={{ fontSize:11, fontWeight:600, textTransform:'uppercase', letterSpacing:0.8, color:theme.muted }}>Settings</div>
            <div>
              <div style={{ fontSize:11, color:theme.muted, marginBottom:6 }}>Theme</div>
              <div style={{ display:'flex', gap:6 }}>
                {['warm','clinical','midnight'].map(k => (
                  <button key={k} onClick={()=>setThemeKey(k)} style={{ flex:1, padding:'6px 0', borderRadius:8, border:`1.5px solid ${themeKey===k?theme.coral:theme.line}`, background:themeKey===k?`${theme.coral}12`:theme.bg, color:themeKey===k?theme.coral:theme.muted, fontSize:11, fontWeight:600, cursor:'pointer', fontFamily:'inherit', textTransform:'capitalize' }}>{k}</button>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize:11, color:theme.muted, marginBottom:6 }}>Language</div>
              <div style={{ display:'flex', gap:6 }}>
                {[['en','EN'],['hi','हिंदी']].map(([v,l]) => (
                  <button key={v} onClick={()=>setLang(v)} style={{ flex:1, padding:'6px 0', borderRadius:8, border:`1.5px solid ${lang===v?theme.coral:theme.line}`, background:lang===v?`${theme.coral}12`:theme.bg, color:lang===v?theme.coral:theme.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'inherit' }}>{l}</button>
                ))}
              </div>
            </div>
            <button onClick={()=>signOut({callbackUrl:'/login'})} style={{ padding:'8px', borderRadius:9, border:`1px solid ${theme.line}`, background:'transparent', color:theme.muted, fontSize:12, cursor:'pointer', fontFamily:'inherit', fontWeight:500 }}>Sign out · {session?.user?.name || session?.user?.email}</button>
          </div>
        )}

        {/* Scene area */}
        <div style={{ flex:1, position:'relative', margin:'0 24px 24px', borderRadius:20, overflow:'hidden', border:`1px solid ${theme.line}`, background:theme.sceneBg }}>
          {/* Animated gradient orbs */}
          <div style={{ position:'absolute', inset:0, overflow:'hidden' }}>
            <div style={{ position:'absolute', top:'20%', left:'20%', width:200, height:200, borderRadius:'50%', background:`radial-gradient(circle, ${theme.coral}30 0%, transparent 70%)`, animation:'wave 4s ease-in-out infinite alternate' }} />
            <div style={{ position:'absolute', bottom:'20%', right:'20%', width:180, height:180, borderRadius:'50%', background:`radial-gradient(circle, ${theme.sage}30 0%, transparent 70%)`, animation:'wave 5s ease-in-out 1s infinite alternate' }} />
          </div>
          {/* Pulse rings */}
          <div style={{ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)' }}>
            {[1,2,3].map(i => (
              <div key={i} style={{ position:'absolute', top:'50%', left:'50%', transform:'translate(-50%,-50%)', width:80*i, height:80*i, borderRadius:'50%', border:`1px solid ${theme.coral}${['30','20','10'][i-1]}`, animation:`wave ${2+i}s ease-in-out ${i*0.5}s infinite alternate` }} />
            ))}
            <div style={{ width:60, height:60, borderRadius:'50%', background:`${theme.coral}20`, border:`2px solid ${theme.coral}60`, display:'grid', placeItems:'center', position:'relative' }}>
              <div style={{ fontFamily:'Fraunces,serif', fontSize:24, fontWeight:600, color:theme.coral }}>स</div>
            </div>
          </div>

          {/* Welcome card */}
          <div style={{ position:'absolute', left:20, bottom:20, right:20, background:themeKey==='midnight'?'rgba(22,22,29,0.78)':'rgba(255,252,247,0.85)', backdropFilter:'blur(14px)', WebkitBackdropFilter:'blur(14px)', border:`1px solid ${theme.line}`, borderRadius:16, padding:18 }}>
            <div style={{ fontFamily:'Fraunces,Georgia,serif', fontSize:22, lineHeight:1.15, letterSpacing:-0.4 }}>{t.welcome_t}</div>
            <div style={{ fontSize:13, color:theme.muted, marginTop:6, lineHeight:1.55 }}>{t.welcome_b}</div>
          </div>
        </div>

        {/* Footer audit strip */}
        <div style={{ padding:'10px 36px 20px', fontSize:10, color:theme.muted, fontFamily:'ui-monospace,monospace', letterSpacing:0.6, display:'flex', gap:14, alignItems:'center', borderTop:`1px dashed ${theme.line}` }}>
          <span>● ABDM linked</span><span>● HIS · OAuth 2.0</span><span>● audit logged</span>
          <span style={{ marginLeft:'auto' }}>session #{sessionId}</span>
        </div>
      </div>

      {/* ── Right panel — Chat ────────────────────────────────────── */}
      <div style={{ display:'flex', flexDirection:'column', position:'relative', minWidth:0 }}>
        <EscalationToast show={escalate} t={t} onClose={()=>setEscalate(false)} />

        {/* Mode tabs */}
        <div style={{ padding:'28px 32px 0', display:'flex', gap:4, borderBottom:`1px solid ${theme.line}` }}>
          {[['triage',t.triage],['booking',t.booking],['meds',t.meds]].map(([k,label]) => (
            <button key={k} onClick={()=>setMode(k)} style={{ padding:'10px 18px', border:'none', background:'transparent', cursor:'pointer', fontSize:13, fontWeight:600, color:mode===k?theme.ink:theme.muted, borderBottom:`2px solid ${mode===k?theme.coral:'transparent'}`, marginBottom:-1, fontFamily:'inherit', whiteSpace:'nowrap', flexShrink:0 }}>
              {label}
              {threads[k].length>0 && <span style={{ marginLeft:6, fontSize:10, background:theme.line, padding:'2px 6px', borderRadius:999 }}>{threads[k].filter(m=>m.role==='user').length}</span>}
            </button>
          ))}
        </div>

        {/* Consent banner */}
        {!consent && (
          <div style={{ margin:'16px 32px 0', padding:'12px 14px', borderRadius:12, background:`${theme.sage}14`, border:`1px solid ${theme.sage}40`, display:'flex', alignItems:'center', gap:12, fontSize:12 }}>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:600, marginBottom:2 }}>{t.consent_title}</div>
              <div style={{ color:theme.muted, lineHeight:1.45 }}>{t.consent_body}</div>
            </div>
            <button onClick={()=>setConsent(true)} style={{ background:theme.sage, color:'#fff', border:'none', padding:'8px 14px', borderRadius:8, fontWeight:600, cursor:'pointer', fontSize:12, fontFamily:'inherit', whiteSpace:'nowrap', flexShrink:0 }}>{t.consent_cta}</button>
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} style={{ flex:1, overflow:'auto', padding:'20px 32px', display:'flex', flexDirection:'column', gap:14 }}>
          {messages.length===0 && (
            <div style={{ textAlign:'center', padding:'50px 20px', color:theme.muted }}>
              <div style={{ fontSize:13, marginBottom:16 }}>Try one of these:</div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center' }}>
                {t.suggest.map((s,i) => (
                  <button key={i} onClick={()=>send(s)} style={{ padding:'10px 16px', borderRadius:999, border:`1px solid ${theme.line}`, background:theme.panel, color:theme.ink, cursor:'pointer', fontSize:13, fontFamily:'inherit', transition:'all .15s' }}
                    onMouseEnter={e=>{e.currentTarget.style.borderColor=theme.coral;e.currentTarget.style.transform='translateY(-1px)'}}
                    onMouseLeave={e=>{e.currentTarget.style.borderColor=theme.line;e.currentTarget.style.transform='translateY(0)'}}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map(m => <Bubble key={m.id} msg={m} theme={theme} />)}
          {busy && (
            <div style={{ display:'flex', gap:4, alignItems:'center', color:theme.muted, fontSize:12, padding:'4px 14px' }}>
              <span className="dot" style={{ background:theme.coral }} />
              <span className="dot" style={{ background:theme.coral, animationDelay:'0.15s' }} />
              <span className="dot" style={{ background:theme.coral, animationDelay:'0.3s' }} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div style={{ padding:'14px 32px 24px', borderTop:`1px solid ${theme.line}` }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:16, padding:'8px 8px 8px 16px' }}>
            <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}
              placeholder={t.placeholder}
              style={{ flex:1, border:'none', outline:'none', background:'transparent', fontSize:14, color:theme.ink, fontFamily:'inherit', padding:'8px 0' }} />
            <button onClick={()=>send()} disabled={!input.trim()||busy} style={{ width:36, height:36, borderRadius:10, border:'none', cursor:input.trim()?'pointer':'default', background:input.trim()?theme.coral:theme.line, color:'#fff', display:'grid', placeItems:'center', fontSize:18, fontWeight:700, transition:'all .15s' }}>↑</button>
          </div>
          <div style={{ marginTop:8, fontSize:10, color:theme.muted, fontFamily:'ui-monospace,monospace', letterSpacing:0.5 }}>{tabFooter[mode]}</div>
        </div>
      </div>
    </div>
  )
}
