import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  TrendingUp,
  Flame,
  Award,
  Zap,
  CheckCircle2,
  Calendar,
  Sparkles,
  ShieldCheck,
  Target,
  Trophy,
  ArrowUpRight,
  AlertCircle,
} from 'lucide-react'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import ProgressBar from '../components/ui/ProgressBar'
import { progressAPI } from '../services/api'
import { useAuth } from '../context/AuthContext'

const BADGE_CATALOG = [
  { id: 'welcome', name: 'Welcome Aboard', description: 'Joined AI Career Copilot', icon: '🚀' },
  { id: 'first-plan', name: 'Master Planner', description: 'Completed your first daily study task', icon: '📋' },
  { id: 'planner-5', name: 'Momentum Builder', description: 'Completed 5 daily planner tasks', icon: '✅' },
  { id: 'roadmap-1', name: 'Roadmap Runner', description: 'Completed a career roadmap task', icon: '🗺️' },
  { id: 'roadmap-10', name: 'Roadmap Champion', description: 'Completed 10 career roadmap tasks', icon: '🏁' },
  { id: 'streak-3', name: 'Consistency King', description: 'Maintained a 3-day learning streak', icon: '🔥' },
  { id: 'resume-reviewed', name: 'Resume Reviewer', description: 'Analyzed a resume in the Resume Analyzer', icon: '📄' },
  { id: 'ats-80', name: 'ATS Champion', description: 'Scored 80+ on a resume analysis', icon: '🏆' },
  { id: 'job-1', name: 'Job Scout', description: 'Analyzed your first job description', icon: '🎯' },
  { id: 'job-5', name: 'Precision Hunter', description: 'Analyzed 5 job descriptions', icon: '🧭' },
  { id: 'interview-1', name: 'Interview Starter', description: 'Completed a mock interview', icon: '🎙️' },
  { id: 'interview-ace', name: 'Interview Ace', description: 'Scored 80%+ overall in a mock interview', icon: '⭐' },
]

const ACHIEVEMENT_DEFS = [
  { id: 'planner-tasks', title: 'Complete 10 daily planner tasks', description: 'Stay consistent with your daily study plan', target: 10 },
  { id: 'roadmap-tasks', title: 'Finish 15 roadmap tasks', description: 'Make steady progress on your personalized roadmap', target: 15 },
  { id: 'resume-ats', title: 'Reach an ATS score of 80+', description: 'Optimize your resume content and keywords', target: 80 },
  { id: 'mock-interviews', title: 'Complete 3 mock interviews', description: 'Practice technical and behavioral interviews', target: 3 },
  { id: 'job-analyses', title: 'Analyze 5 job descriptions', description: 'Compare your profile with real roles', target: 5 },
  { id: 'xp-1000', title: 'Earn 1,000 career XP', description: 'Level up through consistent learning activity', target: 1000 },
]

const DEMO_PROGRESS_KEY = 'acc_demo_progress'
const DEMO_DONE_KEY = 'acc_planner_local_done_v1'
const DEMO_ACTIVITY_KEY = 'acc_demo_activity'
const DEMO_DAILY_XP_KEY = 'acc_demo_activity_xp'
const ROADMAP_KEY_PREFIX = 'acc_roadmap_v2_'

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (_) {
    return fallback
  }
}

function todayKey() {
  return new Date().toISOString().slice(0, 10)
}

function formatEarnedDate(value) {
  if (!value) return 'Unlocked'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return 'Unlocked'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function countLocalRoadmapTasks(userKey) {
  const prefix = `${ROADMAP_KEY_PREFIX}${userKey}_`
  const ids = new Set()
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(prefix) || key.endsWith('_notes')) continue
      const parsed = readJSON(key, null)
      if (parsed && Array.isArray(parsed.completed)) {
        parsed.completed.forEach((id) => ids.add(id))
      }
    }
  } catch (_) {
    // Ignore storage read failures
  }
  return ids.size
}

