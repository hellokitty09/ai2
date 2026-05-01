// AHCS Sahay — Chatbot prototype
const { useState, useEffect, useRef, useCallback, useMemo } = React;

// ---------- Theme tokens ----------
const themes = {
  warm: {
    bg: "#F7F2EC",
    panel: "#FFFCF7",
    ink: "#1F1A16",
    muted: "#7A6F66",
    line: "rgba(31,26,22,0.08)",
    coral: "#E2725B",
    sage: "#7BA17C",
    accentInk: "#fff",
    sceneBg: "linear-gradient(180deg, #F2E7DC 0%, #E9D9C9 100%)",
  },
  clinical: {
    bg: "#F2F6F8",
    panel: "#FFFFFF",
    ink: "#0E1B26",
    muted: "#5C6B78",
    line: "rgba(14,27,38,0.08)",
    coral: "#2F7D8A",
    sage: "#5BB5A6",
    accentInk: "#fff",
    sceneBg: "linear-gradient(180deg, #DCE9EE 0%, #BFD4DC 100%)",
  },
  midnight: {
    bg: "#0E0E12",
    panel: "#16161D",
    ink: "#F2EFEA",
    muted: "#9A958E",
    line: "rgba(255,255,255,0.08)",
    coral: "#E89A6B",
    sage: "#86C09A",
    accentInk: "#0E0E12",
    sceneBg: "radial-gradient(80% 60% at 50% 40%, #2A2533 0%, #0E0E12 70%)",
  },
};

// ---------- Copy (EN / HI) ----------
const copy = {
  en: {
    appName: "Sahay",
    tagline: "Your AI health companion",
    placeholder: "Describe how you're feeling…",
    triage: "Symptom Check",
    booking: "Book Appointment",
    meds: "Medication",
    persona_patient: "Patient",
    persona_clinician: "Clinician",
    consent_title: "Consent & ABHA",
    consent_body: "I consent to share symptom data with treating clinicians under ABDM. Health records linked to ABHA ID.",
    consent_cta: "I agree",
    listening: "Listening…",
    send: "Send",
    welcome_t: "Hi, I'm Sahay.",
    welcome_b: "Tell me what's bothering you today — symptoms, an appointment to book, or a medication you're taking.",
    suggest: ["I have chest pain since morning", "Book a cardiology slot", "Set a reminder for Metformin"],
    replay: "Replay demo",
    redAlert: "Emergency triage — escalating to Doctor Dashboard",
    severity: { red: "Emergency", yellow: "Urgent", green: "Routine" },
  },
  hi: {
    appName: "सहाय",
    tagline: "आपका एआई स्वास्थ्य साथी",
    placeholder: "बताइए आप कैसा महसूस कर रहे हैं…",
    triage: "लक्षण जाँच",
    booking: "अपॉइंटमेंट",
    meds: "दवाइयाँ",
    persona_patient: "मरीज़",
    persona_clinician: "चिकित्सक",
    consent_title: "सहमति और आभा",
    consent_body: "मैं ABDM के तहत अपने लक्षण डेटा को चिकित्सकों के साथ साझा करने की सहमति देता/देती हूँ।",
    consent_cta: "स्वीकार",
    listening: "सुन रहा हूँ…",
    send: "भेजें",
    welcome_t: "नमस्ते, मैं सहाय हूँ।",
    welcome_b: "मुझे बताइए — लक्षण, अपॉइंटमेंट, या दवा का रिमाइंडर।",
    suggest: ["सुबह से सीने में दर्द है", "हृदय रोग की अपॉइंटमेंट", "मेटफॉर्मिन का रिमाइंडर लगाओ"],
    replay: "डेमो दोबारा",
    redAlert: "आपातकालीन — डॉक्टर डैशबोर्ड को सूचित किया जा रहा है",
    severity: { red: "आपातकाल", yellow: "अति‑शीघ्र", green: "सामान्य" },
  },
};

