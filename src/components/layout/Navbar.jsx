import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  UserCircle,
  Settings,
  LogOut,
  HelpCircle,
  PanelLeftClose,
  PanelLeft,
  X,
  LayoutDashboard,
  User2,
  Map,
  FileText,
  Briefcase,
  Mic2,
  Bot,
  CalendarDays,
  TrendingUp,
  Sliders,
  CheckCheck,
} from 'lucide-react'
import Avatar from '../ui/Avatar'
import Badge from '../ui/Badge'
import { useAuth } from '../../context/AuthContext'
import { plannerAPI, progressAPI, roadmapAPI } from '../../services/api'
import { clsx } from 'clsx'

// ─── Page title map ──────────────────────────────────────────
const pageTitles = {
  '/dashboard':      'Overview',
  '/career-twin':    'Career Twin',
  '/simulator':      'What-If Simulator',
  '/career-roadmap': 'Roadmap',
  '/resume-analyzer':'Resume Analyzer',
  '/job-match':      'Job Match',
  '/mock-interview': 'Mock Interview',
  '/mentor':         'AI Mentor',
  '/planner':        'Daily Planner',
  '/progress':       'Progress',
  '/profile':        'Profile',
  '/settings':       'Settings',
  '/help':           'Help',
}

// ─── Searchable navigation index ─────────────────────────────
const SEARCH_ITEMS = [
  { label: 'Overview', path: '/dashboard', icon: LayoutDashboard, keywords: 'dashboard home overview readiness summary stats' },
  { label: 'Career Twin', path: '/career-twin', icon: User2, keywords: 'career twin assessment readiness score radar strengths weaknesses gaps ai' },
  { label: 'What-If Simulator', path: '/simulator', icon: Sliders, keywords: 'simulator what if simulate actions score projection impact' },
  { label: 'Career Roadmap', path: '/career-roadmap', icon: Map, keywords: 'roadmap plan phases tasks milestones projects resources notes study plan' },
  { label: 'Resume Analyzer', path: '/resume-analyzer', icon: FileText, keywords: 'resume cv ats pdf upload keywords analysis score' },
  { label: 'Job Match', path: '/job-match', icon: Briefcase, keywords: 'job jd description match company skills gap application amazon google' },
  { label: 'Mock Interview', path: '/mock-interview', icon: Mic2, keywords: 'interview mock voice questions answer practice behavioral technical' },
  { label: 'AI Mentor', path: '/mentor', icon: Bot, keywords: 'mentor chat advice coach ai guidance' },
  { label: 'Daily Planner', path: '/planner', icon: CalendarDays, keywords: 'planner daily tasks schedule study hours xp streak time budget todo' },
  { label: 'Progress', path: '/progress', icon: TrendingUp, keywords: 'progress badges achievements streak xp level activity rewards' },
  { label: 'Profile', path: '/profile', icon: UserCircle, keywords: 'profile account skills bio college links github linkedin portfolio' },
  { label: 'Settings', path: '/settings', icon: Settings, keywords: 'settings password notifications privacy export delete accent appearance theme' },
  { label: 'Help & FAQ', path: '/help', icon: HelpCircle, keywords: 'help faq guide support questions documentation contact' },
]

const READ_KEY = 'acc_read_notifications'
const NOTIF_SEED_KEY = 'acc_notifications_seed'

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (_) {
    return fallback
  }
}

function loadReadIds() {
  const ids = readJSON(READ_KEY, [])
  return Array.isArray(ids) ? ids : []
}