function buildDemoProgressData(userKey) {
  const savedProgress = readJSON(DEMO_PROGRESS_KEY, {}) || {}
  const totalXP = Math.max(0, Number(savedProgress.totalXP) || 0)
  const streak = {
    current: Math.max(0, Number(savedProgress.streak?.current) || 0),
    longest: Math.max(0, Number(savedProgress.streak?.longest) || 0),
    lastActiveDate: savedProgress.streak?.lastActiveDate || null,
  }
  const doneMap = readJSON(DEMO_DONE_KEY, {}) || {}
  const completedPlannerTasks = Object.values(doneMap).reduce(
    (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
    0
  )
  const completedRoadmapTasks = countLocalRoadmapTasks(userKey)
  const activity = readJSON(DEMO_ACTIVITY_KEY, {}) || {}
  const resumeCount = Math.max(0, Number(activity.resumeCount) || 0)
  const bestAts = Math.max(0, Number(activity.bestAts) || 0)
  const jobCount = Math.max(0, Number(activity.jobCount) || 0)
  const interviewsCompleted = Math.max(0, Number(activity.interviewsCompleted) || 0)
  const bestInterviewScore = Math.max(0, Number(activity.bestInterviewScore) || 0)
  const streakBest = Math.max(streak.current, streak.longest)

  const metrics = {
    welcome: { unlocked: true, progress: 100 },
    'first-plan': { unlocked: completedPlannerTasks >= 1, progress: Math.min(completedPlannerTasks, 1) * 100 },
    'planner-5': { unlocked: completedPlannerTasks >= 5, progress: Math.min(completedPlannerTasks / 5, 1) * 100 },
    'roadmap-1': { unlocked: completedRoadmapTasks >= 1, progress: Math.min(completedRoadmapTasks, 1) * 100 },
    'roadmap-10': { unlocked: completedRoadmapTasks >= 10, progress: Math.min(completedRoadmapTasks / 10, 1) * 100 },
    'streak-3': { unlocked: streakBest >= 3, progress: Math.min(streakBest / 3, 1) * 100 },
    'resume-reviewed': { unlocked: resumeCount >= 1, progress: Math.min(resumeCount, 1) * 100 },
    'ats-80': { unlocked: bestAts >= 80, progress: Math.min(bestAts, 100) },
    'job-1': { unlocked: jobCount >= 1, progress: Math.min(jobCount, 1) * 100 },
    'job-5': { unlocked: jobCount >= 5, progress: Math.min(jobCount / 5, 1) * 100 },
    'interview-1': { unlocked: interviewsCompleted >= 1, progress: Math.min(interviewsCompleted, 1) * 100 },
    'interview-ace': { unlocked: bestInterviewScore >= 80, progress: Math.min(bestInterviewScore, 100) },
  }

  const badges = BADGE_CATALOG.map((b) => ({
    ...b,
    unlocked: Boolean(metrics[b.id]?.unlocked),
    progress: Math.round(metrics[b.id]?.progress || 0),
    earnedAt: null,
  }))

  const achievements = ACHIEVEMENT_DEFS.map((def) => {
    const raw = def.id === 'planner-tasks'
      ? completedPlannerTasks
      : def.id === 'roadmap-tasks'
        ? completedRoadmapTasks
        : def.id === 'resume-ats'
          ? bestAts
          : def.id === 'mock-interviews'
            ? interviewsCompleted
            : def.id === 'job-analyses'
              ? jobCount
              : totalXP
    const progressValue = Math.min(raw, def.target)
    return {
      ...def,
      progress: progressValue,
      completed: progressValue >= def.target,
      completedAt: null,
    }
  })

  const dailyXP = readJSON(DEMO_DAILY_XP_KEY, {}) || {}
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const weeklyActivity = []
  const nowUtc = new Date()
  for (let i = 6; i >= 0; i -= 1) {
    // Keys match PlannerPage's todayKey() (UTC ISO date), so today's XP appears.
    const d = new Date(Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate() - i))
    const key = d.toISOString().slice(0, 10)
    const xp = Math.max(0, Number(dailyXP[key]) || 0)
    weeklyActivity.push({
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      day: dayNames[d.getUTCDay()],
      xp,
      active: xp > 0,
    })
  }

  return {
    progress: {
      totalXP,
      level: Math.floor(totalXP / 100) + 1,
      streak,
      badges: badges.filter((b) => b.unlocked).map((b) => ({ id: b.id, name: b.name, description: b.description, icon: b.icon })),
      achievements,
    },
    badges,
    achievements,
    weeklyActivity,
  }
}