// ---------- System prompts for Claude ----------
const triageSystem = `You are Sahay, a warm clinical triage assistant for the Indian AHCS system. Speak briefly (1-3 sentences), with empathy. Ask one focused follow-up at a time about: symptom location, duration, severity (1-10), associated symptoms.

After 1-3 turns, when you have enough signal, output a JSON object on the LAST line of your response in this exact form (and ONLY at the end):
\`\`\`json
{"triage":"red|yellow|green","confidence":0.0-1.0,"reason":"short clinical reason","redFlags":["..."],"recommend":"short next step"}
\`\`\`
Rules: chest pain + radiation/sweating, stroke signs (FAST), severe breathing trouble, anaphylaxis, severe bleeding, suicidal ideation → RED. Moderate but non-life-threatening (high fever 3+ days, persistent vomiting, moderate injury) → YELLOW. Mild self-limiting (cold, mild ache, minor rash) → GREEN. If confidence < 0.7, default to YELLOW.`;

const bookingSystem = `You are Sahay, a friendly appointment booking assistant for an Indian hospital using HIS over OAuth 2.0. Be concise. Ask the patient for department/specialty if not given. When ready to show slots, end your reply with a JSON block on its own line:
\`\`\`json
{"action":"showSlots","department":"...","slots":[{"id":"S1","doctor":"Dr. ...","time":"Tue 30 Apr, 10:30 AM","mode":"In-person|Tele"}]}
\`\`\`
Provide exactly 3 plausible slots across the next 3 days. After user confirms a slot, respond with confirmation and JSON {"action":"booked","bookingId":"BK-...","slot":{...}}.`;

const medsSystem = `You are Sahay, a medication reminder assistant. Help the patient set up a reminder. Ask only what's missing: drug name, dose, frequency (e.g. "twice daily"), times, channel (WhatsApp/SMS). When complete, end with:
\`\`\`json
{"action":"reminderSet","drug":"...","dose":"...","schedule":["08:00","20:00"],"channel":"WhatsApp"}
\`\`\`
Be warm, very brief (1-2 sentences).`;

const systems = { triage: triageSystem, booking: bookingSystem, meds: medsSystem };

// ---------- Small helpers ----------
function extractJson(text) {
  const fence = text.match(/```json\s*([\s\S]*?)```/i);
  const raw = fence ? fence[1] : (text.match(/\{[\s\S]*\}\s*$/)?.[0] ?? null);
  if (!raw) return { clean: text, data: null };
  try {
    const data = JSON.parse(raw);
    const clean = text.replace(/```json[\s\S]*?```/i, "").replace(/\{[\s\S]*\}\s*$/, "").trim();
    return { clean: clean || text.replace(raw, "").trim(), data };
  } catch {
    return { clean: text, data: null };
  }
}

const uid = () => Math.random().toString(36).slice(2, 9);

// ---------- 3D Spline scene (lazy via iframe-friendly script) ----------
function SplineScene({ on, theme }) {
  const [ready, setReady] = useState(!!window.customElements?.get("spline-viewer"));
  useEffect(() => {
    if (ready) return;
    if (document.querySelector('script[data-spline-viewer]')) {
      const check = setInterval(() => {
        if (window.customElements?.get("spline-viewer")) { setReady(true); clearInterval(check); }
      }, 200);
      return () => clearInterval(check);
    }
    const s = document.createElement("script");
    s.type = "module";
    s.src = "https://unpkg.com/@splinetool/viewer@1.9.28/build/spline-viewer.js";
    s.dataset.splineViewer = "1";
    s.onload = () => setReady(true);
    document.head.appendChild(s);
  }, [ready]);

  if (!on) {
    return (
      <div style={{
        width: "100%", height: "100%", background: theme.sceneBg,
        display: "grid", placeItems: "center",
        color: theme.muted, fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: 1,
      }}>◯ scene off</div>
    );
  }
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", background: theme.sceneBg }}>
      {ready && React.createElement("spline-viewer", {
        url: "https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode",
        "loading-anim-type": "none",
        style: { width: "100%", height: "100%", display: "block" },
      })}
      {!ready && (
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center",
          color: theme.muted, fontFamily: "ui-monospace, monospace", fontSize: 11 }}>loading 3D…</div>
      )}
      {/* Mask Spline watermark */}
      <div style={{ position: "absolute", right: 0, bottom: 0, width: 170, height: 56,
        background: theme.sceneBg, pointerEvents: "none" }} />
    </div>
  );
}

