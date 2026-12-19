import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  Check,
  Flame,
  Award,
  Trophy,
  Zap,
  Code2,
  Database,
  Server,
  BookOpen,
  ArrowRight,
  RotateCcw,
  Layers,
  Bot,
  Cpu,
  AlertCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ProgressBar from '../components/ui/ProgressBar'
import { plannerAPI, progressAPI } from '../services/api'

// ── Storage keys (used only for demo / offline mode + local persistence) ──
const LOCAL_DONE_KEY = 'acc_planner_local_done_v1'
const LOCAL_PROGRESS_KEY = 'acc_demo_progress'

const TIME_OPTIONS = ['1 hour', '2 hours', '3 hours', '4+ hours']
const HOURS_MAP = { '1 hour': 1, '2 hours': 2, '3 hours': 3, '4+ hours': 4 }

const CATEGORY_ICON = {
  DSA: Code2,
  Backend: Server,
  'CS Fundamentals': Database,
  DBMS: Database,
  Frontend: Layers,
  'System Design': Layers,
  Interview: BookOpen,
  Project: Cpu,
  Revision: BookOpen,
}

const MODULE_COLORS = {
  DSA: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  Backend: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
  DBMS: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  'CS Fundamentals': 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Frontend: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  'System Design': 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
  Interview: 'bg-pink-500/20 text-pink-300 border-pink-500/30',
  Project: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  Revision: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
}

// ── Offline / demo templates ────────────────────────────────────
const MODULE_TASKS = {
  '1 hour': [
    { id: 'p1-dsa', module: 'DSA', title: 'Solve 1 LeetCode Medium (Binary Tree Inversion)', duration: '25 mins', xp: 15, desc: 'Focus on recursive post-order traversal and space complexity O(H).' },
    { id: 'p1-backend', module: 'Backend', title: 'Review Express Router Modular Architecture', duration: '20 mins', xp: 10, desc: 'Inspect separation of controllers and routes in Node.js.' },
    { id: 'p1-revision', module: 'Revision', title: 'Flashcards: Process vs Thread Differences', duration: '15 mins', xp: 10, desc: 'Quick recap of memory space isolation and context-switch latency.' },
  ],
  '2 hours': [
    { id: 'p2-dsa', module: 'DSA', title: 'Solve 2 LeetCode Mediums (Tree DFS + Sliding Window)', duration: '45 mins', xp: 20, desc: 'Practice boundary conditions and window pointer invariants under timed conditions.' },
    { id: 'p2-backend', module: 'Backend', title: 'Build JWT Authentication Middleware in Express', duration: '40 mins', xp: 15, desc: 'Implement bearer token verification, header decoding, and 401 error handling.' },
    { id: 'p2-dbms', module: 'DBMS', title: 'Study B+ Tree Indexing & Range Queries', duration: '20 mins', xp: 10, desc: 'Understand why relational databases favor B+ Trees over Hash indexes for range scans.' },
    { id: 'p2-revision', module: 'Revision', title: 'Core OS Concurrency Flashcards & Deadlock Conditions', duration: '15 mins', xp: 5, desc: 'Review Coffman deadlock conditions: Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait.' },
  ],
  '3 hours': [
    { id: 'p3-dsa', module: 'DSA', title: 'Solve 2 Mediums + 1 Hard (Dynamic Programming & Trees)', duration: '60 mins', xp: 25, desc: 'Construct 2D state-space memoization tables and trace overlapping subproblems.' },
    { id: 'p3-backend', module: 'Backend', title: 'Implement MongoDB Mongoose Schema & JWT Rotation', duration: '60 mins', xp: 20, desc: 'Connect Atlas cluster, configure compound indexes, and implement refresh token rotation.' },
    { id: 'p3-dbms', module: 'DBMS', title: 'Query Plan Profiling (EXPLAIN ANALYZE) & Index Tuning', duration: '35 mins', xp: 15, desc: 'Analyze sequential scans vs index scans on 100,000 synthetic rows.' },
    { id: 'p3-revision', module: 'Revision', title: 'Behavioral STAR Story Preparation for SDE', duration: '25 mins', xp: 10, desc: 'Draft Situation, Task, Action, and Result for a challenging engineering bug.' },
  ],
  '4+ hours': [
    { id: 'p4-dsa', module: 'DSA', title: 'Intensive Algorithmic Sprint: Graphs, Tries & DP', duration: '75 mins', xp: 30, desc: 'Implement Dijkstra shortest-path and Prefix Tree search algorithms.' },
    { id: 'p4-backend', module: 'Backend', title: 'Architect Distributed Task Queue Service (Express + Redis)', duration: '80 mins', xp: 25, desc: 'Deploy asynchronous background workers with rate limiting and exponential backoff retry.' },
    { id: 'p4-dbms', module: 'DBMS', title: 'ACID Properties, Isolation Levels & Distributed Transactions', duration: '45 mins', xp: 15, desc: 'Compare Read Committed, Repeatable Read, and Serializable anomalies (Dirty Read, Phantom Read).' },
    { id: 'p4-revision', module: 'Revision', title: 'Full SDE Mock Interview Practice & System Design Recap', duration: '40 mins', xp: 15, desc: 'Complete an end-to-end technical interview session and analyze feedback.' },
  ],
}