// ─── Search ─────────────────────────────────────────────────
function SearchBar() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const wrapRef = useRef(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return SEARCH_ITEMS
    return SEARCH_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.path.includes(q)
    )
  }, [query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  useEffect(() => {
    const down = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  useEffect(() => {
    const close = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const choose = useCallback(
    (item) => {
      if (!item) return
      setQuery('')
      setOpen(false)
      inputRef.current?.blur()
      navigate(item.path)
    },
    [navigate]
  )

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActiveIndex((i) => (results.length ? Math.min(i + 1, results.length - 1) : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      if (open && results[activeIndex]) {
        e.preventDefault()
        choose(results[activeIndex])
      }
    } else if (e.key === 'Escape') {
      setOpen(false)
      inputRef.current?.blur()
    }
  }

  const showPanel = open && results.length > 0

  return (
    <div
      ref={wrapRef}
      className={clsx(
        'relative transition-[width] duration-200',
        'w-full max-w-[590px]',
        'hidden sm:block'
      )}
    >
      <Search
        size={13}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={showPanel}
        aria-controls="global-search-results"
        aria-autocomplete="list"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Search pages, tools, skills... (e.g. DSA, Resume, Amazon SDE)"
        className="w-full h-10 pl-10 pr-14 bg-[#0c1a2d]/90 border border-blue-200/[0.08] rounded-2xl text-xs text-gray-300 placeholder-slate-400 focus:outline-none focus:border-blue-500/50 focus:ring-2 focus:ring-blue-500/10 transition-base"
        aria-label="Search pages and tools"
      />
      {!open && !query && (
        <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 px-1.5 py-0.5 text-2xs text-gray-600 bg-white/[0.05] border border-white/[0.07] rounded pointer-events-none">
          Ctrl&nbsp; K
        </kbd>
      )}
      {query && (
        <button
          type="button"
          onClick={() => { setQuery(''); inputRef.current?.focus() }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-400 transition-base"
          aria-label="Clear search"
        >
          <X size={12} />
        </button>
      )}

      <AnimatePresence>
        {showPanel && (
          <motion.div
            id="global-search-results"
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.12 }}
            className="absolute left-0 right-0 top-full mt-2 bg-bg-secondary border border-white/[0.08] rounded-xl shadow-card-lg z-50 overflow-hidden"
          >
            <p className="px-3.5 pt-2.5 pb-1.5 text-2xs uppercase tracking-wider text-gray-600 font-semibold">
              {query.trim() ? `Results for “${query.trim()}”` : 'Quick navigation'}
            </p>
            <div className="max-h-80 overflow-y-auto py-1">
              {results.map((item, index) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.path}
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(item)}
                    className={clsx(
                      'w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors',
                      index === activeIndex ? 'bg-blue-500/[0.12] text-gray-100' : 'text-gray-400 hover:bg-white/[0.04]'
                    )}
                  >
                    <span className="h-7 w-7 rounded-lg bg-white/[0.05] border border-white/[0.07] flex items-center justify-center shrink-0">
                      <Icon size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold">{item.label}</span>
                      <span className="block text-2xs text-gray-600 truncate">{item.keywords}</span>
                    </span>
                    <span className="text-2xs text-gray-600 font-mono shrink-0">{item.path}</span>
                  </button>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {open && query.trim() && results.length === 0 && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-bg-secondary border border-white/[0.08] rounded-xl shadow-card-lg z-50 px-4 py-5 text-center">
          <p className="text-xs text-gray-400">No pages match “{query.trim()}”.</p>
          <p className="text-2xs text-gray-600 mt-1">Try “resume”, “planner”, “roadmap” or “interview”.</p>
        </div>
      )}
    </div>
  )
}

// ─── Notification dropdown ────────────────────────────────────
function NotificationBtn() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, demoMode, getOnboardingData } = useAuth()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [readIds, setReadIds] = useState(() => loadReadIds())
  const [loading, setLoading] = useState(true)
  const ref = useRef(null)

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const loadNotifications = useCallback(async () => {
    const items = []
    const onboarding = getOnboardingData() || {}
    const hasOnboarding =
      Boolean(user?.onboardingCompleted) ||
      localStorage.getItem('acc_onboarding_done') === 'true' ||
      Object.keys(onboarding).length > 0

    if (!hasOnboarding) {
      items.push({
        id: 'onboarding-incomplete',
        type: 'warning',
        title: 'Complete your career profile',
        body: 'Add your target role, skills and projects to personalize every AI tool.',
        time: 'Action needed',
        path: '/onboarding',
      })
    }

    if (demoMode) {
      let prog = readJSON('acc_demo_progress', {})
      if (!prog || typeof prog !== 'object') prog = {}
      const doneMap = readJSON('acc_planner_local_done_v1', {})
      const totalDone = Object.values(doneMap && typeof doneMap === 'object' ? doneMap : {}).reduce(
        (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
        0
      )
      const streak = prog.streak?.current || 0
      if (totalDone === 0) {
        items.push({
          id: 'planner-start-demo',
          type: 'info',
          title: 'Plan your study session',
          body: 'Open the Daily Planner and pick a time budget to generate today’s tasks.',
          time: 'Today',
          path: '/planner',
        })
      } else {
        items.push({
          id: 'planner-progress-demo',
          type: 'success',
          title: 'Planner progress saved',
          body: `${totalDone} task${totalDone === 1 ? '' : 's'} completed across your study plans.`,
          time: 'Today',
          path: '/planner',
        })
      }
      items.push({
        id: 'streak-demo',
        type: 'warning',
        title: streak > 0 ? `${streak}-day streak active` : 'Start your learning streak',
        body: streak > 0
          ? 'Complete a planner task or roadmap milestone today to keep it alive.'
          : 'Check off a task in the Daily Planner to build momentum.',
        time: 'Today',
        path: '/progress',
      })
      items.push({
        id: 'roadmap-demo',
        type: 'info',
        title: 'Your career roadmap is ready',
        body: 'Review your phases, resources and projects to plan the next steps.',
        time: 'Suggested',
        path: '/career-roadmap',
      })
      setNotifications(items)
      setLoading(false)
      return
    }

    const [planR, progR, roadmapR] = await Promise.allSettled([
      plannerAPI.getToday(),
      progressAPI.get(),
      roadmapAPI.get(),
    ])

    if (planR.status === 'fulfilled') {
      const tasks = planR.value?.plan?.tasks || []
      const pending = tasks.filter((t) => !t.completed).length
      if (tasks.length > 0) {
        items.push(
          pending > 0
            ? {
                id: `planner-pending-${tasks.length - pending}-${tasks.length}`,
                type: 'info',
                title: 'Today’s plan is ready',
                body: `${pending} of ${tasks.length} task${tasks.length === 1 ? '' : 's'} remaining in your planner.`,
                time: 'Today',
                path: '/planner',
              }
            : {
                id: `planner-complete-${tasks.length}`,
                type: 'success',
                title: 'Today’s plan is complete',
                body: `You finished all ${tasks.length} planned task${tasks.length === 1 ? '' : 's'}. Great work!`,
                time: 'Today',
                path: '/planner',
              }
        )
      }
    }

    if (progR.status === 'fulfilled') {
      const progress = progR.value?.progress
      const catalog = progR.value?.badgeCatalog || []
      if (progress) {
        const streak = progress.streak?.current || 0
        const longest = progress.streak?.longest || 0
        items.push({
          id: `streak-${streak}-${longest}`,
          type: 'warning',
          title: streak > 0 ? `${streak}-day streak active` : 'Start your learning streak',
          body: streak > 0
            ? `Personal best: ${longest} day${longest === 1 ? '' : 's'}. Complete an activity today to extend it.`
            : 'Complete a planner task or roadmap milestone to start a streak.',
          time: 'Today',
          path: '/progress',
        })
        const nextBadge = catalog.find((b) => !b.unlocked)
        if (nextBadge) {
          items.push({
            id: `badge-${nextBadge.id}-${nextBadge.progress}`,
            type: 'info',
            title: `Next badge: ${nextBadge.name}`,
            body: `${nextBadge.description} (${nextBadge.progress}% complete)`,
            time: 'Achievement',
            path: '/progress',
          })
        } else if (catalog.length > 0) {
          items.push({
            id: 'badges-complete',
            type: 'success',
            title: 'All badges unlocked',
            body: 'You have earned every badge in the catalog. Keep up the momentum!',
            time: 'Achievement',
            path: '/progress',
          })
        }
      }
    }

    if (roadmapR.status === 'fulfilled' && roadmapR.value?.roadmap) {
      const roadmap = roadmapR.value.roadmap
      const weeks = Array.isArray(roadmap.weeks) ? roadmap.weeks : []
      const allTasks = weeks.flatMap((w) => w.tasks || [])
      const done = allTasks.filter((t) => t.status === 'completed').length
      if (allTasks.length > 0) {
        const complete = done === allTasks.length
        items.push({
          id: `roadmap-${done}-${allTasks.length}`,
          type: complete ? 'success' : 'info',
          title: complete ? 'Roadmap complete!' : 'Your roadmap is in progress',
          body: complete
            ? `You completed all ${allTasks.length} tasks in “${roadmap.title || 'your roadmap'}”.`
            : `${done} of ${allTasks.length} tasks complete — ${allTasks.length - done} remaining.`,
          time: 'Roadmap',
          path: '/career-roadmap',
        })
      }
    }

    if (items.length === 0) {
      items.push({
        id: 'fallback-planner',
        type: 'info',
        title: 'Welcome to AI Career Copilot',
        body: 'Explore your planner, roadmap and AI tools from the sidebar.',
        time: 'Tip',
        path: '/dashboard',
      })
    }

    // When new notification ids appear, treat them as unread unless the user
    // previously marked them read.
    const seed = readJSON(NOTIF_SEED_KEY, null)
    if (!seed) {
      const baseline = items.map((n) => n.id)
      localStorage.setItem(NOTIF_SEED_KEY, JSON.stringify(baseline))
    }

    setNotifications(items)
    setLoading(false)
  }, [demoMode, getOnboardingData, user?.onboardingCompleted])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications, location.pathname])

  useEffect(() => {
    if (open) loadNotifications()
  }, [open, loadNotifications])

  const markAllRead = () => {
    const ids = [...new Set([...readIds, ...notifications.map((n) => n.id)])]
    setReadIds(ids)
    localStorage.setItem(READ_KEY, JSON.stringify(ids))
  }

  const openNotification = (n) => {
    const ids = [...new Set([...readIds, n.id])]
    setReadIds(ids)
    localStorage.setItem(READ_KEY, JSON.stringify(ids))
    setOpen(false)
    navigate(n.path)
  }

  const unread = notifications.filter((n) => !readIds.includes(n.id)).length
  const typeColors = { success: 'bg-teal-500', info: 'bg-blue-500', warning: 'bg-amber-500' }

  return (
    <div className="relative" ref={ref}>
      <button
        id="notifications-btn"
        onClick={() => setOpen(o => !o)}
        className="relative h-8 w-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-200 hover:bg-white/[0.06] transition-base"
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell size={16} />
        {unread > 0 && (
          <span
            className="absolute top-1 right-1 h-2 w-2 bg-blue-500 rounded-full ring-2 ring-bg-secondary"
            aria-hidden="true"
          />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-full mt-2 w-80 bg-bg-secondary border border-white/[0.08] rounded-xl shadow-card-lg z-50 overflow-hidden"
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.12 }}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
              <span className="text-sm font-semibold text-gray-100">Notifications</span>
              {unread > 0 ? (
                <Badge variant="blue" size="sm">{unread} new</Badge>
              ) : (
                <span className="text-2xs text-gray-600">All caught up</span>
              )}
            </div>
            <div className="divide-y divide-white/[0.05] max-h-96 overflow-y-auto">
              {loading && notifications.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-gray-500">Loading updates…</div>
              ) : notifications.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-gray-500">No notifications right now.</div>
              ) : (
                notifications.map((n) => {
                  const isUnread = !readIds.includes(n.id)
                  return (
                    <button
                      type="button"
                      key={n.id}
                      onClick={() => openNotification(n)}
                      className={clsx(
                        'w-full text-left flex gap-3 px-4 py-3 transition-base hover:bg-white/[0.04] cursor-pointer',
                        isUnread && 'bg-blue-500/[0.05]'
                      )}
                    >
                      <div className={clsx('mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full', typeColors[n.type] || 'bg-gray-500')} aria-hidden="true" />
                      <div className="flex-1 min-w-0">
                        <p className={clsx('text-xs', isUnread ? 'font-semibold text-gray-100' : 'font-medium text-gray-400')}>
                          {n.title}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{n.body}</p>
                        <p className="text-2xs text-gray-600 mt-1 font-mono">{n.time}</p>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
            <div className="px-4 py-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={markAllRead}
                disabled={unread === 0}
                className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-base font-medium disabled:text-gray-600 disabled:cursor-not-allowed"
              >
                <CheckCheck size={12} /> Mark all read
              </button>
              <button
                type="button"
                onClick={() => { setOpen(false); navigate('/progress') }}
                className="text-xs text-gray-400 hover:text-gray-200 transition-base font-medium"
              >
                View progress →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Profile dropdown ─────────────────────────────────────────
function ProfileBtn() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const { user, logout, getOnboardingData } = useAuth()

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const onboarding = getOnboardingData() || {}
  const name = user?.name || 'Account'
  const email = user?.email || ''
  const year = onboarding.currentYear || onboarding.year || user?.onboardingData?.currentYear || ''
  const branch = onboarding.branch || user?.onboardingData?.branch || user?.branch || ''
  const subtitle = [year, branch].filter(Boolean).join(' · ') || onboarding.targetRole || user?.targetRole || 'Complete your profile'

  const menuItems = [
    { label: 'View Profile', icon: UserCircle, path: '/profile' },
    { label: 'Settings',     icon: Settings,   path: '/settings' },
    { label: 'Help',         icon: HelpCircle, path: '/help' },
  ]

  const handleLogout = async () => {
    setOpen(false)
    await logout()
    navigate('/login')
  }

  return (
    <div className="relative" ref={ref}>
      <button
        id="profile-btn"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 h-8 px-1.5 rounded-lg hover:bg-white/[0.05] transition-base group"
        aria-expanded={open}
        aria-label="Profile menu"
      >
        <Avatar name={name} size="sm" status="online" />
        <div className="hidden md:block text-left max-w-[140px]">
          <p className="text-xs font-semibold text-gray-300 leading-none truncate">{name.split(' ')[0]}</p>
          <p className="text-2xs text-gray-600 leading-none mt-0.5 truncate">{subtitle}</p>
        </div>
        <ChevronDown
          size={12}
          className={clsx('text-gray-600 transition-transform duration-150', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="absolute right-0 top-full mt-2 w-52 bg-bg-secondary border border-white/[0.08] rounded-xl shadow-card-lg z-50 overflow-hidden py-1"
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4 }}
            transition={{ duration: 0.12 }}
          >
            <div className="px-3 py-2.5 border-b border-white/[0.07]">
              <p className="text-xs font-semibold text-gray-200 truncate">{name}</p>
              {email && <p className="text-2xs text-gray-500 mt-0.5 truncate">{email}</p>}
            </div>
            {menuItems.map(item => (
              <button
                key={item.path}
                onClick={() => { navigate(item.path); setOpen(false) }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-gray-400 hover:text-gray-100 hover:bg-white/[0.04] transition-base"
              >
                <item.icon size={13} aria-hidden="true" />
                {item.label}
              </button>
            ))}
            <div className="border-t border-white/[0.07] mt-1 pt-1">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/[0.07] transition-base"
              >
                <LogOut size={13} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ─── Navbar ──────────────────────────────────────────────────
export default function Navbar({ onMenuClick, sidebarCollapsed, onCollapseToggle }) {
  const location = useLocation()
  const pageTitle = pageTitles[location.pathname] || 'Dashboard'

  return (
    <header
      className="dashboard-navbar fixed top-0 right-0 left-0 h-[68px] bg-bg-secondary/95 backdrop-blur-sm border-b border-white/[0.07] z-30 flex items-center px-4 sm:px-6 gap-4 shadow-navbar"
      role="banner"
      style={{ left: 'var(--sidebar-offset)' }}
    >
      {/* Left — menu / collapse toggles */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <button
          onClick={onMenuClick}
          className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-gray-200 hover:bg-white/[0.06] transition-base"
          aria-label="Open navigation"
        >
          <Menu size={16} />
        </button>

        <button
          onClick={onCollapseToggle}
          className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-gray-600 hover:text-gray-300 hover:bg-white/[0.06] transition-base"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <PanelLeft size={15} /> : <PanelLeftClose size={15} />}
        </button>

        {/* Page breadcrumb */}
        <span className="hidden sm:block text-sm font-semibold text-gray-400 ml-1">
          {pageTitle}
        </span>
      </div>

      {/* Center — search */}
      <div className="flex-1 flex justify-center">
        <SearchBar />
      </div>

      {/* Right — actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        <NotificationBtn />
        <div className="w-px h-4 bg-white/[0.08] mx-1 hidden sm:block" aria-hidden="true" />
        <ProfileBtn />
      </div>
    </header>
  )
}
