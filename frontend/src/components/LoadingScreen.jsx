import { useEffect, useState } from 'react'

const MESSAGES = [
  'Connecting to your account…',
  'Verifying credentials…',
  'Getting things ready…',
  'Almost there…',
]

export default function LoadingScreen() {
  const [msgIdx, setMsgIdx] = useState(0)
  const [dots, setDots]     = useState('')
  const [progress, setProgress] = useState(12)

  // Cycle status messages
  useEffect(() => {
    const t = setInterval(() => {
      setMsgIdx(i => (i + 1) % MESSAGES.length)
      setProgress(p => Math.min(p + Math.random() * 22 + 8, 92))
    }, 1400)
    return () => clearInterval(t)
  }, [])

  // Animate trailing dots
  useEffect(() => {
    const t = setInterval(() => {
      setDots(d => (d.length >= 3 ? '' : d + '.'))
    }, 400)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center relative overflow-hidden">

      {/* Subtle background grid */}
      <div
        className="absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage: 'radial-gradient(circle, #94a3b8 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Soft glow behind icon */}
      <div className="absolute w-64 h-64 rounded-full bg-blue-600 opacity-10 blur-3xl" />

      {/* Content */}
      <div className="relative flex flex-col items-center gap-6 px-8 text-center">

        {/* Animated icon — option 1 */}
        <div className="relative">
          <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center shadow-2xl animate-bounce"
               style={{ animationDuration: '2s' }}>
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          {/* Ripple ring */}
          <div className="absolute inset-0 rounded-2xl border-2 border-blue-500 opacity-40 animate-ping"
               style={{ animationDuration: '2s' }} />
        </div>

        {/* App name + tagline — option 4 */}
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Email Summarizer</h1>
          <p className="text-sm text-slate-400 mt-1">Your inbox, understood.</p>
        </div>

        {/* Branded status text — option 3 */}
        <div className="flex items-center gap-1 h-5">
          <span className="text-sm text-slate-400">{MESSAGES[msgIdx]}{dots}</span>
        </div>

        {/* Thin animated progress bar — option 1 */}
        <div className="w-56 h-0.5 bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-700 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

      </div>

      {/* Bottom trust line */}
      <p className="absolute bottom-8 text-xs text-slate-600 tracking-wide">
        Powered by Groq AI · Read-only access
      </p>
    </div>
  )
}
