'use client'
import { useState, useEffect, useMemo } from 'react'
import { useSession, signOut } from 'next-auth/react'

const themes = {
  warm:     { bg:'#F7F2EC', panel:'#FFFCF7', ink:'#1F1A16', muted:'#7A6F66', line:'rgba(31,26,22,0.08)',   coral:'#E2725B', sage:'#7BA17C' },
  clinical: { bg:'#F2F6F8', panel:'#FFFFFF',  ink:'#0E1B26', muted:'#5C6B78', line:'rgba(14,27,38,0.08)',   coral:'#2F7D8A', sage:'#5BB5A6' },
  midnight: { bg:'#0E0E12', panel:'#16161D',  ink:'#F2EFEA', muted:'#9A958E', line:'rgba(255,255,255,0.08)',coral:'#E89A6B', sage:'#86C09A' },
}
const sevColors = {
  red:    { bg:'#FCE8E4', fg:'#A8331E', dot:'#E2725B' },
  yellow: { bg:'#FBF1D8', fg:'#7A5A1A', dot:'#D9A53A' },
  green:  { bg:'#E5F0E2', fg:'#3F6B3F', dot:'#7BA17C' },
}
const sevLabel = k => ({ red:'EMERGENCY', yellow:'URGENT', green:'ROUTINE' })[k] || k

// Fallback synthetic data for demo
const syntheticQueue = [
  { id:'P-2841', patientName:'Ravi Kumar', age:54, gender:'M', abha:'12-3456-7890-2841', triage:'red',    confidence:0.92, symptom:'Chest pain, radiating to left arm, sweating', since:'2h', waitMin:0  },
  { id:'P-2840', patientName:'Priya Sharma',age:32,gender:'F', abha:'12-3456-7890-2840', triage:'yellow', confidence:0.81, symptom:'High fever 39.2°C, persistent vomiting × 4 days',since:'4d',waitMin:12 },
  { id:'P-2839', patientName:'Anand Patel', age:41, gender:'M', abha:'12-3456-7890-2839', triage:'yellow', confidence:0.74, symptom:'Lower back pain, numbness in right leg',since:'3d',waitMin:18 },
  { id:'P-2838', patientName:'Meera Iyer',  age:28, gender:'F', abha:'12-3456-7890-2838', triage:'green',  confidence:0.88, symptom:'Mild sore throat, dry cough × 2 days',since:'2d',waitMin:35 },
  { id:'P-2837', patientName:'Suresh Reddy',age:67, gender:'M', abha:'12-3456-7890-2837', triage:'yellow', confidence:0.69, symptom:'Shortness of breath on exertion, ankle swelling',since:'1w',waitMin:22 },
]
const syntheticAudit = [
  { id:'1', timestamp:new Date().toISOString(), event:'Triage RED · P-2841 → Dr. Mehta · SOS dispatched', code:'FR-10.1' },
  { id:'2', timestamp:new Date().toISOString(), event:'Triage classification confidence 0.92 (>0.7)', code:'FR-07.1' },
  { id:'3', timestamp:new Date().toISOString(), event:'ABHA consent verified · 12-3456-7890-2841', code:'FR-23.1' },
  { id:'4', timestamp:new Date().toISOString(), event:'Booking BK-9F2A confirmed · P-2840', code:'FR-11.1' },
  { id:'5', timestamp:new Date().toISOString(), event:'Reminder dispatched · WhatsApp · 4 patients', code:'FR-19.1' },
]
const adherence = [
  { drug:'Metformin 500mg',  patient:'P-2812', taken:18, missed:2, last:'08:02', trend:'up' },
  { drug:'Amlodipine 5mg',   patient:'P-2841', taken:22, missed:0, last:'07:58', trend:'up' },
  { drug:'Atorvastatin 10mg',patient:'P-2799', taken:14, missed:6, last:'missed',trend:'down' },
  { drug:'Insulin Glargine', patient:'P-2841', taken:19, missed:3, last:'21:14', trend:'flat' },
]
const analyticsSeries = [
  {day:'Mon',red:2,yellow:8,green:14},{day:'Tue',red:1,yellow:10,green:17},{day:'Wed',red:3,yellow:12,green:15},
  {day:'Thu',red:2,yellow:9,green:19},{day:'Fri',red:4,yellow:14,green:22},{day:'Sat',red:1,yellow:7,green:11},{day:'Sun',red:1,yellow:6,green:9},
]

