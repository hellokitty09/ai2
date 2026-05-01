import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import prisma from '@/lib/prisma'

export async function GET() {
  try {
    const session = await auth()
    if (!session || session.user?.role !== 'CLINICIAN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const cases = await prisma.triageCase.findMany({
      include: {
        patient: {
          include: { user: true },
        },
      },
      orderBy: [
        { level: 'asc' },
        { createdAt: 'asc' },
      ],
    })

    const formatted = cases.map(c => ({
      id: c.id,
      patientId: c.patientId,
      patientName: c.patient.user.name || 'Anonymous',
      age: c.patient.age || '—',
      gender: c.patient.gender || '—',
      abha: c.patient.abhaId || '—',
      symptom: c.symptom,
      triage: c.level.toLowerCase(),
      confidence: c.confidence,
      reason: c.reason,
      recommend: c.recommend,
      redFlags: JSON.parse(c.redFlags || '[]'),
      vitals: c.vitals ? JSON.parse(c.vitals) : null,
      status: c.status,
      createdAt: c.createdAt,
    }))

    return NextResponse.json(formatted)
  } catch (error) {
    console.error('Triage GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req) {
  try {
    const session = await auth()
    if (!session || session.user?.role !== 'CLINICIAN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id, status } = await req.json()

    const updated = await prisma.triageCase.update({
      where: { id },
      data: { status },
    })

    await prisma.auditLog.create({
      data: {
        event: `Triage case ${id} → ${status} by clinician`,
        code: 'FR-10.2',
        triageCaseId: id,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Triage PATCH error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