// ---------- Triage Badge ----------
function TriageBadge({ data, t, theme }) {
  if (!data) return null;
  const colors = {
    red: { bg: "#FCE8E4", fg: "#A8331E", dot: "#E2725B" },
    yellow: { bg: "#FBF1D8", fg: "#7A5A1A", dot: "#D9A53A" },
    green: { bg: "#E5F0E2", fg: "#3F6B3F", dot: "#7BA17C" },
  }[data.triage] || { bg: "#eee", fg: "#333", dot: "#999" };
  return (
    <div style={{
      background: colors.bg, color: colors.fg,
      borderRadius: 14, padding: "14px 16px",
      display: "flex", flexDirection: "column", gap: 6,
      border: `1px solid ${colors.fg}22`,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600 }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", background: colors.dot, boxShadow: `0 0 0 4px ${colors.dot}33` }}></span>
        {t.severity[data.triage]} · {Math.round((data.confidence || 0) * 100)}%
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.45, opacity: 0.9 }}>{data.reason}</div>
      {data.recommend && (
        <div style={{ fontSize: 12, opacity: 0.75, marginTop: 2, fontStyle: "italic" }}>→ {data.recommend}</div>
      )}
      {data.redFlags?.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 4 }}>
          {data.redFlags.map((f, i) => (
            <span key={i} style={{ fontSize: 11, background: "#fff7", padding: "2px 8px", borderRadius: 999 }}>{f}</span>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Slot picker ----------
function SlotPicker({ data, onPick, theme }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 1.4, color: theme.muted }}>
        {data.department} · 3 slots
      </div>
      {data.slots?.map((s) => (
        <button key={s.id} onClick={() => onPick(s)} style={{
          textAlign: "left", padding: "12px 14px", borderRadius: 12,
          border: `1px solid ${theme.line}`, background: theme.panel, color: theme.ink,
          cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
          transition: "all .15s",
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = theme.coral; e.currentTarget.style.transform = "translateY(-1px)"; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = theme.line; e.currentTarget.style.transform = "translateY(0)"; }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{s.doctor}</div>
            <div style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>{s.time} · {s.mode}</div>
          </div>
          <span style={{ fontSize: 12, color: theme.coral, fontWeight: 600 }}>Book →</span>
        </button>
      ))}
    </div>
  );
}

// ---------- Booking confirmation ----------
function BookingCard({ data, theme }) {
  return (
    <div style={{
      background: theme.panel, border: `1px solid ${theme.line}`, borderRadius: 14, padding: 14,
      display: "flex", flexDirection: "column", gap: 6,
    }}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, color: theme.sage, fontWeight: 600 }}>✓ CONFIRMED</div>
      <div style={{ fontWeight: 600 }}>{data.slot?.doctor}</div>
      <div style={{ fontSize: 13, color: theme.muted }}>{data.slot?.time} · {data.slot?.mode}</div>
      <div style={{ fontSize: 11, color: theme.muted, marginTop: 4, fontFamily: "ui-monospace, monospace" }}>
        Booking ID · {data.bookingId}
      </div>
    </div>
  );
}

// ---------- Reminder card ----------
function ReminderCard({ data, theme }) {
  return (
    <div style={{
      background: theme.panel, border: `1px solid ${theme.line}`, borderRadius: 14, padding: 14,
      display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, color: theme.coral, fontWeight: 600 }}>⏰ REMINDER SET</div>
      <div style={{ fontWeight: 600, fontSize: 16 }}>{data.drug} <span style={{ color: theme.muted, fontWeight: 400, fontSize: 13 }}>· {data.dose}</span></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(data.schedule || []).map((t, i) => (
          <span key={i} style={{ fontSize: 12, padding: "4px 10px", borderRadius: 999, background: `${theme.sage}22`, color: theme.sage, fontWeight: 600 }}>
            {t}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 11, color: theme.muted }}>via {data.channel} · adherence logged</div>
    </div>
  );
}

// ---------- Doctor Escalation Toast ----------
function EscalationToast({ show, t, theme, onClose }) {
  if (!show) return null;
  return (
    <div style={{
      position: "absolute", top: 24, right: 24, zIndex: 50,
      background: "#1F1A16", color: "#fff", borderRadius: 14, padding: "14px 16px",
      maxWidth: 320, boxShadow: "0 18px 50px rgba(0,0,0,0.25)",
      animation: "slideIn .35s ease-out",
      borderLeft: "3px solid #E2725B",
    }}>
      <div style={{ fontSize: 11, letterSpacing: 1.4, color: "#E2725B", fontWeight: 700 }}>🚨 SOS ESCALATED</div>
      <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.45 }}>{t.redAlert}</div>
      <div style={{ marginTop: 8, fontSize: 11, fontFamily: "ui-monospace, monospace", opacity: 0.6 }}>
        FR-10.1 · UC-03 · {new Date().toLocaleTimeString()}
      </div>
      <button onClick={onClose} style={{
        position: "absolute", top: 8, right: 10, background: "none", border: "none", color: "#fff8", cursor: "pointer", fontSize: 14,
      }}>×</button>
    </div>
  );
}

