import { useState } from 'react'

const FILE_ICONS = {
  pdf: '📄', docx: '📝', doc: '📝',
  xlsx: '📊', xls: '📊', csv: '📊',
  jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', webp: '🖼️',
  txt: '📝',
}

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-violet-500', 'bg-emerald-500',
  'bg-orange-500', 'bg-pink-500', 'bg-teal-500',
]

const toLocalTime = (dt) => {
  if (!dt) return ''
  const s = dt.endsWith('Z') || dt.includes('+') ? dt : dt + 'Z'
  return new Date(s).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function Avatar({ name }) {
  const initials = (name || '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  const color = AVATAR_COLORS[(initials.charCodeAt(0) || 0) % AVATAR_COLORS.length]
  return (
    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${color}`}>
      {initials}
    </div>
  )
}

function AttachmentChip({ filename }) {
  const ext = filename.split('.').pop().toLowerCase()
  return (
    <span className="inline-flex items-center gap-1.5 text-xs bg-slate-50 border border-slate-200 text-slate-600 px-2.5 py-1 rounded-lg font-medium">
      {FILE_ICONS[ext] || '📎'} {filename}
    </span>
  )
}

function BulletList({ bullets }) {
  if (!bullets?.length) return null
  return (
    <ul className="space-y-1">
      {bullets.map((b, i) => (
        <li key={i} className="flex items-start gap-2 text-xs text-slate-600 leading-relaxed">
          <span className="text-slate-400 shrink-0 mt-0.5">•</span>
          <span>{b}</span>
        </li>
      ))}
    </ul>
  )
}

function SectionLabel({ icon, label }) {
  return (
    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1.5">
      <span>{icon}</span>{label}
    </p>
  )
}

export default function EmailCard({ email }) {
  const [open, setOpen] = useState(false)
  const time = toLocalTime(email.received_at)
  const senderName = email.sender_name || email.sender_email || 'Unknown'

  let bodyBullets = null
  let attachmentBullets = null
  let plainSummary = email.individual_summary

  if (email.individual_summary) {
    try {
      const parsed = JSON.parse(email.individual_summary)
      if (parsed.body_bullets) {
        bodyBullets = parsed.body_bullets
        attachmentBullets = parsed.attachment_bullets?.length ? parsed.attachment_bullets : null
        plainSummary = null
      }
    } catch (_) {}
  }

  const hasStructured = bodyBullets !== null
  const hasContent = hasStructured || plainSummary || email.attachments?.length > 0

  return (
    <div className={`bg-white rounded-xl border transition-all duration-150 overflow-hidden ${open ? 'border-blue-300 shadow-md' : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'}`}>
      <div className="flex">
        {/* Left accent bar */}
        <div className={`w-1 shrink-0 rounded-l-xl transition-colors duration-150 ${open ? 'bg-blue-500' : 'bg-slate-200'}`} />

        <div className="flex-1 min-w-0">
          {/* Clickable header row */}
          <button
            onClick={() => hasContent && setOpen(v => !v)}
            className="w-full text-left px-4 py-3.5 flex items-center gap-3 focus:outline-none"
          >
            <Avatar name={senderName} />

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-0.5">
                <p className="text-sm font-semibold text-slate-900 truncate">{email.subject || '(No Subject)'}</p>
                <span className="text-xs text-slate-400 shrink-0 tabular-nums">{time}</span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                {senderName}
                {email.sender_name && email.sender_email && (
                  <span className="text-slate-400"> · {email.sender_email}</span>
                )}
              </p>
            </div>

            {/* Chevron */}
            {hasContent && (
              <svg
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            )}
          </button>

          {/* Expandable content */}
          {open && (
            <div className="px-4 pb-4 space-y-3 border-t border-slate-100 pt-3">
              {hasStructured ? (
                <>
                  {bodyBullets?.length > 0 && (
                    <div className="bg-slate-50 rounded-lg p-3">
                      <SectionLabel icon="✉️" label="Email" />
                      <BulletList bullets={bodyBullets} />
                    </div>
                  )}
                  {attachmentBullets?.length > 0 && (
                    <div className="bg-blue-50 rounded-lg p-3">
                      <SectionLabel icon="📎" label="Attachments" />
                      <BulletList bullets={attachmentBullets} />
                    </div>
                  )}
                </>
              ) : (
                plainSummary && (
                  <p className="text-sm text-slate-600 leading-relaxed">{plainSummary}</p>
                )
              )}

              {email.attachments?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {email.attachments.map(a => <AttachmentChip key={a.id} filename={a.filename} />)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