const LOCAL_BADGE_DEFS = [
  { id: 'welcome', name: 'Welcome Aboard', description: 'Joined AI Career Copilot', icon: '🚀', test: () => true },
  { id: 'first-plan', name: 'Master Planner', description: 'Completed your first daily study task', icon: '📋', test: (s) => s.doneToday >= 1 },
  { id: 'planner-5', name: 'Momentum Builder', description: 'Completed 5 daily planner tasks', icon: '✅', test: (s) => s.doneToday >= 5 },
  { id: 'streak-3', name: 'Consistency King', description: 'Maintained a 3-day learning streak', icon: '🔥', test: (s) => s.streak >= 3 },
  { id: 'xp-100', name: 'XP Starter', description: 'Earned 100 career XP', icon: '⚡', test: (s) => s.xp >= 100 },
]

const ACHIEVEMENT_DEFS = [
  { id: 'planner-tasks', title: 'Complete 10 daily planner tasks', description: 'Stay consistent with your daily study plan', target: 10 },
  { id: 'xp-1000', title: 'Earn 1,000 career XP', description: 'Level up through consistent learning activity', target: 1000 },
]

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (_) {
    return fallback
  }
}

function writeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch (_) {}
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function localizeTasks(time, doneMap) {
  const doneIds = doneMap[time] || []
  const list = MODULE_TASKS[time] || MODULE_TASKS['2 hours']
  return list.map((t, i) => ({
    ...t,
    index: i,
    icon: CATEGORY_ICON[t.module] || BookOpen,
    done: doneIds.includes(t.id),
  }))
}

function buildLocalBadges(progress, doneMap) {
  const doneToday = (doneMap['1 hour']?.length || 0) + (doneMap['2 hours']?.length || 0)
    + (doneMap['3 hours']?.length || 0) + (doneMap['4+ hours']?.length || 0)
  const ctx = {
    doneToday,
    streak: progress?.streak?.current || 0,
    xp: progress?.totalXP || 0,
  }
  return LOCAL_BADGE_DEFS.map((b) => ({
    id: b.id,
    name: b.name,
    description: b.description,
    icon: b.icon,
    unlocked: b.test(ctx),
  }))
}

function buildLocalAchievements(progress, doneMap) {
  const doneToday = (doneMap['1 hour']?.length || 0) + (doneMap['2 hours']?.length || 0)
    + (doneMap['3 hours']?.length || 0) + (doneMap['4+ hours']?.length || 0)
  return ACHIEVEMENT_DEFS.map((def) => {
    const raw = def.id === 'planner-tasks' ? doneToday : progress?.totalXP || 0
    const progressValue = Math.min(raw, def.target)
    return {
      ...def,
      progress: progressValue,
      completed: progressValue >= def.target,
    }
  })
}

function weekActivityFromStreak(streak = 0) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const activeDays = Math.min(Math.max(streak, 0), 7)
  const now = new Date()
  const days = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    days.push({
      day: dayNames[d.getDay()],
      active: i < activeDays,
    })
  }
  return days
}

function mapBackendTasks(tasks = []) {
  return tasks.map((t, i) => ({
    id: t._id || `backend-${i}`,
    index: i,
    module: t.category || 'DSA',
    icon: CATEGORY_ICON[t.category] || BookOpen,
    title: t.title,
    duration: t.duration || '',
    xp: t.xpReward ?? 10,
    desc: t.description || `${t.category || 'Study'} task — check it off when done to earn ${t.xpReward ?? 10} XP.`,
    done: Boolean(t.completed),
  }))
}

