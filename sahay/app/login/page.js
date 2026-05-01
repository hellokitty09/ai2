'use client'
import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const router = useRouter()
  const [tab, setTab] = useState('login')
  const [theme] = useState('warm')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'PATIENT' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const t = {
    warm:  { bg: '#F7F2EC', panel: '#FFFCF7', ink: '#1F1A16', muted: '#7A6F66', line: 'rgba(31,26,22,0.08)', coral: '#E2725B', sage: '#7BA17C', sceneBg: 'linear-gradient(180deg,#F2E7DC 0%,#E9D9C9 100%)' },
  }[theme]

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (tab === 'register') {
        const res = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })
        const data = await res.json()
        if (!res.ok) { setError(data.error || 'Registration failed'); setLoading(false); return }
      }
      const result = await signIn('credentials', { email: form.email, password: form.password, redirect: false })
      if (result?.error) { setError('Invalid email or password'); setLoading(false); return }
      router.push(form.role === 'CLINICIAN' ? '/clinician' : '/patient')
    } catch {
      setError('Something went wrong. Please try again.')
      setLoading(false)
    }
  }

  const inp = (field, placeholder, type='text') => (
    <input
      type={type} placeholder={placeholder} value={form[field]}
      onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))}
      style={{ width:'100%', padding:'12px 16px', borderRadius:12, border:`1px solid ${t.line}`,
        background:t.panel, color:t.ink, fontSize:14, outline:'none', fontFamily:'inherit',
        boxSizing:'border-box', transition:'border-color .15s' }}
      onFocus={e => e.target.style.borderColor = t.coral}
      onBlur={e => e.target.style.borderColor = t.line}
    />
  )

  return (
    <div style={{ width:'100vw', height:'100vh', background:t.bg, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"'Inter Tight', sans-serif" }}>
      {/* Background gradient blobs */}
      <div style={{ position:'fixed', inset:0, overflow:'hidden', pointerEvents:'none', zIndex:0 }}>
        <div style={{ position:'absolute', top:'-20%', right:'-10%', width:600, height:600, borderRadius:'50%', background:`radial-gradient(circle, ${t.coral}18 0%, transparent 70%)` }} />
        <div style={{ position:'absolute', bottom:'-10%', left:'-10%', width:500, height:500, borderRadius:'50%', background:`radial-gradient(circle, ${t.sage}18 0%, transparent 70%)` }} />
      </div>

      <div style={{ position:'relative', zIndex:1, width:'100%', maxWidth:440, margin:'0 24px' }}>
        {/* Logo */}
        <div style={{ textAlign:'center', marginBottom:40 }}>
          <div style={{ display:'inline-flex', alignItems:'center', gap:10 }}>
            <div style={{ width:40, height:40, borderRadius:12, background:t.coral, display:'grid', placeItems:'center', color:'#fff', fontWeight:700, fontSize:20, fontFamily:'Fraunces, serif' }}>स</div>
            <div>
              <div style={{ fontFamily:'Fraunces, Georgia, serif', fontSize:28, letterSpacing:-0.5, fontWeight:600, color:t.ink }}>Sahay</div>
              <div style={{ fontSize:11, color:t.muted, letterSpacing:0.5 }}>AHCS · AI Health Companion</div>
            </div>
          </div>
        </div>

        {/* Card */}
        <div style={{ background:t.panel, borderRadius:24, border:`1px solid ${t.line}`, padding:'32px 36px', boxShadow:'0 24px 60px rgba(0,0,0,0.08)' }}>
          {/* Tabs */}
          <div style={{ display:'flex', gap:4, background:t.bg, borderRadius:12, padding:4, marginBottom:28 }}>
            {[['login','Sign In'],['register','Create Account']].map(([k,l]) => (
              <button key={k} onClick={() => { setTab(k); setError('') }} style={{
                flex:1, padding:'9px 0', borderRadius:9, border:'none', cursor:'pointer', fontSize:13, fontWeight:600, fontFamily:'inherit',
                background: tab===k ? t.panel : 'transparent', color: tab===k ? t.ink : t.muted,
                boxShadow: tab===k ? '0 1px 4px rgba(0,0,0,0.08)' : 'none', transition:'all .15s',
              }}>{l}</button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display:'flex', flexDirection:'column', gap:14 }}>
            {tab === 'register' && inp('name', 'Full name')}
            {inp('email', 'Email address', 'email')}
            {inp('password', 'Password', 'password')}

            {tab === 'register' && (
              <div>
                <div style={{ fontSize:11, color:t.muted, marginBottom:8, letterSpacing:0.5, textTransform:'uppercase', fontWeight:600 }}>I am a</div>
                <div style={{ display:'flex', gap:8 }}>
                  {[['PATIENT','Patient'],['CLINICIAN','Clinician / Doctor']].map(([v,l]) => (
                    <button key={v} type="button" onClick={() => setForm(p => ({ ...p, role:v }))} style={{
                      flex:1, padding:'10px 14px', borderRadius:10, fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit',
                      border:`2px solid ${form.role===v ? t.coral : t.line}`,
                      background: form.role===v ? `${t.coral}12` : t.panel, color: form.role===v ? t.coral : t.muted,
                      transition:'all .15s',
                    }}>{l}</button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div style={{ padding:'10px 14px', borderRadius:10, background:'#FCE8E4', color:'#A8331E', fontSize:13, border:'1px solid #E2725B30' }}>
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} style={{
              padding:'13px', borderRadius:12, border:'none', cursor:loading?'default':'pointer',
              background: t.coral, color:'#fff', fontWeight:700, fontSize:15, fontFamily:'inherit',
              opacity: loading ? 0.7 : 1, transition:'all .15s', marginTop:4,
            }}>
              {loading ? 'Please wait…' : tab === 'login' ? 'Sign In →' : 'Create Account →'}
            </button>
          </form>

          <div style={{ marginTop:20, textAlign:'center', fontSize:12, color:t.muted }}>
            By continuing you agree to share symptom data under{' '}
            <span style={{ color:t.coral, fontWeight:600 }}>ABDM consent</span>
          </div>
        </div>

        {/* Demo hint */}
        <div style={{ marginTop:20, padding:'14px 18px', borderRadius:16, background:`${t.sage}14`, border:`1px solid ${t.sage}30`, fontSize:12, color:t.muted, textAlign:'center' }}>
          <span style={{ color:t.sage, fontWeight:600 }}>Demo mode</span> — no API key needed. Register any email to try the app.
        </div>
      </div>
    </div>
  )
}
