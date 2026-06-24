const toLocalTime = (dt) => {
  if (!dt) return ''
  const s = dt.endsWith('Z') || dt.includes('+') ? dt : dt + 'Z'
  return new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const formatDate = (d) =>
  new Date(d + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

const todayStr = () => new Date().toISOString().split('T')[0]

export default function DigestPanel({ digest }) {
  if (!digest) {
    return (
      <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white py-12 text-center">
        <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center mx-auto mb-3">
          <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </div>
        <p className="text-sm font-medium text-slate-600 mb-1">No digest yet</p>
        <p className="text-xs text-slate-400">Click <strong className="text-slate-600">Create Summary</strong> to generate your digest.</p>
      </div>
    )
  }

  // Parse bullet lines — lines starting with "•" or "-" or "*"
  const raw = digest.digest_text || ''
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean)
  const bullets = lines.filter(l => /^[•\-\*]/.test(l)).map(l => l.replace(/^[•\-\*]\s*/, ''))
  const nonBullets = lines.filter(l => !/^[•\-\*]/.test(l))

  // Date range label
  const digestDate = digest.date  // "YYYY-MM-DD"
  const today = todayStr()
  const isRange = digestDate && digestDate !== today
  const dateLabel = digestDate
    ? isRange
      ? `${formatDate(digestDate)} – ${formatDate(today)}`
      : formatDate(digestDate)
    : formatDate(today)

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm bg-white">
      {/* Header strip */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-500 px-5 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-blue-200" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-white text-xs font-semibold tracking-wide uppercase">Email Digest</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-blue-200 text-xs">Generated {toLocalTime(digest.created_at)}</span>
          <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-0.5 rounded-full">
            {digest.email_count} email{digest.email_count !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="px-5 py-5">
        {/* Date label */}
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">{dateLabel}</p>

        {/* Any non-bullet intro text (fallback) */}
        {nonBullets.length > 0 && (
          <p className="text-sm text-slate-600 leading-relaxed mb-4">{nonBullets.join(' ')}</p>
        )}

        {/* Bullet points */}
        {bullets.length > 0 ? (
          <ul className="space-y-3">
            {bullets.map((b, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />
                <span className="text-sm text-slate-700 leading-relaxed">{b}</span>
              </li>
            ))}
          </ul>
        ) : (
          /* Fallback: raw text if no bullets detected */
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{raw}</p>
        )}
      </div>
    </div>
  )
}