function Card({ title, children, theme }) {
  return (
    <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:18 }}>
      <div style={{ fontSize:10, letterSpacing:1.4, color:theme.muted, textTransform:'uppercase', fontWeight:600, marginBottom:10 }}>{title}</div>
      {children}
    </div>
  )
}

function KPI({ color, label, v }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:6, padding:'6px 12px', borderRadius:999, background:`${color}18`, border:`1px solid ${color}40`, fontSize:12 }}>
      <span style={{ width:8, height:8, borderRadius:'50%', background:color }} />
      <span style={{ fontWeight:600 }}>{v}</span>
      <span style={{ opacity:0.7 }}>{label}</span>
    </div>
  )
}

export default function ClinicianPage() {
  const { data: session } = useSession()
  const [themeKey, setThemeKey] = useState('warm')
  const theme = themes[themeKey]
  const [tab, setTab] = useState('queue')
  const [selected, setSelected] = useState(null)
  const [queue, setQueue] = useState(syntheticQueue)
  const [auditLog, setAuditLog] = useState(syntheticAudit)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/triage').then(r => r.ok ? r.json() : null).catch(()=>null),
      fetch('/api/audit').then(r => r.ok ? r.json() : null).catch(()=>null),
    ]).then(([triageData, auditData]) => {
      if (triageData?.length) setQueue(triageData)
      if (auditData?.length) setAuditLog(auditData)
      setLoading(false)
    })
  }, [])

  const sorted = useMemo(() => [...queue].sort((a,b) => {
    const o = { red:0, yellow:1, green:2 }
    return (o[a.triage]||1) - (o[b.triage]||1) || (a.waitMin||0) - (b.waitMin||0)
  }), [queue])

  const stats = useMemo(() => ({
    red: queue.filter(p=>p.triage==='red').length,
    yellow: queue.filter(p=>p.triage==='yellow').length,
    green: queue.filter(p=>p.triage==='green').length,
  }), [queue])

  const navItems = [
    { k:'queue', label:'Triage Queue', icon:'◐', count:queue.length },
    { k:'patient', label:'Patient Detail', icon:'◉', count:null },
    { k:'adherence', label:'Adherence', icon:'◑', count:adherence.length },
    { k:'audit', label:'Audit Log', icon:'◒', count:null },
    { k:'analytics', label:'Analytics', icon:'◓', count:null },
  ]

  const headerTitles = { queue:'Triage Queue', patient: selected ? selected.patientName : 'Select a patient', adherence:'Medication Adherence', audit:'Audit & Compliance Log', analytics:'Analytics' }
  const headerSubs   = { queue:`${queue.length} active`, patient: selected ? `ABHA · ${selected.abha}` : 'Click a patient from queue', adherence:'FR-21.1 · WhatsApp → SMS failover', audit:'ABDM compliant · immutable trail', analytics:'Last 7 days' }

  return (
    <div style={{ width:'100vw', height:'100vh', background:theme.bg, color:theme.ink, fontFamily:"'Inter Tight',sans-serif", display:'grid', gridTemplateColumns:'240px 1fr', overflow:'hidden' }}>

      {/* Sidebar */}
      <aside style={{ background:theme.panel, borderRight:`1px solid ${theme.line}`, display:'flex', flexDirection:'column', padding:'24px 0' }}>
        <div style={{ padding:'0 22px 24px', display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:32, height:32, borderRadius:9, background:theme.coral, display:'grid', placeItems:'center', color:'#fff', fontWeight:700, fontFamily:'Fraunces,serif' }}>स</div>
          <div>
            <div style={{ fontFamily:'Fraunces,Georgia,serif', fontSize:17, fontWeight:600 }}>Sahay</div>
            <div style={{ fontSize:10, color:theme.muted, letterSpacing:0.5, textTransform:'uppercase' }}>Clinician</div>
          </div>
        </div>

        {navItems.map(item => (
          <button key={item.k} onClick={()=>setTab(item.k)} style={{ display:'flex', alignItems:'center', gap:12, padding:'11px 22px', background:tab===item.k?`${theme.coral}14`:'transparent', border:'none', borderLeft:`3px solid ${tab===item.k?theme.coral:'transparent'}`, color:tab===item.k?theme.ink:theme.muted, cursor:'pointer', fontSize:13, fontFamily:'inherit', fontWeight:tab===item.k?600:500, textAlign:'left' }}>
            <span style={{ fontSize:12, opacity:0.7 }}>{item.icon}</span>
            <span style={{ flex:1 }}>{item.label}</span>
            {item.count!=null && <span style={{ fontSize:10, background:theme.line, padding:'2px 7px', borderRadius:999 }}>{item.count}</span>}
          </button>
        ))}

        {/* Theme switcher */}
        <div style={{ padding:'14px 22px', borderTop:`1px solid ${theme.line}`, marginTop:8 }}>
          <div style={{ fontSize:10, color:theme.muted, marginBottom:8, textTransform:'uppercase', letterSpacing:0.6 }}>Theme</div>
          <div style={{ display:'flex', gap:6 }}>
            {['warm','clinical','midnight'].map(k => (
              <button key={k} onClick={()=>setThemeKey(k)} style={{ flex:1, padding:'5px 0', borderRadius:7, border:`1.5px solid ${themeKey===k?theme.coral:theme.line}`, background:themeKey===k?`${theme.coral}12`:'transparent', color:themeKey===k?theme.coral:theme.muted, fontSize:9, fontWeight:600, cursor:'pointer', fontFamily:'inherit', textTransform:'capitalize' }}>{k}</button>
            ))}
          </div>
        </div>

        {/* Clinician info */}
        <div style={{ marginTop:'auto', padding:'16px 22px', borderTop:`1px solid ${theme.line}`, fontSize:11, color:theme.muted }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
            <div style={{ width:30, height:30, borderRadius:'50%', background:theme.sage, display:'grid', placeItems:'center', color:'#fff', fontWeight:600, fontSize:12 }}>
              {(session?.user?.name || 'Dr')[0]}
            </div>
            <div>
              <div style={{ color:theme.ink, fontWeight:600, fontSize:12 }}>{session?.user?.name || 'Dr. Mehta'}</div>
              <div>Clinician · AHCS</div>
            </div>
          </div>
          <button onClick={()=>signOut({callbackUrl:'/login'})} style={{ width:'100%', padding:'6px', borderRadius:8, border:`1px solid ${theme.line}`, background:'transparent', color:theme.muted, fontSize:11, cursor:'pointer', fontFamily:'inherit' }}>Sign out</button>
        </div>
      </aside>

      {/* Main */}
      <main style={{ display:'flex', flexDirection:'column', overflow:'hidden' }}>
        {/* Top bar */}
        <header style={{ padding:'18px 32px', display:'flex', alignItems:'center', borderBottom:`1px solid ${theme.line}`, gap:16 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontFamily:'Fraunces,Georgia,serif', fontSize:24, fontWeight:600, letterSpacing:-0.4 }}>{headerTitles[tab]}</div>
            <div style={{ fontSize:12, color:theme.muted, marginTop:2 }}>{headerSubs[tab]}</div>
          </div>
          <div style={{ marginLeft:'auto', display:'flex', gap:10, alignItems:'center' }}>
            {tab==='queue' && (<><KPI color={sevColors.red.dot} label="Red" v={stats.red} /><KPI color={sevColors.yellow.dot} label="Yellow" v={stats.yellow} /><KPI color={sevColors.green.dot} label="Green" v={stats.green} /></>)}
            <div style={{ fontSize:11, fontFamily:'ui-monospace,monospace', color:theme.muted }}>{new Date().toLocaleTimeString()}</div>
          </div>
        </header>

        {/* Body */}
        <div style={{ flex:1, overflow:'auto', padding:'24px 32px' }}>
          {tab==='queue' && <QueueTab queue={sorted} theme={theme} onSelect={p=>{setSelected(p);setTab('patient')}} />}
          {tab==='patient' && <PatientDetail patient={selected} theme={theme} />}
          {tab==='adherence' && <AdherenceTab data={adherence} theme={theme} />}
          {tab==='audit' && <AuditTab log={auditLog} theme={theme} />}
          {tab==='analytics' && <AnalyticsTab theme={theme} />}
        </div>
      </main>
    </div>
  )
}