function hoursToTime(hours) {
  const h = Number(hours) || 2
  if (h <= 1) return '1 hour'
  if (h === 2) return '2 hours'
  if (h === 3) return '3 hours'
  return '4+ hours'
}

function normalizeProgress(progress) {
  if (!progress) return { totalXP: 0, level: 1, streak: { current: 0, longest: 0 } }
  const totalXP = Math.max(0, Number(progress.totalXP) || 0)
  return {
    ...progress,
    totalXP,
    level: Number(progress.level) || Math.floor(totalXP / 100) + 1,
    streak: progress.streak || { current: 0, longest: 0 },
  }
}

export default function PlannerPage() {
  const { demoMode } = useAuth()

  const [selectedTime, setSelectedTime] = useState('2 hours')
  const [tasks, setTasks] = useState([])
  const [progressState, setProgressState] = useState(normalizeProgress(null))
  const [badges, setBadges] = useState([])
  const [achievements, setAchievements] = useState([])
  const [weeklyActivity, setWeeklyActivity] = useState([])
  const [dataMode, setDataMode] = useState(demoMode ? 'local' : 'backend')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null) // null | 'generate' | 'bulk' | task index
  const [error, setError] = useState('')

  const refreshGamification = useCallback(async () => {
    const res = await progressAPI.get()
    const prog = normalizeProgress(res?.progress)
    setProgressState(prog)
    setBadges(res?.badgeCatalog || [])
    setAchievements(res?.progress?.achievements || [])
    setWeeklyActivity(res?.weeklyActivity || weekActivityFromStreak(prog.streak?.current || 0))
    return prog
  }, [])

  const loadLocalState = useCallback((time = '2 hours') => {
    const doneMap = readLocal(LOCAL_DONE_KEY, {})
    setDataMode('local')
    setSelectedTime(time)
    setTasks(localizeTasks(time, doneMap))
    const prog = normalizeProgress(readLocal(LOCAL_PROGRESS_KEY, { totalXP: 0, level: 1, streak: { current: 0, longest: 0 } }))
    setProgressState(prog)
    setBadges(buildLocalBadges(prog, doneMap))
    setAchievements(buildLocalAchievements(prog, doneMap))
    setWeeklyActivity(weekActivityFromStreak(prog.streak?.current || 0))
  }, [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      if (demoMode) {
        loadLocalState(selectedTime)
        setLoading(false)
        return
      }
      try {
        const [planRes] = await Promise.all([
          plannerAPI.getToday(),
        ])
        if (cancelled) return
        const plan = planRes?.plan
        setDataMode('backend')
        if (plan) {
          setSelectedTime(hoursToTime(plan.availableHours))
          setTasks(mapBackendTasks(plan.tasks || []))
        }
        await refreshGamification()
      } catch (_) {
        if (cancelled) return
        // Backend unreachable — fall back to local templates so the planner still works
        loadLocalState(selectedTime)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoMode])

  const updateLocalProgress = (deltaXP, activating) => {
    const doneMap = readLocal(LOCAL_DONE_KEY, {})
    let prog = normalizeProgress(readLocal(LOCAL_PROGRESS_KEY, { totalXP: 0, level: 1, streak: { current: 0, longest: 0 } }))
    const today = todayKey()
    const last = prog.streak.lastActiveDate || null
    let nextStreak = { ...prog.streak }
    if (activating && last !== today) {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yKey = yesterday.toISOString().slice(0, 10)
      nextStreak.current = last === yKey ? (nextStreak.current || 0) + 1 : 1
      nextStreak.longest = Math.max(nextStreak.longest || 0, nextStreak.current)
      nextStreak.lastActiveDate = today
    }
    const totalXP = Math.max(0, prog.totalXP + deltaXP)
    prog = {
      ...prog,
      totalXP,
      level: Math.floor(totalXP / 100) + 1,
      streak: nextStreak,
    }
    writeLocal(LOCAL_PROGRESS_KEY, prog)
    if (deltaXP !== 0) {
      const dailyXP = readLocal('acc_demo_activity_xp', {})
      const nextDaily = dailyXP && typeof dailyXP === 'object' && !Array.isArray(dailyXP) ? { ...dailyXP } : {}
      nextDaily[today] = Math.max(0, (Number(nextDaily[today]) || 0) + deltaXP)
      writeLocal('acc_demo_activity_xp', nextDaily)
    }
    setProgressState(prog)
    setBadges(buildLocalBadges(prog, doneMap))
    setAchievements(buildLocalAchievements(prog, doneMap))
    setWeeklyActivity(weekActivityFromStreak(prog.streak?.current || 0))
  }

  const setLocalTaskDone = (task, done) => {
    const doneMap = readLocal(LOCAL_DONE_KEY, {})
    const current = new Set(doneMap[selectedTime] || [])
    if (done) current.add(task.id)
    else current.delete(task.id)
    doneMap[selectedTime] = [...current]
    writeLocal(LOCAL_DONE_KEY, doneMap)
    setTasks(localizeTasks(selectedTime, doneMap))
    updateLocalProgress(done ? task.xp : -task.xp, done)
  }

  const toggleTask = async (task) => {
    if (busy || loading) return
    setError('')
    if (dataMode === 'backend') {
      setBusy(task.index)
      try {
        const res = await plannerAPI.toggleTask(task.index)
        if (res?.plan?.tasks) {
          setTasks((prev) =>
            prev.map((t, i) => (i === task.index ? { ...t, done: Boolean(res.plan.tasks[i]?.completed) } : t))
          )
        }
        if (res?.progress) setProgressState(normalizeProgress(res.progress))
        await refreshGamification()
      } catch (err) {
        setError(err?.message || 'Could not update the task. Please try again.')
      } finally {
        setBusy(null)
      }
    } else {
      setLocalTaskDone(task, !task.done)
    }
  }

  const handleResetTasks = async () => {
    if (busy || loading) return
    const completed = tasks.filter((t) => t.done)
    if (completed.length === 0) return
    setError('')
    if (dataMode === 'backend') {
      setBusy('bulk')
      try {
        for (const t of completed) {
          // Indices are stable during a single day's plan; toggle each completed task off.
          await plannerAPI.toggleTask(t.index)
        }
        const planRes = await plannerAPI.getToday()
        setTasks(mapBackendTasks(planRes?.plan?.tasks || []))
        await refreshGamification()
      } catch (err) {
        setError(err?.message || 'Could not reset tasks. Please try again.')
      } finally {
        setBusy(null)
      }
    } else {
      const doneMap = readLocal(LOCAL_DONE_KEY, {})
      doneMap[selectedTime] = []
      writeLocal(LOCAL_DONE_KEY, doneMap)
      const delta = -completed.reduce((sum, t) => sum + t.xp, 0)
      setTasks(localizeTasks(selectedTime, doneMap))
      updateLocalProgress(delta, false)
    }
  }

  const handleCompleteAllToday = async () => {
    if (busy || loading) return
    const pending = tasks.filter((t) => !t.done)
    if (pending.length === 0) return
    setError('')
    if (dataMode === 'backend') {
      setBusy('bulk')
      try {
        for (const t of pending) {
          await plannerAPI.toggleTask(t.index)
        }
        const planRes = await plannerAPI.getToday()
        setTasks(mapBackendTasks(planRes?.plan?.tasks || []))
        await refreshGamification()
      } catch (err) {
        setError(err?.message || 'Could not complete all tasks. Please try again.')
      } finally {
        setBusy(null)
      }
    } else {
      const doneMap = readLocal(LOCAL_DONE_KEY, {})
      const doneSet = new Set(doneMap[selectedTime] || [])
      pending.forEach((t) => doneSet.add(t.id))
      doneMap[selectedTime] = [...doneSet]
      writeLocal(LOCAL_DONE_KEY, doneMap)
      const delta = pending.reduce((sum, t) => sum + t.xp, 0)
      setTasks(localizeTasks(selectedTime, doneMap))
      updateLocalProgress(delta, true)
    }
  }

  const handleSelectTime = async (time) => {
    if (busy || loading || time === selectedTime) return
    setError('')
    if (dataMode === 'backend') {
      setBusy('generate')
      try {
        const res = await plannerAPI.generate(HOURS_MAP[time] || 2)
        const plan = res?.plan
        setSelectedTime(hoursToTime(plan?.availableHours) || time)
        setTasks(mapBackendTasks(plan?.tasks || []))
        await refreshGamification()
      } catch (err) {
        setError(err?.message || 'Could not generate a plan for that time budget.')
      } finally {
        setBusy(null)
      }
    } else {
      setSelectedTime(time)
      setTasks(localizeTasks(time, readLocal(LOCAL_DONE_KEY, {})))
    }
  }

  const currentTasks = tasks
  const todayCompletedCount = currentTasks.filter((t) => t.done).length
  const todayTotalCount = currentTasks.length
  const todayProgressPercent = todayTotalCount
    ? Math.round((todayCompletedCount / todayTotalCount) * 100)
    : 0

  const totalXP = progressState.totalXP
  // Backend computes level as floor(totalXP / 100) + 1
  const currentLevel = Math.floor(totalXP / 100) + 1
  const levelProgress = totalXP % 100

  const earnedBadges = useMemo(
    () => (badges || []).filter((b) => b.unlocked),
    [badges]
  )
  const streakDays = progressState.streak?.current || 0
  const longestStreak = progressState.streak?.longest || 0

  const activityDays = useMemo(() => {
    if (Array.isArray(weeklyActivity) && weeklyActivity.length > 0) {
      return weeklyActivity.map((d) => ({ day: d.day?.[0] || '·', active: Boolean(d.active) }))
    }
    return weekActivityFromStreak(streakDays).map((d) => ({ day: d.day?.[0] || '·', active: d.active }))
  }, [weeklyActivity, streakDays])

  const nextLockedBadge = useMemo(
    () => (badges || []).find((b) => !b.unlocked) || null,
    [badges]
  )

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* ════════════════════ PAGE HEADER ════════════════════ */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-800/80"
      >
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 text-xs font-semibold mb-2">
            <CalendarDays size={13} />
            <span>AI Daily Curriculum &amp; Gamified Ledger</span>
            {dataMode === 'local' && <span className="text-amber-300">· Local mode</span>}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            Daily Planner
          </h1>
          <p className="text-gray-400 text-sm sm:text-base mt-1">
            Dynamic schedule tailored to your available hours across DSA, DBMS, Backend, and Revision.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/mentor">
            <Button variant="secondary" size="sm" icon={Bot} className="border-purple-500/30 text-purple-300 hover:text-white">
              Ask AI Mentor
            </Button>
          </Link>
          <Link to="/career-roadmap">
            <Button variant="primary" size="sm" iconRight={ArrowRight} className="shadow-glow-cyan">
              Roadmap
            </Button>
          </Link>
        </div>
      </motion.div>

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* ════════════ GAMIFICATION BANNER: XP, Streak, Level ════════════ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <Card className="p-6 bg-gradient-to-r from-card via-card to-cyan-950/20 border-card-border shadow-xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-center">
            {/* 1. XP LEDGER */}
            <div className="space-y-1.5 border-b sm:border-b-0 sm:border-r border-gray-800 pb-4 sm:pb-0 pr-4">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                <Zap size={13} /> Total Experience Points
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-white font-mono">{totalXP.toLocaleString()}</span>
                <span className="text-xs font-bold text-cyan-300">XP</span>
              </div>
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-3xs text-gray-400">
                  <span>Level {currentLevel}</span>
                  <span>{levelProgress}% to Lvl {currentLevel + 1}</span>
                </div>
                <ProgressBar value={levelProgress} variant="cyan" size="xs" animate />
              </div>
            </div>

            {/* 2. ACTIVE STREAK */}
            <div className="space-y-1.5 border-b sm:border-b-0 lg:border-r border-gray-800 pb-4 sm:pb-0 pr-4">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Flame size={13} /> Consistency Streak
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">{streakDays}</span>
                <span className="text-xs font-bold text-amber-300">
                  {streakDays === 1 ? 'Day Active' : 'Days Active'} 🔥
                </span>
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                {activityDays.map((d, i) => (
                  <span
                    key={i}
                    className={`w-5 h-5 rounded-md flex items-center justify-center font-bold text-3xs ${
                      d.active
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-gray-800 text-gray-500'
                    }`}
                  >
                    {d.day}
                  </span>
                ))}
              </div>
              <p className="text-3xs text-gray-500">Longest streak: {longestStreak} {longestStreak === 1 ? 'day' : 'days'}</p>
            </div>

            {/* 3. TODAY'S PROGRESS HERO SCORE */}
            <div className="space-y-1.5 border-b sm:border-b-0 sm:border-r border-gray-800 pb-4 sm:pb-0 pr-4">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={13} /> Today&apos;s Progress
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-emerald-400 font-mono">
                  {todayProgressPercent}%
                </span>
                <span className="text-xs text-gray-400 font-medium">
                  ({todayCompletedCount}/{todayTotalCount} Tasks)
                </span>
              </div>
              <ProgressBar
                value={todayProgressPercent}
                variant={todayProgressPercent >= 80 ? 'green' : 'gradient'}
                size="xs"
                animate
              />
            </div>

            {/* 4. UNLOCKED BADGES COUNT */}
            <div className="space-y-1.5 pl-2">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                <Trophy size={13} /> Earned Badges
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">{earnedBadges.length}</span>
                <span className="text-xs font-bold text-gray-400">/ {badges.length || LOCAL_BADGE_DEFS.length} Unlocked</span>
              </div>
              <p className="text-2xs text-gray-400">
                {nextLockedBadge
                  ? `Next: “${nextLockedBadge.name}”`
                  : 'All badges unlocked! 🎉'}
              </p>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* ════════════ TIME BUDGET SELECTOR ════════════ */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.08 }}
      >
        <Card className="p-6 sm:p-7 bg-card/95 border-card-border shadow-2xl relative overflow-hidden space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-800">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Clock size={16} className="text-cyan-400" />
                <span className="text-2xs uppercase tracking-wider text-cyan-400 font-extrabold">
                  Time-Budget Optimization
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                How much time do you have today?
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Select your available commitment — the AI automatically generates calibrated tasks across DSA, DBMS, Backend, and Revision
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompleteAllToday}
                disabled={Boolean(busy) || loading || todayCompletedCount === todayTotalCount}
                className="px-3 py-1 rounded-lg bg-bg-secondary hover:bg-gray-800 border border-gray-700/60 text-2xs font-semibold text-gray-300 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Mark All Done
              </button>
              <button
                type="button"
                onClick={handleResetTasks}
                disabled={Boolean(busy) || loading || todayCompletedCount === 0}
                className="flex items-center gap-1 px-3 py-1 rounded-lg bg-bg-secondary hover:bg-gray-800 border border-gray-700/60 text-2xs font-semibold text-gray-400 hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw size={11} /> Reset
              </button>
            </div>
          </div>

          {/* Time Preset Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {TIME_OPTIONS.map((t) => {
              const isSelected = selectedTime === t
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleSelectTime(t)}
                  disabled={Boolean(busy) || loading}
                  className={`p-4 rounded-xl border text-center transition-all cursor-pointer disabled:cursor-wait disabled:opacity-70 ${
                    isSelected
                      ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-glow-cyan'
                      : 'bg-bg-secondary/70 border-gray-800 text-gray-400 hover:border-gray-700'
                  }`}
                >
                  <span
                    className={`text-lg font-black block ${
                      isSelected ? 'text-cyan-300' : 'text-gray-200'
                    }`}
                  >
                    {t}
                  </span>
                  <span className="text-2xs text-gray-500">
                    {t === '1 hour'
                      ? 'Quick Focused Sprint'
                      : t === '2 hours'
                      ? 'Recommended Daily Routine'
                      : t === '3 hours'
                      ? 'Deep Mastery Session'
                      : 'Comprehensive Placement Immersion'}
                  </span>
                </button>
              )
            })}
          </div>
          {busy === 'generate' && (
            <p className="text-xs text-cyan-300">Generating a fresh plan for your new time budget…</p>
          )}

          {/* GENERATED MODULE TASKS */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
              <span className="font-bold text-gray-300">
                Generated Modules ({currentTasks.length} Key Tasks)
              </span>
              <span>Click items to check off completed milestones</span>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-20 rounded-xl shimmer border border-gray-800" />
                ))}
              </div>
            ) : currentTasks.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-gray-700 rounded-xl">
                <p className="text-sm text-gray-400">No tasks generated yet.</p>
                <p className="text-xs text-gray-500 mt-1">Pick a time budget above to generate today&apos;s plan.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {currentTasks.map((task) => {
                  const isDone = Boolean(task.done)
                  const Icon = task.icon || BookOpen
                  const isBusy = busy === task.index || busy === 'bulk'

                  return (
                    <motion.div
                      key={task.id || task.index}
                      layout
                      onClick={() => toggleTask(task)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggleTask(task)
                        }
                      }}
                      aria-pressed={isDone}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-4 select-none ${
                        isDone
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-bg-secondary/70 border-gray-800 hover:border-gray-700'
                      } ${isBusy ? 'opacity-60 pointer-events-none' : ''}`}
                    >
                      {/* Left: Checkbox + Module + Info */}
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border mt-0.5 transition-all shrink-0 ${
                            isDone
                              ? 'bg-emerald-500 border-emerald-400 text-bg-primary shadow-glow-cyan'
                              : 'border-gray-600 bg-bg-secondary hover:border-cyan-400'
                          }`}
                        >
                          {isDone && <Check size={13} className="stroke-[3]" />}
                        </div>

                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-2xs font-extrabold uppercase px-2 py-0.5 rounded border ${
                                MODULE_COLORS[task.module] || 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {task.module}
                            </span>

                            <h4
                              className={`text-sm font-bold transition-all ${
                                isDone ? 'text-gray-300 line-through opacity-80' : 'text-white'
                              }`}
                            >
                              {task.title}
                            </h4>

                            {isDone && (
                              <span className="text-2xs font-extrabold px-2 py-0.2 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                +Done
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-gray-400 leading-relaxed">
                            {task.desc}
                          </p>
                        </div>
                      </div>

                      {/* Right: Duration + XP */}
                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                        <span className="text-2xs text-gray-400 font-mono flex items-center gap-1">
                          <Clock size={11} className="text-cyan-400" />
                          {task.duration}
                        </span>

                        <span className="text-2xs font-black px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/25">
                          +{task.xp} XP
                        </span>
                      </div>
                    </motion.div>
                  )
                })}
              </div>
            )}
          </div>
        </Card>
      </motion.div>

      {/* ════════════ GAMIFICATION: Badges & Achievements Section ════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* BADGES SHOWCASE */}
        <div className="lg:col-span-6">
          <Card className="h-full p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <Trophy size={17} className="text-amber-400" />
                <h3 className="text-lg font-bold text-white tracking-tight">
                  Skill Badges
                </h3>
              </div>
              <Badge variant="cyan">{earnedBadges.length} Unlocked</Badge>
            </div>

            {badges.length === 0 ? (
              <p className="text-xs text-gray-500 py-4">Loading badges…</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {badges.slice(0, 8).map((b) => (
                  <div
                    key={b.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between space-y-2 ${
                      b.unlocked
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                        : 'border-gray-800 bg-bg-secondary text-gray-500 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg leading-none" aria-hidden="true">{b.icon || '🏅'}</span>
                      {b.unlocked ? (
                        <span className="text-3xs font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          Unlocked
                        </span>
                      ) : (
                        <span className="text-3xs font-bold text-gray-500">Locked</span>
                      )}
                    </div>

                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5 mb-0.5">
                        {b.name}
                      </h4>
                      <p className="text-3xs text-gray-400 leading-relaxed">
                        {b.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ACHIEVEMENTS PROGRESS */}
        <div className="lg:col-span-6">
          <Card className="h-full p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <Award size={17} className="text-purple-400" />
                <h3 className="text-lg font-bold text-white tracking-tight">
                  Milestone Achievements
                </h3>
              </div>
              <span className="text-2xs text-gray-500 font-semibold">Career Growth Milestones</span>
            </div>

            {achievements.length === 0 ? (
              <p className="text-xs text-gray-500 py-4">Loading achievements…</p>
            ) : (
              <div className="space-y-3.5">
                {achievements.map((ach) => {
                  const target = Number(ach.target) || 1
                  const value = Number(ach.progress) || 0
                  const percent = Math.min(100, Math.round((value / target) * 100))
                  return (
                    <div
                      key={ach.id || ach.title}
                      className="p-3.5 rounded-xl bg-bg-secondary/70 border border-gray-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {ach.title}
                        </span>
                        <span className="text-2xs font-mono font-bold text-cyan-300">
                          {Math.min(value, target)} / {target}
                        </span>
                      </div>

                      <ProgressBar
                        value={percent}
                        variant={ach.completed ? 'green' : 'gradient'}
                        size="xs"
                        animate
                      />

                      <div className="flex items-center justify-between text-3xs text-gray-400">
                        <span>{ach.description}</span>
                        <span className={ach.completed ? 'text-emerald-400' : ''}>
                          {ach.completed ? 'Completed' : `${percent}% Complete`}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
