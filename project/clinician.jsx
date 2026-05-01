// Clinician Dashboard — Doctor / Triage Nurse view for AHCS
const { useState: useStateC, useEffect: useEffectC, useMemo: useMemoC } = React;

function ClinicianDashboard({ theme, t, lang, escalations, onClearEscalation }) {
  const [tab, setTab] = useStateC("queue");
  const [selected, setSelected] = useStateC(null);

  // Synthetic patient queue
  const queue = useMemoC(() => ([
    { id: "P-2841", name: "Ravi Kumar", age: 54, gender: "M", triage: "red", confidence: 0.92,
      symptom: "Chest pain, radiating to left arm, sweating", since: "2h",
      vitals: { bp: "162/98", spo2: "94%", hr: "112", temp: "37.1°C" },
      abha: "12-3456-7890-2841", waitMin: 0, escalated: true },
    { id: "P-2840", name: "Priya Sharma", age: 32, gender: "F", triage: "yellow", confidence: 0.81,
      symptom: "High fever 39.2°C, persistent vomiting × 4 days", since: "4d",
      vitals: { bp: "118/76", spo2: "98%", hr: "96", temp: "39.2°C" },
      abha: "12-3456-7890-2840", waitMin: 12, escalated: false },
    { id: "P-2839", name: "Anand Patel", age: 41, gender: "M", triage: "yellow", confidence: 0.74,
      symptom: "Lower back pain, numbness in right leg", since: "3d",
      vitals: { bp: "128/82", spo2: "98%", hr: "78", temp: "36.8°C" },
      abha: "12-3456-7890-2839", waitMin: 18, escalated: false },
    { id: "P-2838", name: "Meera Iyer", age: 28, gender: "F", triage: "green", confidence: 0.88,
      symptom: "Mild sore throat, dry cough × 2 days", since: "2d",
      vitals: { bp: "112/72", spo2: "99%", hr: "72", temp: "37.4°C" },
      abha: "12-3456-7890-2838", waitMin: 35, escalated: false },
    { id: "P-2837", name: "Suresh Reddy", age: 67, gender: "M", triage: "yellow", confidence: 0.69,
      symptom: "Shortness of breath on exertion, ankle swelling", since: "1w",
      vitals: { bp: "148/88", spo2: "95%", hr: "84", temp: "36.9°C" },
      abha: "12-3456-7890-2837", waitMin: 22, escalated: false },
    { id: "P-2836", name: "Lakshmi Nair", age: 45, gender: "F", triage: "green", confidence: 0.91,
      symptom: "Mild headache, eye strain after computer work", since: "5d",
      vitals: { bp: "120/78", spo2: "99%", hr: "68", temp: "36.6°C" },
      abha: "12-3456-7890-2836", waitMin: 48, escalated: false },
  ]), []);

  const sevColors = {
    red: { bg: "#FCE8E4", fg: "#A8331E", dot: "#E2725B" },
    yellow: { bg: "#FBF1D8", fg: "#7A5A1A", dot: "#D9A53A" },
    green: { bg: "#E5F0E2", fg: "#3F6B3F", dot: "#7BA17C" },
  };
  const sevLabel = (k) => ({ red: "EMERGENCY", yellow: "URGENT", green: "ROUTINE" })[k];

  const stats = {
    red: queue.filter(p => p.triage === "red").length,
    yellow: queue.filter(p => p.triage === "yellow").length,
    green: queue.filter(p => p.triage === "green").length,
    avgWait: Math.round(queue.reduce((a, p) => a + p.waitMin, 0) / queue.length),
  };

  // Adherence sample data
  const adherence = [
    { drug: "Metformin 500mg", patient: "P-2812", taken: 18, missed: 2, last: "08:02", trend: "up" },
    { drug: "Amlodipine 5mg", patient: "P-2841", taken: 22, missed: 0, last: "07:58", trend: "up" },
    { drug: "Atorvastatin 10mg", patient: "P-2799", taken: 14, missed: 6, last: "missed", trend: "down" },
    { drug: "Levothyroxine 50mcg", patient: "P-2820", taken: 20, missed: 1, last: "06:30", trend: "up" },
    { drug: "Insulin Glargine", patient: "P-2841", taken: 19, missed: 3, last: "21:14", trend: "flat" },
  ];

  // Audit log
  const auditLog = [
    { ts: "10:42:17", evt: "Triage RED · P-2841 → Dr. Mehta · SOS dispatched", code: "FR-10.1" },
    { ts: "10:41:54", evt: "Triage classification confidence 0.92 (>0.7)", code: "FR-07.1" },
    { ts: "10:41:39", evt: "ABHA consent verified · 12-3456-7890-2841", code: "FR-23.1" },
    { ts: "10:38:11", evt: "Booking BK-9F2A confirmed · P-2840", code: "FR-11.1" },
    { ts: "10:31:02", evt: "Adverse event flag · Atorvastatin · P-2799", code: "FR-21.1" },
    { ts: "10:27:48", evt: "Reminder dispatched · WhatsApp · 4 patients", code: "FR-19.1" },
    { ts: "10:14:03", evt: "HIS slot fetch · Cardiology · 24h window", code: "FR-11.1" },
  ];

  return (
    <div style={{
      width: "100vw", height: "100vh", background: theme.bg, color: theme.ink,
      fontFamily: "'Inter Tight', -apple-system, sans-serif",
      display: "grid", gridTemplateColumns: "240px 1fr", overflow: "hidden",
    }} data-screen-label="02 Clinician Dashboard">

      {/* Sidebar */}
      <aside style={{
        background: theme.panel, borderRight: `1px solid ${theme.line}`,
        display: "flex", flexDirection: "column", padding: "24px 0",
      }}>
        <div style={{ padding: "0 22px 24px", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 9, background: theme.coral,
            display: "grid", placeItems: "center", color: "#fff", fontWeight: 700, fontFamily: "Fraunces, serif" }}>स</div>
          <div>
            <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 17, fontWeight: 600 }}>Sahay</div>
            <div style={{ fontSize: 10, color: theme.muted, letterSpacing: 0.5, textTransform: "uppercase" }}>Clinician</div>
          </div>
        </div>

        {[
          { k: "queue", label: "Triage Queue", icon: "◐", count: queue.length },
          { k: "patient", label: "Patient Detail", icon: "◉", count: null },
          { k: "adherence", label: "Adherence", icon: "◑", count: adherence.length },
          { k: "audit", label: "Audit Log", icon: "◒", count: null },
          { k: "analytics", label: "Analytics", icon: "◓", count: null },
        ].map(item => (
          <button key={item.k} onClick={() => setTab(item.k)} style={{
            display: "flex", alignItems: "center", gap: 12, padding: "11px 22px",
            background: tab === item.k ? `${theme.coral}14` : "transparent",
            border: "none", borderLeft: `3px solid ${tab === item.k ? theme.coral : "transparent"}`,
            color: tab === item.k ? theme.ink : theme.muted, cursor: "pointer", fontSize: 13,
            fontFamily: "inherit", fontWeight: tab === item.k ? 600 : 500, textAlign: "left",
          }}>
            <span style={{ fontSize: 12, opacity: 0.7 }}>{item.icon}</span>
            <span style={{ flex: 1 }}>{item.label}</span>
            {item.count != null && (
              <span style={{ fontSize: 10, background: theme.line, padding: "2px 7px", borderRadius: 999 }}>{item.count}</span>
            )}
          </button>
        ))}

        <div style={{ marginTop: "auto", padding: "20px 22px", borderTop: `1px solid ${theme.line}`, fontSize: 11, color: theme.muted }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: theme.sage,
              display: "grid", placeItems: "center", color: "#fff", fontWeight: 600, fontSize: 11 }}>DM</div>
            <div>
              <div style={{ color: theme.ink, fontWeight: 600, fontSize: 12 }}>Dr. Mehta</div>
              <div>Cardiology · MO-4421</div>
            </div>
          </div>
          <div style={{ fontSize: 10, fontFamily: "ui-monospace, monospace", marginTop: 8 }}>
            ● ABDM linked<br/>● Audit: ON
          </div>
        </div>
      </aside>

      {/* Main */}
      <main style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Top bar */}
        <header style={{
          padding: "20px 32px", display: "flex", alignItems: "center",
          borderBottom: `1px solid ${theme.line}`, gap: 16,
        }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 26, fontWeight: 600, letterSpacing: -0.4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {tab === "queue" && "Triage Queue"}
              {tab === "patient" && (selected ? selected.name : "Select a patient")}
              {tab === "adherence" && "Medication Adherence"}
              {tab === "audit" && "Audit & Compliance Log"}
              {tab === "analytics" && "Analytics"}
            </div>
            <div style={{ fontSize: 12, color: theme.muted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {tab === "queue" && `${queue.length} active · avg wait ${stats.avgWait}m`}
              {tab === "patient" && (selected ? `ABHA · ${selected.abha}` : "Click a patient from the queue")}
              {tab === "adherence" && "FR-21.1 · WhatsApp → SMS failover"}
              {tab === "audit" && "ABDM compliant · immutable trail"}
              {tab === "analytics" && "Last 7 days"}
            </div>
          </div>

          <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
            {/* KPI pills */}
            {tab === "queue" && (
              <>
                <KPI color={sevColors.red.dot} label="Red" v={stats.red} />
                <KPI color={sevColors.yellow.dot} label="Yellow" v={stats.yellow} />
                <KPI color={sevColors.green.dot} label="Green" v={stats.green} />
              </>
            )}
            <div style={{ fontSize: 11, fontFamily: "ui-monospace, monospace", color: theme.muted, marginLeft: 8 }}>
              {new Date().toLocaleTimeString()}
            </div>
          </div>
        </header>

        {/* Body */}
        <div style={{ flex: 1, overflow: "auto", padding: "24px 32px" }}>
          {tab === "queue" && (
            <QueueTab queue={queue} sevColors={sevColors} sevLabel={sevLabel} theme={theme}
              onSelect={(p) => { setSelected(p); setTab("patient"); }} />
          )}
          {tab === "patient" && (
            <PatientDetail patient={selected} theme={theme} sevColors={sevColors} sevLabel={sevLabel} />
          )}
          {tab === "adherence" && (
            <AdherenceTab data={adherence} theme={theme} />
          )}
          {tab === "audit" && (
            <AuditTab log={auditLog} theme={theme} />
          )}
          {tab === "analytics" && (
            <AnalyticsTab queue={queue} theme={theme} sevColors={sevColors} />
          )}
        </div>
      </main>
    </div>
  );
}

function KPI({ color, label, v }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px",
      borderRadius: 999, background: `${color}18`, border: `1px solid ${color}40`, fontSize: 12 }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }}></span>
      <span style={{ fontWeight: 600 }}>{v}</span>
      <span style={{ opacity: 0.7 }}>{label}</span>
    </div>
  );
}