function QueueTab({ queue, theme, onSelect }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
      {queue.map(p => {
        const c = sevColors[p.triage] || sevColors.yellow
        return (
          <button key={p.id} onClick={()=>onSelect(p)} style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderLeft:`3px solid ${c.dot}`, borderRadius:12, padding:'16px 18px', display:'grid', gridTemplateColumns:'auto 1fr auto auto auto', gap:18, alignItems:'center', cursor:'pointer', textAlign:'left', color:theme.ink, fontFamily:'inherit', transition:'all .15s' }}
            onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-1px)';e.currentTarget.style.boxShadow='0 6px 24px rgba(0,0,0,0.06)'}}
            onMouseLeave={e=>{e.currentTarget.style.transform='translateY(0)';e.currentTarget.style.boxShadow='none'}}>
            <div style={{ width:40, height:40, borderRadius:'50%', background:theme.line, display:'grid', placeItems:'center', fontWeight:600, fontSize:13 }}>
              {(p.patientName||'?').split(' ').map(n=>n[0]).join('').slice(0,2)}
            </div>
            <div style={{ minWidth:0 }}>
              <div style={{ fontWeight:600, fontSize:14, marginBottom:2 }}>{p.patientName} <span style={{ color:theme.muted, fontWeight:400 }}>· {p.age}{p.gender}</span></div>
              <div style={{ fontSize:12, color:theme.muted, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.symptom}</div>
            </div>
            <div style={{ display:'flex', flexDirection:'column', alignItems:'flex-end', gap:3 }}>
              <span style={{ background:c.bg, color:c.fg, padding:'3px 9px', borderRadius:999, fontSize:10, fontWeight:700 }}>{sevLabel(p.triage)}</span>
              <span style={{ fontSize:10, color:theme.muted, fontFamily:'ui-monospace,monospace' }}>conf {Math.round((p.confidence||0)*100)}%</span>
            </div>
            <div style={{ fontSize:11, color:theme.muted, fontFamily:'ui-monospace,monospace', textAlign:'right', minWidth:60 }}>
              <div>onset</div><div style={{ color:theme.ink, fontWeight:600 }}>{p.since || '—'}</div>
            </div>
            <div style={{ fontSize:11, color:theme.muted, fontFamily:'ui-monospace,monospace', textAlign:'right', minWidth:60 }}>
              <div>wait</div><div style={{ color:p.waitMin===0?c.dot:theme.ink, fontWeight:600 }}>{p.waitMin===0?'NOW':`${p.waitMin}m`}</div>
            </div>
          </button>
        )
      })}
      {queue.length===0 && <div style={{ padding:60, textAlign:'center', color:theme.muted }}>No active triage cases. Cases from the AI chatbot will appear here.</div>}
    </div>
  )
}