// ---------- Voice waveform ----------
function Waveform({ active, theme }) {
  const bars = 18;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3, height: 22 }}>
      {Array.from({ length: bars }).map((_, i) => (
        <span key={i} style={{
          width: 3, borderRadius: 2, background: theme.coral,
          height: active ? `${30 + Math.sin(Date.now() / 200 + i) * 30 + Math.random() * 20}%` : "20%",
          animation: active ? `wave ${0.6 + (i % 4) * 0.15}s ease-in-out ${i * 0.04}s infinite alternate` : "none",
          opacity: active ? 1 : 0.3,
        }} />
      ))}
    </div>
  );
}

// ---------- Message bubble ----------
function Bubble({ msg, theme }) {
  const isUser = msg.role === "user";
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start",
      gap: 6, animation: "fadeUp .35s ease-out",
    }}>
      {msg.text && (
        <div style={{
          background: isUser ? theme.ink : theme.panel,
          color: isUser ? theme.bg : theme.ink,
          padding: "10px 14px", borderRadius: 16,
          borderTopRightRadius: isUser ? 4 : 16, borderTopLeftRadius: isUser ? 16 : 4,
          maxWidth: "85%", fontSize: 14, lineHeight: 1.5,
          border: isUser ? "none" : `1px solid ${theme.line}`,
          whiteSpace: "pre-wrap",
        }}>
          {msg.text}
        </div>
      )}
      {msg.widget}
    </div>
  );
}

// ---------- Demo script ----------
const demoScript = [
  { role: "user", text: "I've had chest pain since this morning, it's getting worse" },
  { role: "user", text: "8 out of 10. It's spreading to my left arm and I'm sweating a lot" },
];

// ---------- Top-level App router ----------
function App() {
  const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
    "themeKey": "warm",
    "scene3d": true,
    "lang": "en",
    "voice": false,
    "persona": "patient"
  }/*EDITMODE-END*/;
  const [tweaks, setTweak] = window.useTweaks(TWEAK_DEFAULTS);
  const theme = themes[tweaks.themeKey] || themes.warm;
  const t = copy[tweaks.lang] || copy.en;

  const tweaksUI = (
    <window.TweaksPanel title="Tweaks">
      <window.TweakSection title="Theme">
        <window.TweakRadio label="Aesthetic" value={tweaks.themeKey} onChange={(v) => setTweak("themeKey", v)}
          options={[{ label: "Warm", value: "warm" }, { label: "Clinical", value: "clinical" }, { label: "Midnight", value: "midnight" }]} />
        <window.TweakRadio label="Language" value={tweaks.lang} onChange={(v) => setTweak("lang", v)}
          options={[{ label: "EN", value: "en" }, { label: "हिंदी", value: "hi" }]} />
      </window.TweakSection>
      <window.TweakSection title="Interface">
        <window.TweakToggle label="3D scene" value={tweaks.scene3d} onChange={(v) => setTweak("scene3d", v)} />
        <window.TweakToggle label="Voice mode" value={tweaks.voice} onChange={(v) => setTweak("voice", v)} />
        <window.TweakRadio label="Persona" value={tweaks.persona} onChange={(v) => setTweak("persona", v)}
          options={[{ label: "Patient", value: "patient" }, { label: "Clinician", value: "clinician" }]} />
      </window.TweakSection>
    </window.TweaksPanel>
  );

  return (
    <>
      {tweaks.persona === "clinician"
        ? <window.ClinicianDashboard theme={theme} t={t} lang={tweaks.lang} />
        : <PatientChatbot tweaks={tweaks} setTweak={setTweak} theme={theme} t={t} />}
      <PersonaSwitcher theme={theme} persona={tweaks.persona} setTweak={setTweak} />
      {tweaksUI}
    </>
  );
}

