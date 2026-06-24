import { useEffect, useRef, useState } from 'react'

const ICON_SIZE = 44

const ICON_DEFS = [
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  ),
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
    </svg>
  ),
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
    </svg>
  ),
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  ),
  (cls) => (
    <svg className={cls} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
    </svg>
  ),
]

const COLORS = ['text-blue-400','text-violet-400','text-emerald-400','text-orange-400','text-pink-400','text-cyan-400']

function BouncingIcons({ containerRef }) {
  const [items, setItems] = useState([])
  const stateRef = useRef([])
  const rafRef   = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const W = el.clientWidth
    const H = el.clientHeight
    const initial = ICON_DEFS.map((_, i) => ({
      x:  Math.random() * (W - ICON_SIZE),
      y:  Math.random() * (H - ICON_SIZE),
      dx: (Math.random() * 0.6 + 0.3) * (Math.random() < 0.5 ? 1 : -1),
      dy: (Math.random() * 0.6 + 0.3) * (Math.random() < 0.5 ? 1 : -1),
      iconIdx: i % ICON_DEFS.length,
      colorIdx: i % COLORS.length,
    }))
    stateRef.current = initial
    setItems(initial.map(({ x, y, iconIdx, colorIdx }) => ({ x, y, iconIdx, colorIdx })))
    let last = performance.now()
    const tick = (now) => {
      const dt = now - last; last = now
      const W2 = containerRef.current?.clientWidth || W
      const H2 = containerRef.current?.clientHeight || H
      stateRef.current = stateRef.current.map(item => {
        let { x, y, dx, dy } = item
        x += dx * dt * 0.05; y += dy * dt * 0.05
        if (x <= 0)             { x = 0;              dx =  Math.abs(dx) }
        if (x >= W2 - ICON_SIZE){ x = W2 - ICON_SIZE; dx = -Math.abs(dx) }
        if (y <= 0)             { y = 0;              dy =  Math.abs(dy) }
        if (y >= H2 - ICON_SIZE){ y = H2 - ICON_SIZE; dy = -Math.abs(dy) }
        return { ...item, x, y, dx, dy }
      })
      setItems(stateRef.current.map(({ x, y, iconIdx, colorIdx }) => ({ x, y, iconIdx, colorIdx })))
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafRef.current)
  }, [containerRef])

  return (
    <>
      {items.map((item, i) => (
        <div key={i} className="absolute pointer-events-none"
          style={{ left: item.x, top: item.y, width: ICON_SIZE, height: ICON_SIZE, opacity: 0.12 }}>
          <div className={`w-full h-full ${COLORS[item.colorIdx]}`}>
            {ICON_DEFS[item.iconIdx]('w-full h-full')}
          </div>
        </div>
      ))}
    </>
  )
}