function PatientDetail({ patient, theme }) {
  if (!patient) return <div style={{ padding:60, textAlign:'center', color:theme.muted }}>← Select a patient from the queue</div>
  const c = sevColors[patient.triage] || sevColors.yellow
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1.4fr 1fr', gap:18, alignItems:'start' }}>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderLeft:`4px solid ${c.dot}`, borderRadius:14, padding:22 }}>
          <div style={{ display:'flex', alignItems:'center', gap:14 }}>
            <div style={{ width:56, height:56, borderRadius:'50%', background:theme.line, display:'grid', placeItems:'center', fontWeight:600, fontSize:18 }}>
              {(patient.patientName||'?').split(' ').map(n=>n[0]).join('').slice(0,2)}
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontFamily:'Fraunces,Georgia,serif', fontSize:22, fontWeight:600 }}>{patient.patientName}</div>
              <div style={{ fontSize:12, color:theme.muted, marginTop:2 }}>{patient.age} · {patient.gender} · {patient.id} · ABHA {patient.abha}</div>
            </div>
            <span style={{ background:c.bg, color:c.fg, padding:'6px 12px', borderRadius:8, fontSize:11, fontWeight:700 }}>{sevLabel(patient.triage)} · {Math.round((patient.confidence||0)*100)}%</span>
          </div>
        </div>
        <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:18 }}>
          <div style={{ fontSize:10, letterSpacing:1.4, color:theme.muted, textTransform:'uppercase', fontWeight:600, marginBottom:10 }}>Chief Complaint</div>
          <div style={{ fontSize:14, lineHeight:1.55 }}>{patient.symptom}</div>
          {patient.reason && <div style={{ marginTop:10, fontSize:12, color:theme.muted }}>AI Assessment: <strong style={{ color:theme.ink }}>{patient.reason}</strong></div>}
          {patient.recommend && <div style={{ marginTop:6, fontSize:12, color:theme.sage, fontStyle:'italic' }}>→ {patient.recommend}</div>}
        </div>
        <div style={{ display:'flex', gap:10 }}>
          {['Accept · Begin consult','Reassign','Order labs','Override triage'].map((l,i) => (
            <button key={i} style={{ padding:'10px 14px', borderRadius:10, border:`1px solid ${i===0?theme.coral:theme.line}`, background:i===0?theme.coral:theme.panel, color:i===0?'#fff':theme.ink, fontWeight:600, fontSize:12, cursor:'pointer', fontFamily:'inherit' }}>{l}</button>
          ))}
        </div>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        {patient.redFlags?.length>0 && (
          <div style={{ background:'#FCE8E4', border:'1px solid #E2725B30', borderRadius:14, padding:14 }}>
            <div style={{ fontSize:10, letterSpacing:1.4, color:'#A8331E', textTransform:'uppercase', fontWeight:600, marginBottom:8 }}>Red Flags</div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {patient.redFlags.map((f,i) => <span key={i} style={{ fontSize:11, background:'#fff', padding:'3px 10px', borderRadius:999, color:'#A8331E', border:'1px solid #E2725B30' }}>{f}</span>)}
            </div>
          </div>
        )}
        <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:18 }}>
          <div style={{ fontSize:10, letterSpacing:1.4, color:theme.muted, textTransform:'uppercase', fontWeight:600, marginBottom:10 }}>History (ABHA pull)</div>
          <div style={{ fontSize:12, color:theme.muted, lineHeight:1.7 }}>
            <div>• Hypertension (2021)</div><div>• Type 2 Diabetes (2019)</div>
            <div>• Allergy: Penicillin</div><div>• Last consult: 14 Mar 2026 · Dr. Singh</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AdherenceTab({ data, theme }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
      <div style={{ display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 80px', gap:10, padding:'8px 16px', fontSize:10, color:theme.muted, textTransform:'uppercase', letterSpacing:1, fontWeight:600 }}>
        <div>Drug · Patient</div><div>Taken</div><div>Missed</div><div>Adherence</div><div>Last</div><div>Trend</div>
      </div>
      {data.map((r,i) => {
        const total = r.taken + r.missed
        const pct = Math.round((r.taken/total)*100)
        const ok = pct >= 80
        return (
          <div key={i} style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:10, padding:'12px 16px', display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr 1fr 80px', gap:10, alignItems:'center', fontSize:13 }}>
            <div><div style={{ fontWeight:600 }}>{r.drug}</div><div style={{ fontSize:11, color:theme.muted, fontFamily:'ui-monospace,monospace' }}>{r.patient}</div></div>
            <div>{r.taken}</div>
            <div style={{ color:r.missed>3?'#A8331E':theme.ink }}>{r.missed}</div>
            <div>
              <div style={{ height:6, background:theme.line, borderRadius:3, overflow:'hidden', marginBottom:4 }}>
                <div style={{ width:`${pct}%`, height:'100%', background:ok?themes.warm.sage:themes.warm.coral }} />
              </div>
              <div style={{ fontSize:11, color:theme.muted }}>{pct}%</div>
            </div>
            <div style={{ fontFamily:'ui-monospace,monospace', fontSize:11, color:r.last==='missed'?'#A8331E':theme.muted }}>{r.last}</div>
            <div style={{ fontSize:18, color:r.trend==='up'?themes.warm.sage:r.trend==='down'?'#A8331E':theme.muted }}>{r.trend==='up'?'↗':r.trend==='down'?'↘':'→'}</div>
          </div>
        )
      })}
    </div>
  )
}

function AuditTab({ log, theme }) {
  return (
    <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:12, overflow:'hidden' }}>
      {log.map((r,i) => (
        <div key={r.id||i} style={{ padding:'12px 18px', display:'grid', gridTemplateColumns:'90px 1fr auto', gap:16, alignItems:'center', fontSize:13, borderBottom:i<log.length-1?`1px solid ${theme.line}`:'none', fontFamily:'ui-monospace,monospace' }}>
          <div style={{ color:theme.muted, fontSize:11 }}>{r.ts || new Date(r.timestamp).toLocaleTimeString()}</div>
          <div>{r.event}</div>
          <div style={{ fontSize:10, padding:'2px 8px', borderRadius:999, background:theme.line, color:theme.muted }}>{r.code}</div>
        </div>
      ))}
    </div>
  )
}

