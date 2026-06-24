import { useCallback, useEffect, useRef, useState } from 'react'
import { getDigest, getEmails, getSenders, getStatus, getTopics, runPipeline } from '../services/api'
import DigestPanel from './DigestPanel'
import EmailCard from './EmailCard'
import SkeletonLoader from './SkeletonLoader'
import TopicsPanel from './TopicsPanel'

// Format a Date object as YYYY-MM-DD for the API
const toApiDate = (d) => d.toISOString().split('T')[0]

// Format a Date for display
const toDisplayDate = (d) => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

const QUICK_FILTERS = [
  { label: 'Today',     getDays: () => 0 },
  { label: 'Yesterday', getDays: () => 1 },
]

function offsetDate(daysAgo) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  return d
}

export default function Dashboard({ user, onLogout }) {
  const [digest, setDigest]       = useState(null)
  const [emails, setEmails]       = useState([])
  const [topics, setTopics]       = useState([])
  const [hasRun, setHasRun]       = useState(false)
  const [pipelineStatus, setPipelineStatus] = useState('idle')
  const [statusMsg, setStatusMsg] = useState('')
  const [loading, setLoading]     = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [selectedDate, setSelectedDate] = useState(null)   // null = today
  const [customDate, setCustomDate]     = useState('')     // YYYY-MM-DD string for input
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [senders, setSenders]           = useState([])
  const [selectedSenders, setSelectedSenders] = useState(new Set())
  const [showSenderMenu, setShowSenderMenu]   = useState(false)
  const [sendersLoading, setSendersLoading]   = useState(false)
  const pollRef      = useRef(null)
  const userMenuRef  = useRef(null)
  const senderMenuRef = useRef(null)

  // Close menus when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setShowUserMenu(false)
      if (senderMenuRef.current && !senderMenuRef.current.contains(e.target)) setShowSenderMenu(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Fetch sender list whenever date changes
  useEffect(() => {
    setSenders([])
    setSelectedSenders(new Set())
    setSendersLoading(true)
    getSenders(user.id, selectedDate)
      .then(res => setSenders(res.data || []))
      .catch(() => {})
      .finally(() => setSendersLoading(false))
  }, [user.id, selectedDate])

  const fetchResults = useCallback(async (dateStr) => {
    const [digestRes, emailsRes, topicsRes] = await Promise.all([
      getDigest(user.id, dateStr),
      getEmails(user.id, dateStr),
      getTopics(user.id, dateStr),
    ])
    setDigest(digestRes.data.digest || null)
    setEmails(emailsRes.data || [])
    setTopics(topicsRes.data.topics || [])
    if (digestRes.data.digest || (emailsRes.data || []).length > 0) setHasRun(true)
    else setHasRun(false)
    setLastUpdated(new Date())
  }, [user.id])

  useEffect(() => {
    fetchResults(selectedDate).finally(() => setLoading(false))
  }, [fetchResults, selectedDate])

  useEffect(() => {
    if (pipelineStatus !== 'running') { clearInterval(pollRef.current); return }
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await getStatus(user.id)
        setPipelineStatus(data.status)
        setStatusMsg(data.message || '')
        if (data.status === 'done') {
          clearInterval(pollRef.current)
          await fetchResults(selectedDate)
        }
        if (data.status === 'error') clearInterval(pollRef.current)
      } catch {
        clearInterval(pollRef.current)
        setPipelineStatus('error')
        setStatusMsg('Lost connection to server.')
      }
    }, 3000)
    return () => clearInterval(pollRef.current)
  }, [pipelineStatus, user.id, fetchResults, selectedDate])

  const handleCreateSummary = async () => {
    try {
      setPipelineStatus('running')
      setStatusMsg('Starting…')
      const senderList = selectedSenders.size > 0 ? [...selectedSenders] : null
      await runPipeline(user.id, selectedDate, senderList)
    } catch (err) {
      setPipelineStatus('error')
      setStatusMsg(err.response?.data?.detail || 'Failed to start pipeline.')
    }
  }

  const toggleSender = (email) => {
    setSelectedSenders(prev => {
      const next = new Set(prev)
      next.has(email) ? next.delete(email) : next.add(email)
      return next
    })
  }

  const handleQuickFilter = (daysAgo) => {
    if (daysAgo === 0) {
      setSelectedDate(null)
      setCustomDate('')
    } else {
      const d = offsetDate(daysAgo)
      setSelectedDate(toApiDate(d))
      setCustomDate('')
    }
    setHasRun(false)
    setPipelineStatus('idle')
    setSelectedSenders(new Set())
  }

  const handleCustomDate = (e) => {
    const val = e.target.value
    setCustomDate(val)
    setSelectedDate(val || null)
    setHasRun(false)
    setPipelineStatus('idle')
    setSelectedSenders(new Set())
  }

  // Determine which quick filter is active
  const activeQuick = QUICK_FILTERS.findIndex(f => {
    const d = offsetDate(f.getDays())
    return (f.getDays() === 0 && !selectedDate) || toApiDate(d) === selectedDate
  })

  const todayDisplay = toDisplayDate(new Date())
  const displayDate = selectedDate
    ? `${toDisplayDate(new Date(selectedDate + 'T12:00:00'))} – ${todayDisplay}`
    : todayDisplay

  const isRunning = pipelineStatus === 'running'
  const initials = (user.name || user.email || '?')[0].toUpperCase()

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* ── Header ── */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">

          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-white text-sm font-semibold">Email Summarizer</span>
          </div>

          {/* Right */}
          <div className="flex items-center gap-3">
            {isRunning && (
              <div className="flex items-center gap-2 text-xs text-blue-400 bg-blue-950 border border-blue-800 px-3 py-1.5 rounded-full font-medium">
                <Spinner /> {statusMsg || 'Processing…'}
              </div>
            )}
            {pipelineStatus === 'error' && (
              <div className="flex items-center gap-2 text-xs text-red-400 bg-red-950 border border-red-800 px-3 py-1.5 rounded-full font-medium">
                <span className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                {statusMsg || 'Error'}
              </div>
            )}

            <button
              onClick={handleCreateSummary}
              disabled={isRunning}
              className="bg-blue-500 hover:bg-blue-400 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors"
            >
              {isRunning ? 'Running…' : 'Create Summary'}
            </button>

            {/* User avatar with hover dropdown */}
            <div className="relative pl-3 border-l border-slate-700" ref={userMenuRef}>
              <button
                onClick={() => setShowUserMenu(v => !v)}
                className="flex items-center gap-2 focus:outline-none"
              >
                <div className="w-7 h-7 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold">
                  {initials}
                </div>
                <span className="text-slate-200 text-xs font-medium">{user.name || 'Account'}</span>
                <svg className={`w-3 h-3 text-slate-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 top-10 w-56 bg-slate-800 border border-slate-700 rounded-xl shadow-xl overflow-hidden z-30">
                  <div className="px-4 py-3 border-b border-slate-700">
                    <p className="text-xs font-semibold text-slate-200">{user.name || 'User'}</p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={() => { setShowUserMenu(false); onLogout() }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-red-400 hover:bg-slate-700 transition-colors text-left"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── Date filter bar ── */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-2.5 flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider shrink-0">Viewing</span>

          {/* Quick filters */}
          <div className="flex items-center gap-1.5">
            {QUICK_FILTERS.map((f, i) => (
              <button
                key={f.label}
                onClick={() => handleQuickFilter(f.getDays())}
                className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${
                  activeQuick === i
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span className="text-slate-300 text-xs">or</span>

          {/* Custom date picker */}
          <div className="relative">
            <input
              type="date"
              value={customDate}
              max={toApiDate(new Date())}
              onChange={handleCustomDate}
              className="text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 border-0 rounded-lg px-3 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            />
          </div>

          {/* Sender filter */}
          <div className="relative ml-2" ref={senderMenuRef}>
            <button
              onClick={() => setShowSenderMenu(v => !v)}
              className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-colors ${
                selectedSenders.size > 0
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-100 text-slate-600 border-transparent hover:bg-slate-200'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
              {selectedSenders.size > 0 ? `${selectedSenders.size} sender${selectedSenders.size > 1 ? 's' : ''}` : 'All senders'}
              <svg className={`w-3 h-3 transition-transform ${showSenderMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showSenderMenu && (
              <div className="absolute top-10 left-0 z-30 w-72 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
                <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Filter by sender</span>
                  {selectedSenders.size > 0 && (
                    <button onClick={() => setSelectedSenders(new Set())} className="text-xs text-blue-500 hover:text-blue-700 font-medium">
                      Clear all
                    </button>
                  )}
                </div>
                <div className="max-h-60 overflow-y-auto">
                  {sendersLoading ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">Loading senders…</div>
                  ) : senders.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">No emails found for this period</div>
                  ) : (
                    senders.map(s => (
                      <label key={s.email} className="flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedSenders.has(s.email.toLowerCase())}
                          onChange={() => toggleSender(s.email.toLowerCase())}
                          className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
                        />
                        <div className="min-w-0">
                          {s.name && <p className="text-xs font-medium text-slate-700 truncate">{s.name}</p>}
                          <p className="text-xs text-slate-400 truncate">{s.email}</p>
                        </div>
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Active date label */}
          <div className="ml-auto flex items-center gap-1.5 text-xs text-slate-500">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="font-medium text-slate-700">{displayDate}</span>
            {lastUpdated && <span className="text-slate-400">· Updated {lastUpdated.toLocaleTimeString()}</span>}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-7">
        {loading ? (
          <SkeletonLoader />
        ) : (
          <div className="flex gap-6 items-start">

            {/* Left column */}
            <div className="flex-1 min-w-0 space-y-6">
              <Label>Email Digest</Label>
              <DigestPanel digest={digest} />

              <div className="flex items-center justify-between">
                <Label>
                  Individual Summaries
                  {emails.length > 0 && <CountBadge>{emails.length}</CountBadge>}
                </Label>
              </div>

              {emails.length === 0 ? (
                <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white py-14 flex flex-col items-center gap-3 text-center">
                  {pipelineStatus === 'done' ? (
                    <>
                      <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 13.5h3.86a2.25 2.25 0 012.012 1.244l.256.512a2.25 2.25 0 002.013 1.244h3.218a2.25 2.25 0 002.013-1.244l.256-.512a2.25 2.25 0 012.013-1.244h3.859m-19.5.338V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18v-4.162c0-.224-.034-.447-.1-.661L19.24 5.338a2.25 2.25 0 00-2.15-1.588H6.911a2.25 2.25 0 00-2.15 1.588L2.35 13.177a2.25 2.25 0 00-.1.661z" />
                      </svg>
                      <p className="text-sm font-semibold text-slate-600">No mails — inbox is empty</p>
                      <p className="text-xs text-slate-400">No emails were found for <span className="font-medium text-slate-500">{displayDate}</span>.</p>
                    </>
                  ) : (
                    <>
                      <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                      </svg>
                      <p className="text-sm font-semibold text-slate-600">No summaries yet</p>
                      <p className="text-xs text-slate-400">Click <span className="font-medium text-slate-500">Create Summary</span> to fetch and summarise your emails.</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {emails.map(email => <EmailCard key={email.id} email={email} />)}
                </div>
              )}
            </div>

            {/* Right column — Insights */}
            <div className="w-80 shrink-0 sticky top-28">
              <div className="flex items-center justify-between mb-4">
                <Label>
                  Insights
                  {topics.length > 0 && <CountBadge>{topics.length}</CountBadge>}
                </Label>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-slate-900 px-4 py-2.5 flex items-center gap-2">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 010 3.75H5.625a1.875 1.875 0 010-3.75z" />
                  </svg>
                  <span className="text-slate-300 text-xs font-semibold tracking-wide uppercase">Insights</span>
                </div>
                <div className="p-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
                  <TopicsPanel topics={topics} hasRun={hasRun} />
                </div>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  )
}

function Label({ children }) {
  return (
    <h2 className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-widest">
      {children}
    </h2>
  )
}

function CountBadge({ children }) {
  return (
    <span className="bg-slate-200 text-slate-600 text-xs font-bold px-2 py-0.5 rounded-full normal-case tracking-normal">
      {children}
    </span>
  )
}

function Spinner() {
  return (
    <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
  )
}
