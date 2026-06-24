const FILE_ICONS = {
  pdf: '📄', docx: '📝', doc: '📝',
  xlsx: '📊', xls: '📊', csv: '📊',
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', txt: '📝',
}

const TOPIC_COLORS = [
  'border-blue-400 bg-blue-50',
  'border-violet-400 bg-violet-50',
  'border-emerald-400 bg-emerald-50',
  'border-orange-400 bg-orange-50',
  'border-pink-400 bg-pink-50',
]

const LABEL_COLORS = [
  'text-blue-700 bg-blue-100',
  'text-violet-700 bg-violet-100',
  'text-emerald-700 bg-emerald-100',
  'text-orange-700 bg-orange-100',
  'text-pink-700 bg-pink-100',
]

function SourceChip({ source }) {
  const isEmail = source.startsWith('[Email]')
  const label = isEmail ? source.replace('[Email] ', '') : source
  const ext = isEmail ? null : source.split('.').pop().toLowerCase()
  const icon = isEmail ? '✉️' : (FILE_ICONS[ext] || '📎')
  return (
    <span className={`inline-flex items-center gap-1 text-xs border px-2 py-0.5 rounded-md font-medium ${
      isEmail
        ? 'bg-blue-50 border-blue-200 text-blue-700'
        : 'bg-white border-slate-200 text-slate-500'
    }`}>
      {icon} {label}
    </span>
  )
}

export default function TopicsPanel({ topics, hasRun }) {
  if (!hasRun) {
    return (
      <div className="py-10 text-center">
        <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center mx-auto mb-3">
          <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
          </svg>
        </div>
        <p className="text-xs font-medium text-slate-500 mb-1">No analysis yet</p>
        <p className="text-xs text-slate-400">Run a summary to see topics.</p>
      </div>
    )
  }

  if (!topics || topics.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-xs text-slate-400">No content found in today's emails.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {topics.map((t, i) => {
        const cardColor = TOPIC_COLORS[i % TOPIC_COLORS.length]
        const labelColor = LABEL_COLORS[i % LABEL_COLORS.length]
        return (
          <div key={i} className={`rounded-lg border-l-4 p-3 ${cardColor}`}>
            <div className="flex items-start justify-between gap-2 mb-2">
              <h3 className="text-xs font-bold text-slate-800 leading-snug">{t.topic}</h3>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${labelColor}`}>
                {t.sources?.length || 0}
              </span>
            </div>
            {t.bullets?.length > 0 ? (
              <ul className="mb-2.5 space-y-1">
                {t.bullets.map((b, k) => (
                  <li key={k} className="flex items-start gap-1.5 text-xs text-slate-600 leading-relaxed">
                    <span className="text-slate-400 mt-0.5 shrink-0">•</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-600 leading-relaxed mb-2.5">{t.summary}</p>
            )}
            {t.sources?.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {t.sources.map((s, j) => <SourceChip key={j} source={s} />)}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