function AnalyticsTab({ theme }) {
  const series = analyticsSeries
  const max = Math.max(...series.map(s => s.red+s.yellow+s.green))
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
      <div style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:18 }}>
        <div style={{ fontSize:10, letterSpacing:1.4, color:theme.muted, textTransform:'uppercase', fontWeight:600, marginBottom:16 }}>Triage volume — last 7 days</div>
        <div style={{ display:'flex', alignItems:'flex-end', gap:10, height:180 }}>
          {series.map(s => {
            const total = s.red+s.yellow+s.green
            return (
              <div key={s.day} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
                <div style={{ flex:1, width:'100%', display:'flex', flexDirection:'column-reverse', alignItems:'stretch' }}>
                  <div style={{ height:`${(s.red/max)*100}%`, background:sevColors.red.dot, borderRadius:'3px 3px 0 0', minHeight:2 }} />
                  <div style={{ height:`${(s.yellow/max)*100}%`, background:sevColors.yellow.dot }} />
                  <div style={{ height:`${(s.green/max)*100}%`, background:sevColors.green.dot, borderRadius:'0 0 3px 3px' }} />
                </div>
                <div style={{ fontSize:10, color:theme.muted }}>{s.day}</div>
              </div>
            )
          })}
        </div>
      </div>
      {[
        { title:'Avg triage confidence', value:'84.3', unit:'%', sub:'↗ +2.1% vs last week', subColor:themes.warm.sage },
        { title:'Avg time to clinician', value:'4.2', unit:'m', sub:'Red SOS: 4.1s avg', subColor:themes.warm.sage },
        { title:'Adherence rate', value:'81', unit:'%', sub:'↘ -1.4% — 3 patients below 60%', subColor:'#A8331E' },
      ].map(card => (
        <div key={card.title} style={{ background:theme.panel, border:`1px solid ${theme.line}`, borderRadius:14, padding:18 }}>
          <div style={{ fontSize:10, letterSpacing:1.4, color:theme.muted, textTransform:'uppercase', fontWeight:600, marginBottom:12 }}>{card.title}</div>
          <div style={{ fontFamily:'Fraunces,serif', fontSize:44, fontWeight:600, lineHeight:1 }}>{card.value}<span style={{ fontSize:20, color:theme.muted }}>{card.unit}</span></div>
          <div style={{ fontSize:12, color:card.subColor, marginTop:6 }}>{card.sub}</div>
        </div>
      ))}
    </div>
  )
}