function QueueTab({ queue, sevColors, sevLabel, theme, onSelect }) {
  const sorted = [...queue].sort((a, b) => {
    const order = { red: 0, yellow: 1, green: 2 };
    return order[a.triage] - order[b.triage] || a.waitMin - b.waitMin;
  });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {sorted.map(p => {
        const c = sevColors[p.triage];
        return (
          <button key={p.id} onClick={() => onSelect(p)} style={{
            background: theme.panel, border: `1px solid ${theme.line}`,
            borderLeft: `3px solid ${c.dot}`, borderRadius: 12, padding: "16px 18px",
            display: "grid", gridTemplateColumns: "auto 1fr auto auto auto", gap: 18, alignItems: "center",
            cursor: "pointer", textAlign: "left", color: theme.ink, fontFamily: "inherit",
            transition: "all .15s",
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-1px)"; e.currentTarget.style.boxShadow = "0 6px 24px rgba(0,0,0,0.06)"; }}
          onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
          >
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: theme.line,
              display: "grid", placeItems: "center", fontWeight: 600, fontSize: 13 }}>
              {p.name.split(" ").map(n => n[0]).join("").slice(0,2)}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>
                {p.name} <span style={{ color: theme.muted, fontWeight: 400 }}>· {p.age}{p.gender}</span>
                {p.escalated && <span style={{ marginLeft: 8, fontSize: 10, color: c.dot, fontWeight: 700, letterSpacing: 0.6 }}>🚨 SOS</span>}
              </div>
              <div style={{ fontSize: 12, color: theme.muted, lineHeight: 1.4,
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>
                {p.symptom}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
              <span style={{ background: c.bg, color: c.fg, padding: "3px 9px", borderRadius: 999,
                fontSize: 10, fontWeight: 700, letterSpacing: 0.6 }}>
                {sevLabel(p.triage)}
              </span>
              <span style={{ fontSize: 10, color: theme.muted, fontFamily: "ui-monospace, monospace" }}>
                conf {Math.round(p.confidence * 100)}%
              </span>
            </div>
            <div style={{ fontSize: 11, color: theme.muted, fontFamily: "ui-monospace, monospace", textAlign: "right", minWidth: 60 }}>
              <div>onset</div><div style={{ color: theme.ink, fontWeight: 600 }}>{p.since}</div>
            </div>
            <div style={{ fontSize: 11, color: theme.muted, fontFamily: "ui-monospace, monospace", textAlign: "right", minWidth: 60 }}>
              <div>wait</div><div style={{ color: p.waitMin === 0 ? c.dot : theme.ink, fontWeight: 600 }}>
                {p.waitMin === 0 ? "NOW" : `${p.waitMin}m`}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function PatientDetail({ patient, theme, sevColors, sevLabel }) {
  if (!patient) {
    return (
      <div style={{ padding: 60, textAlign: "center", color: theme.muted }}>
        ← Select a patient from the queue
      </div>
    );
  }
  const c = sevColors[patient.triage];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 18, alignItems: "start" }}>
      {/* Left column */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Header card */}
        <div style={{ background: theme.panel, border: `1px solid ${theme.line}`,
          borderLeft: `4px solid ${c.dot}`, borderRadius: 14, padding: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 56, height: 56, borderRadius: "50%", background: theme.line,
              display: "grid", placeItems: "center", fontWeight: 600, fontSize: 18 }}>
              {patient.name.split(" ").map(n => n[0]).join("").slice(0,2)}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 22, fontWeight: 600 }}>{patient.name}</div>
              <div style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>
                {patient.age} {patient.gender === "M" ? "Male" : "Female"} · {patient.id} · ABHA {patient.abha}
              </div>
            </div>
            <span style={{ background: c.bg, color: c.fg, padding: "6px 12px", borderRadius: 8,
              fontSize: 11, fontWeight: 700, letterSpacing: 0.6 }}>
              {sevLabel(patient.triage)} · {Math.round(patient.confidence * 100)}%
            </span>
          </div>
        </div>

        {/* Chief complaint */}
        <Card theme={theme} title="Chief Complaint">
          <div style={{ fontSize: 14, lineHeight: 1.55, color: theme.ink }}>{patient.symptom}</div>
          <div style={{ marginTop: 10, fontSize: 11, color: theme.muted, display: "flex", gap: 14 }}>
            <span>Onset: <strong style={{ color: theme.ink }}>{patient.since}</strong></span>
            <span>Source: <strong style={{ color: theme.ink }}>NLP intent engine</strong></span>
          </div>
        </Card>

        {/* AI assessment */}
        <Card theme={theme} title="AI Triage Assessment">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Row label="Classification" v={<span style={{ color: c.dot, fontWeight: 700 }}>{sevLabel(patient.triage)}</span>} theme={theme} />
            <Row label="Confidence" v={`${Math.round(patient.confidence * 100)}%`} theme={theme} />
            <Row label="Rule chain" v="WHO-CHEST-01 → ICMR-CARDIAC-04" theme={theme} mono />
            <Row label="Recommendation" v={patient.triage === "red" ? "Immediate ECG, troponin, cardiology consult" :
              patient.triage === "yellow" ? "Same-day GP review, baseline labs" :
              "Reassure, symptomatic care, follow-up if persists"} theme={theme} />
          </div>
        </Card>

        {/* Action panel */}
        <div style={{ display: "flex", gap: 10 }}>
          <ActionBtn theme={theme} primary>Accept · Begin consult</ActionBtn>
          <ActionBtn theme={theme}>Reassign</ActionBtn>
          <ActionBtn theme={theme}>Order labs</ActionBtn>
          <ActionBtn theme={theme}>Override triage</ActionBtn>
        </div>
      </div>

      {/* Right column */}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Card theme={theme} title="Vitals (last reading)">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Vital label="BP" v={patient.vitals.bp} unit="mmHg" theme={theme} />
            <Vital label="SpO₂" v={patient.vitals.spo2} unit="" theme={theme} />
            <Vital label="HR" v={patient.vitals.hr} unit="bpm" theme={theme} />
            <Vital label="Temp" v={patient.vitals.temp} unit="" theme={theme} />
          </div>
        </Card>

        <Card theme={theme} title="Conversation Transcript">
          <div style={{ fontSize: 12, lineHeight: 1.6, color: theme.muted, display: "flex", flexDirection: "column", gap: 8 }}>
            <Quote who="Patient" theme={theme}>I've had chest pain since this morning, getting worse</Quote>
            <Quote who="Sahay" theme={theme}>I'm sorry to hear that. On a scale of 1–10, how severe?</Quote>
            <Quote who="Patient" theme={theme}>8 out of 10. Spreading to my left arm, sweating</Quote>
            <Quote who="Sahay" theme={theme}>This sounds serious. I'm escalating to a doctor immediately.</Quote>
          </div>
        </Card>

        <Card theme={theme} title="History (ABHA pull)">
          <div style={{ fontSize: 12, color: theme.muted, lineHeight: 1.7 }}>
            <div>• Hypertension (2021)</div>
            <div>• Type 2 Diabetes (2019)</div>
            <div>• Allergy: Penicillin</div>
            <div>• Last consult: 14 Mar 2026 · Dr. Singh</div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Card({ title, children, theme }) {
  return (
    <div style={{ background: theme.panel, border: `1px solid ${theme.line}`,
      borderRadius: 14, padding: 18 }}>
      <div style={{ fontSize: 10, letterSpacing: 1.4, color: theme.muted,
        textTransform: "uppercase", fontWeight: 600, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function Row({ label, v, theme, mono }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
      fontSize: 13, paddingBottom: 6, borderBottom: `1px dashed ${theme.line}` }}>
      <span style={{ color: theme.muted }}>{label}</span>
      <span style={{ fontFamily: mono ? "ui-monospace, monospace" : "inherit", fontSize: mono ? 11 : 13, textAlign: "right" }}>{v}</span>
    </div>
  );
}

function Vital({ label, v, unit, theme }) {
  return (
    <div style={{ background: theme.bg, borderRadius: 10, padding: "10px 12px" }}>
      <div style={{ fontSize: 10, color: theme.muted, letterSpacing: 0.6, textTransform: "uppercase" }}>{label}</div>
      <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 22, fontWeight: 600, marginTop: 2 }}>
        {v}<span style={{ fontSize: 11, color: theme.muted, marginLeft: 4, fontFamily: "inherit", fontWeight: 400 }}>{unit}</span>
      </div>
    </div>
  );
}

function Quote({ who, theme, children }) {
  return (
    <div style={{ borderLeft: `2px solid ${theme.line}`, paddingLeft: 10 }}>
      <div style={{ fontSize: 10, color: theme.coral, letterSpacing: 0.8, textTransform: "uppercase", fontWeight: 600 }}>{who}</div>
      <div style={{ color: theme.ink }}>{children}</div>
    </div>
  );
}

function ActionBtn({ theme, primary, children }) {
  return (
    <button style={{
      padding: "10px 16px", borderRadius: 10, border: `1px solid ${primary ? theme.coral : theme.line}`,
      background: primary ? theme.coral : theme.panel, color: primary ? "#fff" : theme.ink,
      fontWeight: 600, fontSize: 12, cursor: "pointer", fontFamily: "inherit",
    }}>{children}</button>
  );
}

function AdherenceTab({ data, theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 80px",
        gap: 10, padding: "8px 16px", fontSize: 10, color: theme.muted,
        textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>
        <div>Drug · Patient</div><div>Taken</div><div>Missed</div><div>Adherence</div><div>Last</div><div>Trend</div>
      </div>
      {data.map((r, i) => {
        const total = r.taken + r.missed;
        const pct = Math.round((r.taken / total) * 100);
        const ok = pct >= 80;
        return (
          <div key={i} style={{ background: theme.panel, border: `1px solid ${theme.line}`,
            borderRadius: 10, padding: "12px 16px", display: "grid",
            gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 80px", gap: 10, alignItems: "center", fontSize: 13 }}>
            <div>
              <div style={{ fontWeight: 600 }}>{r.drug}</div>
              <div style={{ fontSize: 11, color: theme.muted, fontFamily: "ui-monospace, monospace" }}>{r.patient}</div>
            </div>
            <div>{r.taken}</div>
            <div style={{ color: r.missed > 3 ? "#A8331E" : theme.ink }}>{r.missed}</div>
            <div>
              <div style={{ height: 6, background: theme.line, borderRadius: 3, overflow: "hidden", marginBottom: 4 }}>
                <div style={{ width: `${pct}%`, height: "100%", background: ok ? theme.sage : theme.coral }} />
              </div>
              <div style={{ fontSize: 11, color: theme.muted }}>{pct}%</div>
            </div>
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11,
              color: r.last === "missed" ? "#A8331E" : theme.muted }}>{r.last}</div>
            <div style={{ fontSize: 18, color: r.trend === "up" ? theme.sage : r.trend === "down" ? "#A8331E" : theme.muted }}>
              {r.trend === "up" ? "↗" : r.trend === "down" ? "↘" : "→"}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AuditTab({ log, theme }) {
  return (
    <div style={{ background: theme.panel, border: `1px solid ${theme.line}`, borderRadius: 12, overflow: "hidden" }}>
      {log.map((r, i) => (
        <div key={i} style={{ padding: "12px 18px", display: "grid",
          gridTemplateColumns: "90px 1fr auto", gap: 16, alignItems: "center", fontSize: 13,
          borderBottom: i < log.length - 1 ? `1px solid ${theme.line}` : "none",
          fontFamily: "ui-monospace, monospace" }}>
          <div style={{ color: theme.muted, fontSize: 11 }}>{r.ts}</div>
          <div>{r.evt}</div>
          <div style={{ fontSize: 10, padding: "2px 8px", borderRadius: 999,
            background: theme.line, color: theme.muted }}>{r.code}</div>
        </div>
      ))}
    </div>
  );
}

function AnalyticsTab({ queue, theme, sevColors }) {
  // Synthetic 7-day data
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const series = [
    { day: "Mon", red: 2, yellow: 8, green: 14 },
    { day: "Tue", red: 1, yellow: 10, green: 17 },
    { day: "Wed", red: 3, yellow: 12, green: 15 },
    { day: "Thu", red: 2, yellow: 9, green: 19 },
    { day: "Fri", red: 4, yellow: 14, green: 22 },
    { day: "Sat", red: 1, yellow: 7, green: 11 },
    { day: "Sun", red: 1, yellow: 6, green: 9 },
  ];
  const max = Math.max(...series.map(s => s.red + s.yellow + s.green));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
      <Card title="Triage volume — last 7 days" theme={theme}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 200, padding: "16px 0" }}>
          {series.map(s => {
            const total = s.red + s.yellow + s.green;
            const h = (total / max) * 100;
            return (
              <div key={s.day} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ flex: 1, width: "100%", display: "flex", flexDirection: "column-reverse", alignItems: "stretch" }}>
                  <div style={{ height: `${(s.red / max) * 100}%`, background: sevColors.red.dot, borderRadius: "4px 4px 0 0", minHeight: 2 }} />
                  <div style={{ height: `${(s.yellow / max) * 100}%`, background: sevColors.yellow.dot }} />
                  <div style={{ height: `${(s.green / max) * 100}%`, background: sevColors.green.dot, borderRadius: "0 0 4px 4px" }} />
                </div>
                <div style={{ fontSize: 11, color: theme.muted }}>{s.day}</div>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 11, color: theme.muted, justifyContent: "center" }}>
          <Legend c={sevColors.red.dot} l="Red" />
          <Legend c={sevColors.yellow.dot} l="Yellow" />
          <Legend c={sevColors.green.dot} l="Green" />
        </div>
      </Card>

      <Card title="Avg triage confidence" theme={theme}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 48, fontWeight: 600, lineHeight: 1 }}>
          84.3<span style={{ fontSize: 22, color: theme.muted }}>%</span>
        </div>
        <div style={{ fontSize: 12, color: theme.sage, marginTop: 4 }}>↗ +2.1% vs last week</div>
        <div style={{ marginTop: 18, fontSize: 11, color: theme.muted, lineHeight: 1.6 }}>
          12.4% of cases fell below 70% threshold and were auto-defaulted to Yellow per FR-07.1 safety rule.
        </div>
      </Card>

      <Card title="Avg time to clinician" theme={theme}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 48, fontWeight: 600, lineHeight: 1 }}>
          4.2<span style={{ fontSize: 22, color: theme.muted }}>m</span>
        </div>
        <div style={{ fontSize: 12, color: theme.sage, marginTop: 4 }}>Red SOS: 4.1s avg</div>
        <div style={{ marginTop: 18, fontSize: 11, color: theme.muted, lineHeight: 1.6 }}>
          Within FR-10.1 SLA (5s Red dispatch). 100% of escalations met SLA this week.
        </div>
      </Card>

      <Card title="Adherence rate" theme={theme}>
        <div style={{ fontFamily: "Fraunces, serif", fontSize: 48, fontWeight: 600, lineHeight: 1 }}>
          81<span style={{ fontSize: 22, color: theme.muted }}>%</span>
        </div>
        <div style={{ fontSize: 12, color: "#A8331E", marginTop: 4 }}>↘ -1.4% — 3 patients below 60%</div>
        <div style={{ marginTop: 18, fontSize: 11, color: theme.muted, lineHeight: 1.6 }}>
          WhatsApp delivery rate 99.2%. SMS failover used in 2.3% of dispatches.
        </div>
      </Card>
    </div>
  );
}

function Legend({ c, l }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
      <span style={{ width: 8, height: 8, borderRadius: 2, background: c }}></span>{l}
    </span>
  );
}

window.ClinicianDashboard = ClinicianDashboard;