function PersonaSwitcher({ theme, persona, setTweak }) {
  return (
    <div style={{
      position: "fixed", bottom: 24, left: 24, zIndex: 60,
      background: theme.panel, border: `1px solid ${theme.line}`,
      borderRadius: 999, padding: 4, display: "flex", gap: 2,
      boxShadow: "0 10px 30px rgba(0,0,0,0.08)", fontSize: 12, fontWeight: 600,
    }}>
      {[["patient", "Patient app"], ["clinician", "Clinician dashboard"]].map(([k, v]) => (
        <button key={k} onClick={() => setTweak("persona", k)} style={{
          padding: "8px 16px", borderRadius: 999, border: "none", cursor: "pointer",
          background: persona === k ? theme.ink : "transparent",
          color: persona === k ? theme.bg : theme.muted, fontFamily: "inherit", fontSize: 12, fontWeight: 600,
          whiteSpace: "nowrap",
        }}>{v}</button>
      ))}
    </div>
  );
}

// ---------- Patient Chatbot ----------
function PatientChatbot({ tweaks, setTweak, theme, t }) {
  const [mode, setMode] = useState("triage"); // triage | booking | meds
  const [threads, setThreads] = useState({ triage: [], booking: [], meds: [] });
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [escalate, setEscalate] = useState(false);
  const [consent, setConsent] = useState(false);
  const [listening, setListening] = useState(false);
  const sessionId = useMemo(() => uid().toUpperCase(), []);
  const scrollRef = useRef(null);

  const messages = threads[mode];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const pushMsg = (m) => setThreads(prev => ({ ...prev, [mode]: [...prev[mode], { id: uid(), ...m }] }));
  const pushTo = (mk, m) => setThreads(prev => ({ ...prev, [mk]: [...prev[mk], { id: uid(), ...m }] }));

  const callClaude = async (userText, modeKey) => {
    const history = threads[modeKey].filter(m => m.text).map(m => ({ role: m.role, content: m.text }));
    history.push({ role: "user", content: userText });
    try {
      const text = await window.claude.complete({
        system: systems[modeKey],
        messages: history,
      });
      return text;
    } catch (e) {
      return "I'm having trouble reaching the system. Please try again.\n\n```json\n{}\n```";
    }
  };

  const send = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setInput("");
    pushMsg({ role: "user", text });
    setBusy(true);

    const reply = await callClaude(text, mode);
    const { clean, data } = extractJson(reply);

    let widget = null;
    if (mode === "triage" && data?.triage) {
      widget = <TriageBadge data={data} t={t} theme={theme} />;
      if (data.triage === "red") {
        setEscalate(true);
        setTimeout(() => setEscalate(false), 8000);
      }
    } else if (mode === "booking") {
      if (data?.action === "showSlots") {
        widget = <SlotPicker data={data} theme={theme} onPick={(s) => {
          pushTo("booking", { role: "user", text: `Book ${s.doctor} at ${s.time}` });
          setTimeout(async () => {
            setBusy(true);
            const r2 = await callClaude(`Confirm booking with ${s.doctor} at ${s.time}`, "booking");
            const e2 = extractJson(r2);
            pushTo("booking", {
              role: "assistant", text: e2.clean,
              widget: e2.data?.action === "booked" ? <BookingCard data={e2.data} theme={theme} /> : null,
            });
            setBusy(false);
          }, 400);
        }} />;
      } else if (data?.action === "booked") {
        widget = <BookingCard data={data} theme={theme} />;
      }
    } else if (mode === "meds" && data?.action === "reminderSet") {
      widget = <ReminderCard data={data} theme={theme} />;
    }

    pushMsg({ role: "assistant", text: clean, widget });
    setBusy(false);
  };

  const replayDemo = async () => {
    setMode("triage");
    setThreads(prev => ({ ...prev, triage: [] }));
    setEscalate(false);
    await new Promise(r => setTimeout(r, 400));
    for (const step of demoScript) {
      await send(step.text);
      await new Promise(r => setTimeout(r, 600));
    }
  };

  const toggleVoice = () => {
    setListening(v => !v);
    if (!listening) {
      setTimeout(() => {
        setListening(false);
        setInput("I have chest pain since morning, around an 8 out of 10");
      }, 2200);
    }
  };

  // Tweaks panel — replay button only (theme/lang/etc handled by parent App)
  const replayPanel = (
    <window.TweaksPanel title="Demo">
      <window.TweakSection title="Demo">
        <window.TweakButton label={t.replay} onClick={replayDemo} />
      </window.TweakSection>
    </window.TweaksPanel>
  );

  // ---------- Render ----------
  return (
    <div style={{
      width: "100vw", height: "100vh", background: theme.bg, color: theme.ink,
      fontFamily: "'Inter Tight', -apple-system, sans-serif",
      display: "grid", gridTemplateColumns: "1fr 1.1fr", overflow: "hidden",
      position: "relative",
    }} data-screen-label="01 Patient Chatbot">
      {/* Left: 3D + identity */}
      <div style={{
        position: "relative", display: "flex", flexDirection: "column",
        borderRight: `1px solid ${theme.line}`,
      }}>
        <div style={{ padding: "32px 40px 16px", display: "flex", alignItems: "center", gap: 10, zIndex: 2 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: theme.coral, display: "grid", placeItems: "center", color: "#fff", fontWeight: 700, fontSize: 14, fontFamily: "Fraunces, serif" }}>
            स
          </div>
          <div>
            <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 22, letterSpacing: -0.3, fontWeight: 600 }}>{t.appName}</div>
            <div style={{ fontSize: 11, color: theme.muted, letterSpacing: 0.4 }}>{t.tagline}</div>
          </div>
          <div style={{ marginLeft: "auto", fontSize: 10, fontFamily: "ui-monospace, monospace", color: theme.muted, letterSpacing: 1 }}>
            AHCS · v1.0
          </div>
        </div>

        <div style={{ flex: 1, position: "relative", margin: "0 24px 24px", borderRadius: 20, overflow: "hidden", border: `1px solid ${theme.line}` }}>
          <SplineScene on={tweaks.scene3d} theme={theme} />

          {/* Floating welcome card */}
          <div style={{
            position: "absolute", left: 24, bottom: 24, right: 24,
            background: tweaks.themeKey === "midnight" ? "rgba(22,22,29,0.78)" : "rgba(255,252,247,0.82)",
            backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
            border: `1px solid ${theme.line}`, borderRadius: 16, padding: 18,
          }}>
            <div style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 24, lineHeight: 1.15, letterSpacing: -0.4 }}>
              {t.welcome_t}
            </div>
            <div style={{ fontSize: 13, color: theme.muted, marginTop: 6, lineHeight: 1.55 }}>
              {t.welcome_b}
            </div>
          </div>

          {/* (persona pill removed — now in fixed bottom-left switcher) */}
        </div>

        {/* Footer audit strip */}
        <div style={{
          padding: "12px 40px 20px", fontSize: 10, color: theme.muted,
          fontFamily: "ui-monospace, monospace", letterSpacing: 0.6,
          display: "flex", gap: 14, alignItems: "center", borderTop: `1px dashed ${theme.line}`,
        }}>
          <span>● ABDM linked</span>
          <span>● HIS · OAuth 2.0</span>
          <span>● audit logged</span>
          <span style={{ marginLeft: "auto" }}>session #{sessionId}</span>
        </div>
      </div>

      {/* Right: Chat */}
      <div style={{ display: "flex", flexDirection: "column", position: "relative", minWidth: 0 }}>
        <EscalationToast show={escalate} t={t} theme={theme} onClose={() => setEscalate(false)} />

        {/* Mode tabs */}
        <div style={{ padding: "32px 32px 0", display: "flex", gap: 4, borderBottom: `1px solid ${theme.line}` }}>
          {[["triage", t.triage], ["booking", t.booking], ["meds", t.meds]].map(([k, label]) => (
            <button key={k} onClick={() => setMode(k)} style={{
              padding: "10px 18px", border: "none", background: "transparent", cursor: "pointer",
              fontSize: 13, fontWeight: 600, color: mode === k ? theme.ink : theme.muted,
              borderBottom: `2px solid ${mode === k ? theme.coral : "transparent"}`,
              marginBottom: -1, fontFamily: "inherit",
              whiteSpace: "nowrap", flexShrink: 0,
            }}>
              {label}
              {threads[k].length > 0 && (
                <span style={{ marginLeft: 6, fontSize: 10, background: theme.line, padding: "2px 6px", borderRadius: 999 }}>
                  {threads[k].filter(m => m.role === "user").length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Consent banner */}
        {!consent && (
          <div style={{
            margin: "20px 32px 0", padding: "12px 14px", borderRadius: 12,
            background: `${theme.sage}14`, border: `1px solid ${theme.sage}40`,
            display: "flex", alignItems: "center", gap: 12, fontSize: 12,
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, marginBottom: 2 }}>{t.consent_title}</div>
              <div style={{ color: theme.muted, lineHeight: 1.45 }}>{t.consent_body}</div>
            </div>
            <button onClick={() => setConsent(true)} style={{
              background: theme.sage, color: "#fff", border: "none", padding: "8px 14px",
              borderRadius: 8, fontWeight: 600, cursor: "pointer", fontSize: 12, fontFamily: "inherit",
              whiteSpace: "nowrap", flexShrink: 0,
            }}>{t.consent_cta}</button>
          </div>
        )}

        {/* Messages */}
        <div ref={scrollRef} style={{
          flex: 1, overflow: "auto", padding: "24px 32px",
          display: "flex", flexDirection: "column", gap: 14,
        }}>
          {messages.length === 0 && (
            <div style={{ textAlign: "center", padding: "60px 20px", color: theme.muted }}>
              <div style={{ fontSize: 13, marginBottom: 16 }}>Try one of these:</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                {t.suggest.map((s, i) => (
                  <button key={i} onClick={() => send(s)} style={{
                    padding: "10px 16px", borderRadius: 999, border: `1px solid ${theme.line}`,
                    background: theme.panel, color: theme.ink, cursor: "pointer", fontSize: 13,
                    fontFamily: "inherit",
                  }}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map(m => <Bubble key={m.id} msg={m} theme={theme} />)}
          {busy && (
            <div style={{ display: "flex", gap: 4, alignItems: "center", color: theme.muted, fontSize: 12, padding: "4px 14px" }}>
              <span className="dot" style={{ background: theme.coral }}></span>
              <span className="dot" style={{ background: theme.coral, animationDelay: "0.15s" }}></span>
              <span className="dot" style={{ background: theme.coral, animationDelay: "0.3s" }}></span>
            </div>
          )}
        </div>

        {/* Input */}
        <div style={{ padding: "16px 32px 28px", borderTop: `1px solid ${theme.line}` }}>
          {listening && (
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, color: theme.coral, fontSize: 12, fontWeight: 600 }}>
              <Waveform active={true} theme={theme} />
              {t.listening}
            </div>
          )}
          <div style={{
            display: "flex", alignItems: "center", gap: 10,
            background: theme.panel, border: `1px solid ${theme.line}`, borderRadius: 16,
            padding: "8px 8px 8px 16px",
          }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") send(); }}
              placeholder={t.placeholder}
              style={{
                flex: 1, border: "none", outline: "none", background: "transparent",
                fontSize: 14, color: theme.ink, fontFamily: "inherit", padding: "8px 0",
              }}
            />
            {tweaks.voice && (
              <button onClick={toggleVoice} title="Voice" style={{
                width: 36, height: 36, borderRadius: 10, border: "none", cursor: "pointer",
                background: listening ? theme.coral : "transparent", color: listening ? "#fff" : theme.muted,
                display: "grid", placeItems: "center", fontSize: 16,
              }}>🎤</button>
            )}
            <button onClick={() => send()} disabled={!input.trim() || busy} style={{
              width: 36, height: 36, borderRadius: 10, border: "none", cursor: input.trim() ? "pointer" : "default",
              background: input.trim() ? theme.coral : theme.line, color: "#fff",
              display: "grid", placeItems: "center", fontSize: 16, fontWeight: 700,
              transition: "all .15s",
            }}>↑</button>
          </div>
          <div style={{ marginTop: 8, fontSize: 10, color: theme.muted, fontFamily: "ui-monospace, monospace", letterSpacing: 0.5 }}>
            {mode === "triage" && "WHO/ICMR rule trees · sub-70% confidence defaults to YELLOW"}
            {mode === "booking" && "HIS · atomic conflict-check · WhatsApp/SMS confirm"}
            {mode === "meds" && "Cron · WhatsApp → SMS failover · adherence dashboard"}
          </div>
        </div>
      </div>

      {replayPanel}
    </div>
  );
}

window.App = App;
ReactDOM.createRoot(document.getElementById("root")).render(<App />);