// ── Coming Soon screen ────────────────────────────────────────────────────────
function ComingSoonScreen({ provider, onBack }) {
  return (
    <div className="h-screen bg-slate-900 flex flex-col items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.05]"
        style={{ backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full blur-3xl pointer-events-none"
        style={{ background: provider.glow, opacity: 0.08 }} />

      <div className="relative z-10 flex flex-col items-center text-center px-8">
        {/* Provider icon */}
        <div className="w-20 h-20 rounded-2xl flex items-center justify-center mb-6 shadow-2xl"
          style={{ background: provider.bg }}>
          {provider.icon}
        </div>

        <span className="text-xs font-semibold px-3 py-1 rounded-full border mb-6 uppercase tracking-widest"
          style={{ color: provider.accent, borderColor: provider.accent + '40', background: provider.accent + '10' }}>
          Coming Soon
        </span>

        <h1 className="text-3xl font-bold text-white mb-3">{provider.name} support<br />is on the way.</h1>
        <p className="text-slate-400 text-sm leading-relaxed max-w-xs mb-10">
          We're working on integrating {provider.name}. For now, sign in with your Microsoft Outlook account to get started.
        </p>

        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors border border-slate-700 hover:border-slate-500 px-5 py-2.5 rounded-xl"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
          </svg>
          Back to sign in
        </button>
      </div>

      <p className="absolute bottom-8 text-xs text-slate-700">Email Summarizer · Powered by Groq AI</p>
    </div>
  )
}

// ── Main Login ────────────────────────────────────────────────────────────────
const PROVIDERS = [
  {
    id: 'outlook',
    name: 'Outlook',
    bg: '#0078d4',
    glow: '#0078d4',
    accent: '#60a5fa',
    href: 'http://localhost:8000/auth/login',
    icon: <MicrosoftIcon size={36} />,
    available: true,
  },
  {
    id: 'gmail',
    name: 'Gmail',
    bg: '#EA4335',
    glow: '#EA4335',
    accent: '#f87171',
    href: 'http://localhost:8000/auth/gmail/login',
    icon: <GmailIcon size={36} />,
    available: true,
  },
  {
    id: 'yahoo',
    name: 'Yahoo Mail',
    bg: '#6001D2',
    glow: '#6001D2',
    accent: '#a78bfa',
    icon: <YahooIcon size={36} />,
    available: false,
  },
  {
    id: 'apple',
    name: 'Apple Mail',
    bg: '#1c1c1e',
    glow: '#6b7280',
    accent: '#9ca3af',
    icon: <AppleIcon size={36} />,
    available: false,
  },
]

export default function Login() {
  const leftPanelRef = useRef(null)
  const [comingSoon, setComingSoon] = useState(null)

  if (comingSoon) {
    return <ComingSoonScreen provider={comingSoon} onBack={() => setComingSoon(null)} />
  }

  return (
    <div className="h-screen flex bg-slate-950 overflow-hidden">

      {/* ── Left panel ── */}
      <div ref={leftPanelRef}
        className="hidden lg:flex flex-col w-[55%] p-12 bg-slate-900 border-r border-slate-800 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
        <div className="absolute -top-32 -right-32 w-[500px] h-[500px] bg-blue-600 opacity-10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-blue-800 opacity-10 rounded-full blur-3xl pointer-events-none" />
        <BouncingIcons containerRef={leftPanelRef} />

        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shadow-lg">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-white font-semibold text-sm tracking-tight">Email Summarizer</span>
          </div>

          <div className="flex-1 flex flex-col justify-center">
            <span className="inline-block text-xs font-semibold text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full mb-5 tracking-wide uppercase w-fit">
              Powered by Groq AI
            </span>
            <h1 className="text-4xl font-bold text-white leading-tight tracking-tight mb-4">
              Turn inbox chaos<br /><span className="text-blue-400">into clarity.</span>
            </h1>
            <p className="text-slate-400 text-base leading-relaxed max-w-sm mb-10">
              Every email and attachment — summarised, clustered, and ready to read in seconds.
            </p>
            <div className="space-y-4">
              {[
                { icon: '⚡', title: 'AI-Powered Summaries',  desc: "Each email summarised using Groq's LLM — concise and inference-driven." },
                { icon: '📎', title: 'Attachment Extraction', desc: 'PDFs, Word docs, Excel sheets, and images parsed automatically.' },
                { icon: '🗂️', title: 'Topic Clustering',      desc: 'Related content across emails grouped into themes.' },
                { icon: '🔒', title: 'Read-Only & Secure',    desc: 'Only Mail.Read permission. No emails stored permanently.' },
              ].map((f, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="text-lg shrink-0 mt-0.5">{f.icon}</span>
                  <div>
                    <p className="text-slate-200 text-sm font-semibold">{f.title}</p>
                    <p className="text-slate-500 text-xs mt-0.5 leading-relaxed">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="text-slate-500 text-xs italic leading-relaxed">
              "Cut through inbox noise — get clear, intelligent summaries of everything that matters today."
            </p>
            <p className="text-slate-700 text-xs mt-2">Powered by Groq AI · Microsoft Graph API</p>
          </div>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex items-center justify-center p-10 bg-slate-950 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.035]"
          style={{ backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] h-[480px] bg-blue-700 opacity-[0.06] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-xs">

          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold text-white mb-1.5">Get started</h1>
            <p className="text-slate-400 text-sm leading-relaxed">Choose your email provider to continue.</p>
          </div>

          {/* 2×2 provider grid */}
          <div className="grid grid-cols-2 gap-3">
            {PROVIDERS.map(p => (
              p.available ? (
                <a
                  key={p.id}
                  href={p.href}
                  className="group flex flex-col items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-2xl p-5 transition-all duration-150 shadow-lg hover:shadow-xl cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-transform duration-150 group-hover:scale-110"
                    style={{ background: p.bg }}>
                    {p.icon}
                  </div>
                  <span className="text-xs font-semibold text-slate-200">{p.name}</span>
                </a>
              ) : (
                <button
                  key={p.id}
                  onClick={() => setComingSoon(p)}
                  className="group flex flex-col items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition-all duration-150 relative"
                >
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center opacity-60 transition-transform duration-150 group-hover:scale-110"
                    style={{ background: p.bg }}>
                    {p.icon}
                  </div>
                  <span className="text-xs font-semibold text-slate-500">{p.name}</span>
                  <span className="absolute top-2.5 right-2.5 text-[10px] font-bold text-slate-600 bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded-full">
                    Soon
                  </span>
                </button>
              )
            ))}
          </div>

          <p className="text-xs text-slate-700 text-center mt-6">
            Read-only access · No emails stored · Powered by Groq AI
          </p>
        </div>
      </div>
    </div>
  )
}

function MicrosoftIcon({ size = 16 }) {
  const s = size * 0.45
  return (
    <svg width={size} height={size} viewBox="0 0 21 21" fill="none">
      <rect x="1"  y="1"  width="9" height="9" fill="#f25022" />
      <rect x="11" y="1"  width="9" height="9" fill="#7fba00" />
      <rect x="1"  y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  )
}

function GmailIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M2 5.5A1.5 1.5 0 013.5 4h17A1.5 1.5 0 0122 5.5v13a1.5 1.5 0 01-1.5 1.5h-17A1.5 1.5 0 012 18.5v-13z" fill="white" fillOpacity="0.15"/>
      <path d="M2 6l10 7 10-7" stroke="white" strokeWidth="2" strokeLinecap="round"/>
      <path d="M2 6l10 7 10-7" stroke="#EA4335" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8"/>
      <path d="M2 6v12.5" stroke="white" strokeWidth="1.5" strokeOpacity="0.4"/>
      <path d="M22 6v12.5" stroke="white" strokeWidth="1.5" strokeOpacity="0.4"/>
    </svg>
  )
}

function YahooIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white">
      <path d="M3 4h4.5l4.5 7 4.5-7H21l-7 10.5V22h-4v-7.5L3 4z" />
    </svg>
  )
}

function AppleIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="white">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
    </svg>
  )
}