export default function ProgressPage() {
  const { user, demoMode } = useAuth()
  const userKey = user?.id || user?._id || user?.email || 'guest'

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [claiming, setClaiming] = useState(false)
  const [dataMode, setDataMode] = useState(demoMode ? 'local' : 'backend')
  const [progressData, setProgressData] = useState({
    totalXP: 0,
    level: 1,
    streak: { current: 0, longest: 0, lastActiveDate: null },
    achievements: [],
  })
  const [badges, setBadges] = useState([])
  const [weeklyActivity, setWeeklyActivity] = useState([])

  const claimKey = `acc_daily_xp_claim_${userKey}`
  const [xpClaimed, setXpClaimed] = useState(() => {
    try { return localStorage.getItem(claimKey) === todayKey() } catch (_) { return false }
  })

  useEffect(() => {
    try { setXpClaimed(localStorage.getItem(claimKey) === todayKey()) } catch (_) { setXpClaimed(false) }
  }, [claimKey])

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    if (demoMode) {
      const local = buildDemoProgressData(userKey)
      setDataMode('local')
      setProgressData(local.progress)
      setBadges(local.badges)
      setWeeklyActivity(local.weeklyActivity)
      setLoading(false)
      return
    }
    try {
      const progressRes = await progressAPI.get()
      setDataMode('backend')
      if (progressRes?.progress) setProgressData(progressRes.progress)
      setWeeklyActivity(Array.isArray(progressRes?.weeklyActivity) ? progressRes.weeklyActivity : [])
      const catalog = progressRes?.badgeCatalog || []
      setBadges(Array.isArray(catalog) ? catalog : [])
    } catch (err) {
      setError(err?.message || 'Could not load your progress right now.')
    } finally {
      setLoading(false)
    }
  }, [demoMode, userKey])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!notice) return undefined
    const t = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(t)
  }, [notice])

  const currentLevel = Number(progressData.level) || Math.floor((progressData.totalXP || 0) / 100) + 1
  const currentXP = Math.max(0, Number(progressData.totalXP) || 0)
  const xpInCurrentLevel = currentXP % 100
  const xpToNextLevel = 100 - xpInCurrentLevel
  const progressPercent = Math.min(100, Math.max(0, xpInCurrentLevel))
  const nextLevelXP = currentXP + xpToNextLevel
  const streakCurrent = progressData.streak?.current || 0
  const streakLongest = progressData.streak?.longest || 0
  const lastActiveKey = progressData.streak?.lastActiveDate
    ? new Date(progressData.streak.lastActiveDate).toISOString().slice(0, 10)
    : null
  const activeToday = lastActiveKey === todayKey()

  const achievements = Array.isArray(progressData.achievements) ? progressData.achievements : []
  const completedAchievements = achievements.filter((a) => a.completed).length

  const weeklyXP = useMemo(
    () => weeklyActivity.reduce((sum, item) => sum + (Number(item.xp) || 0), 0),
    [weeklyActivity]
  )
  const maxWeeklyXP = useMemo(
    () => Math.max(10, ...weeklyActivity.map((item) => Number(item.xp) || 0)),
    [weeklyActivity]
  )
  const averageXP = weeklyActivity.length ? Math.round(weeklyXP / 7) : 0
  const activeDays = weeklyActivity.filter((item) => item.active).length

  const unlockedBadges = badges.filter((b) => b.unlocked)
  const unlockedCount = unlockedBadges.length
  const badgePercent = badges.length ? Math.round((unlockedCount / badges.length) * 100) : 0
  const nextLockedBadge = useMemo(() => {
    const locked = badges.filter((b) => !b.unlocked)
    if (!locked.length) return null
    return [...locked].sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0))[0]
  }, [badges])

  const inProgressAchievements = useMemo(
    () => achievements.filter((a) => !a.completed).slice(0, 4),
    [achievements]
  )

  const handleClaimDailyXP = async () => {
    if (xpClaimed || claiming) return
    setClaiming(true)
    setError('')
    try {
      if (demoMode) {
        const saved = readJSON(DEMO_PROGRESS_KEY, {}) || {}
        const nextXP = Math.max(0, Number(saved.totalXP) || 0) + 25
        const next = {
          ...saved,
          totalXP: nextXP,
          level: Math.floor(nextXP / 100) + 1,
          streak: saved.streak || { current: 0, longest: 0 },
        }
        localStorage.setItem(DEMO_PROGRESS_KEY, JSON.stringify(next))
        await loadData({ silent: true })
      } else {
        await progressAPI.addXP(25, 'Daily Bonus')
        await loadData({ silent: true })
      }
      localStorage.setItem(claimKey, todayKey())
      setXpClaimed(true)
      setNotice('Daily bonus claimed: +25 XP added to your total.')
    } catch (err) {
      setError(err?.message || 'Could not claim your daily bonus. Please try again.')
    } finally {
      setClaiming(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <TrendingUp size={20} />
            </span>
            <span className="text-xs uppercase font-semibold tracking-wider text-purple-400">
              Career Gamification & Growth
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Progress &amp; Achievements
            </h1>
            {dataMode === 'local' && <Badge variant="yellow" size="sm">Local demo data</Badge>}
          </div>
          <p className="text-sm text-gray-400 mt-1">
            Track your XP, streaks, achievements and badges from real activity across the app.
          </p>
        </div>

        {/* Daily Bonus Claim Button */}
        <motion.div whileHover={{ scale: xpClaimed ? 1 : 1.02 }} whileTap={{ scale: xpClaimed ? 1 : 0.98 }}>
          <Button
            variant={xpClaimed ? 'secondary' : 'primary'}
            icon={Zap}
            disabled={xpClaimed || claiming || loading}
            onClick={handleClaimDailyXP}
            className="shadow-glow-cyan"
          >
            {claiming
              ? 'Claiming…'
              : xpClaimed
                ? 'Daily +25 XP Claimed Today!'
                : 'Claim Daily Bonus (+25 XP)'}
          </Button>
        </motion.div>
      </div>

      {notice && (
        <div role="status" className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          {!demoMode && (
            <button type="button" onClick={() => loadData()} className="font-semibold text-red-200 hover:text-white">
              Retry
            </button>
          )}
        </div>
      )}

      {/* ── Top Level & Stats Cards ───────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Level Card */}
        <Card className="bg-gradient-to-br from-card-bg via-card-bg to-purple-950/20 border-purple-500/30">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium">Career Level</p>
              <h3 className="text-2xl font-black text-white mt-1">Level {currentLevel}</h3>
              <p className="text-xs text-purple-300 mt-0.5 font-semibold">100 XP per level</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 font-black text-lg shadow-glow-purple">
              L{currentLevel}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-800/80">
            <div className="flex justify-between text-2xs text-gray-400 mb-1">
              <span>Level Progress</span>
              <span className="font-semibold text-gray-200">{xpInCurrentLevel}/100 XP</span>
            </div>
            <ProgressBar value={progressPercent} variant="purple" size="sm" />
            <p className="text-3xs text-gray-500 mt-1.5">{xpToNextLevel} XP needed for Level {currentLevel + 1}</p>
          </div>
        </Card>

        {/* Total XP */}
        <Card className="bg-gradient-to-br from-card-bg via-card-bg to-cyan-950/20 border-cyan-500/30">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium">Total Career XP</p>
              <h3 className="text-2xl font-black text-cyan-300 mt-1">{currentXP.toLocaleString()} XP</h3>
              <p className="text-xs text-cyan-400 mt-0.5 flex items-center gap-1 font-medium">
                <ArrowUpRight size={13} />
                {weeklyXP > 0 ? `+${weeklyXP} XP in the last 7 days` : 'No XP earned in the last 7 days yet'}
              </p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shadow-glow-cyan">
              <Sparkles size={22} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-800/80 flex items-center justify-between text-xs text-gray-400">
            <span>Next Level:</span>
            <span className="text-cyan-300 font-semibold">{nextLevelXP.toLocaleString()} XP (Level {currentLevel + 1})</span>
          </div>
        </Card>

        {/* Learning Streak */}
        <Card className="bg-gradient-to-br from-card-bg via-card-bg to-amber-950/20 border-amber-500/30">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium">Active Streak</p>
              <h3 className="text-2xl font-black text-amber-300 mt-1 flex items-center gap-1.5">
                {streakCurrent} {streakCurrent === 1 ? 'Day' : 'Days'}
                <Flame size={22} className="text-amber-400 fill-amber-400 animate-pulse" />
              </h3>
              <p className="text-xs text-amber-400 mt-0.5 font-medium">Personal Best: {streakLongest} {streakLongest === 1 ? 'Day' : 'Days'}</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <Flame size={24} className="fill-amber-400/30" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-800/80 flex items-center justify-between text-xs text-gray-400">
            <span>{activeToday ? 'You have been active today!' : 'Complete a task today to keep it alive!'}</span>
            <span className={activeToday ? 'text-emerald-400 font-medium' : 'text-gray-500 font-medium'}>
              {activeToday ? 'Active today' : 'Not yet today'}
            </span>
          </div>
        </Card>

        {/* Badges Unlocked */}
        <Card className="bg-gradient-to-br from-card-bg via-card-bg to-emerald-950/20 border-emerald-500/30">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs text-gray-400 font-medium">Badges Unlocked</p>
              <h3 className="text-2xl font-black text-emerald-300 mt-1">{unlockedCount} / {badges.length || BADGE_CATALOG.length}</h3>
              <p className="text-xs text-emerald-400 mt-0.5 font-medium">{badgePercent}% Completed</p>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Award size={24} />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-gray-800/80 flex items-center justify-between gap-2 text-xs text-gray-400">
            <span className="shrink-0">Next Badge:</span>
            <span className="text-emerald-300 font-semibold text-right truncate">
              {nextLockedBadge
                ? `${nextLockedBadge.name} (${Math.round(Number(nextLockedBadge.progress) || 0)}%)`
                : badges.length ? 'All badges unlocked!' : 'Loading…'}
            </span>
          </div>
        </Card>
      </div>

      {/* ── Middle: Weekly Activity & Achievements in Progress ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly XP Activity */}
        <Card className="lg:col-span-2">
          <Card.Header>
            <div className="flex items-center justify-between gap-3">
              <div>
                <Card.Title className="flex items-center gap-2">
                  <Calendar size={18} className="text-cyan-400" />
                  Weekly Learning Consistency
                </Card.Title>
                <Card.Description>Daily planner XP earned over the last 7 days</Card.Description>
              </div>
              <Badge variant="cyan" dot>7-Day Rolling</Badge>
            </div>
          </Card.Header>

          {weeklyActivity.length === 0 ? (
            <div className="pt-6 pb-8 text-center text-xs text-gray-500">
              {loading ? 'Loading weekly activity…' : 'No planner activity recorded yet. Complete a task in the Daily Planner to see it here.'}
            </div>
          ) : (
            <>
              {/* Activity Bars */}
              <div className="pt-4 grid grid-cols-7 gap-2 sm:gap-4 items-end h-48 border-b border-gray-800 pb-4">
                {weeklyActivity.map((item, idx) => {
                  const xp = Number(item.xp) || 0
                  const heightPct = item.active ? Math.max(12, Math.round((xp / maxWeeklyXP) * 100)) : 4
                  return (
                    <div key={`${item.day}-${item.date}-${idx}`} className="flex flex-col items-center h-full justify-end group">
                      <span className="text-2xs text-gray-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity font-semibold">
                        {xp} XP
                      </span>
                      <div className="w-full max-w-[42px] bg-gray-800/60 rounded-t-lg overflow-hidden flex flex-col justify-end h-32 relative">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${heightPct}%` }}
                          transition={{ duration: 0.8, delay: idx * 0.08 }}
                          className={`w-full rounded-t-md ${
                            item.active
                              ? 'bg-gradient-to-t from-cyan-600 to-cyan-400 group-hover:from-cyan-500 group-hover:to-cyan-300'
                              : 'bg-gray-700/50'
                          }`}
                        />
                      </div>
                      <span className={`text-xs mt-2 font-medium ${item.active ? 'text-gray-200' : 'text-gray-500'}`}>
                        {item.day}
                      </span>
                      <span className="text-3xs text-gray-500">{item.date}</span>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-gray-400">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Study Completed
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-gray-700" /> Rest Day
                  </span>
                </div>
                <span className="text-gray-300 font-medium">
                  {weeklyXP > 0
                    ? `Average: ${averageXP} XP/day · ${activeDays} active day${activeDays === 1 ? '' : 's'}`
                    : 'No XP earned in the last 7 days yet'}
                </span>
              </div>
            </>
          )}
        </Card>

        {/* Achievements in Progress */}
        <Card>
          <Card.Header>
            <Card.Title className="flex items-center gap-2">
              <Target size={18} className="text-purple-400" />
              Achievements in Progress
            </Card.Title>
            <Card.Description>Goals computed from your real activity</Card.Description>
          </Card.Header>

          {inProgressAchievements.length > 0 ? (
            <div className="space-y-4 pt-2">
              {inProgressAchievements.map((ach) => {
                const target = Number(ach.target) || 1
                const value = Number(ach.progress) || 0
                const percent = Math.min(100, Math.round((value / target) * 100))
                return (
                  <div key={ach.id || ach.title} className="space-y-1">
                    <div className="flex justify-between items-start gap-2 text-xs">
                      <span className="text-gray-300 font-medium">{ach.title}</span>
                      <span className="text-purple-300 font-bold shrink-0">{value}/{target}</span>
                    </div>
                    <ProgressBar value={percent} variant="purple" size="sm" />
                    <p className="text-3xs text-gray-500">{percent}% complete</p>
                  </div>
                )
              })}
            </div>
          ) : achievements.length > 0 ? (
            <div className="pt-6 pb-4 text-center space-y-2">
              <div className="h-11 w-11 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                <Trophy size={20} />
              </div>
              <p className="text-sm font-semibold text-white">All achievements complete!</p>
              <p className="text-xs text-gray-500">Every tracked milestone has been reached. Keep building new goals.</p>
            </div>
          ) : (
            <div className="pt-6 pb-4 text-center text-xs text-gray-500">
              {loading ? 'Loading achievements…' : 'Complete planner tasks, roadmap tasks, resume checks, job matches and mock interviews to track achievements here.'}
            </div>
          )}

          <div className="mt-5 p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300 flex items-start gap-2">
            <Trophy size={16} className="text-purple-400 shrink-0 mt-0.5" />
            <span>
              {completedAchievements} of {achievements.length || ACHIEVEMENT_DEFS.length} achievements completed. Progress updates automatically from your planner, roadmap, resume, job and interview activity.
            </span>
          </div>
        </Card>
      </div>

      {/* ── Badges Grid ────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Award size={20} className="text-amber-400" />
              Achievements &amp; Badges
            </h2>
            <p className="text-xs text-gray-400">Unlock special badges as you hit key career preparation milestones.</p>
          </div>
          <span className="text-xs font-semibold text-gray-400">{unlockedCount} Unlocked</span>
        </div>

        {badges.length === 0 ? (
          <Card className="p-8 text-center text-sm text-gray-500">
            {loading ? 'Loading badges…' : 'Badge catalog unavailable right now. Please retry.'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {badges.map((b) => {
              const lockedProgress = Math.max(0, Math.min(100, Math.round(Number(b.progress) || 0)))
              return (
                <motion.div
                  key={b.id}
                  whileHover={{ y: -2 }}
                  className={`p-4 rounded-2xl border transition-all ${
                    b.unlocked
                      ? 'bg-card-bg/90 border-cyan-500/30 hover:border-cyan-400/50 shadow-sm'
                      : 'bg-card-bg/40 border-gray-800/80 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className={`h-12 w-12 rounded-2xl flex items-center justify-center text-2xl border ${
                      b.unlocked
                        ? 'bg-cyan-500/10 border-cyan-500/30 shadow-glow-cyan'
                        : 'bg-gray-800/60 border-gray-700/60 grayscale'
                    }`}>
                      {b.icon || '🏅'}
                    </div>
                    {b.unlocked ? (
                      <Badge variant="cyan" size="xs">Unlocked</Badge>
                    ) : (
                      <Badge variant="default" size="xs">Locked</Badge>
                    )}
                  </div>

                  <h4 className={`text-sm font-bold ${b.unlocked ? 'text-white' : 'text-gray-400'}`}>
                    {b.name}
                  </h4>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                    {b.description}
                  </p>

                  {b.unlocked ? (
                    <div className="mt-3 pt-2 border-t border-gray-800/80 flex items-center justify-between text-2xs text-gray-500">
                      <span className="flex items-center gap-1 text-emerald-400">
                        <ShieldCheck size={12} /> Earned
                      </span>
                      <span>{formatEarnedDate(b.earnedAt)}</span>
                    </div>
                  ) : (
                    <div className="mt-3 pt-2 border-t border-gray-800/80 space-y-1">
                      <div className="flex justify-between text-3xs text-gray-400">
                        <span>Progress</span>
                        <span>{lockedProgress}%</span>
                      </div>
                      <ProgressBar value={lockedProgress} variant="purple" size="xs" />
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Achievements Timeline ──────────────────────────── */}
      <Card>
        <Card.Header>
          <div className="flex items-center justify-between">
            <div>
              <Card.Title className="flex items-center gap-2">
                <Target size={18} className="text-emerald-400" />
                Achievement Milestones
              </Card.Title>
              <Card.Description>Progress toward your career preparation goals</Card.Description>
            </div>
            <Badge variant="emerald" dot>{completedAchievements} Completed</Badge>
          </div>
        </Card.Header>

        {achievements.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500">
            {loading ? 'Loading achievements…' : 'No achievement data yet. Start completing tasks to build your timeline.'}
          </p>
        ) : (
          <div className="divide-y divide-gray-800/70 pt-2">
            {achievements.map((ach) => {
              const target = Number(ach.target) || 1
              const value = Math.min(Number(ach.progress) || 0, target)
              const percent = Math.min(100, Math.round((value / target) * 100))
              const completed = Boolean(ach.completed)
              return (
                <div key={ach.id || ach.title} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                      completed
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-gray-800/80 text-gray-500 border border-gray-700/60'
                    }`}>
                      {completed ? <CheckCircle2 size={16} /> : <div className="h-2 w-2 rounded-full bg-gray-600" />}
                    </div>
                    <div className="min-w-0">
                      <h4 className={`text-sm font-semibold ${completed ? 'text-white' : 'text-gray-300'}`}>
                        {ach.title}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="text-2xs text-cyan-400 font-medium">
                          {value} / {target}
                        </span>
                        {ach.description && (
                          <>
                            <span className="text-gray-600 text-xs">•</span>
                            <span className="text-2xs text-gray-500 truncate">{ach.description}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:block w-20">
                      <ProgressBar value={percent} variant={completed ? 'green' : 'purple'} size="xs" />
                    </div>
                    <Badge variant={completed ? 'purple' : 'default'} size="sm">
                      {completed ? 'Completed' : `${percent}%`}
                    </Badge>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}
