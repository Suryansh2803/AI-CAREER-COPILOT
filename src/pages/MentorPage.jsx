import { useState, useRef, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import {
  Bot,
  Send,
  Sparkles,
  User,
  ArrowRight,
  Calendar,
  RotateCcw,
  Target,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { mentorAPI, careerAPI, profileAPI, skillsAPI } from '../services/api'
import { scoreProfile } from './CareerTwinPage'

const CHAT_KEY_PREFIX = 'acc_mentor_chat_'

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (_) {
    return fallback
  }
}

function buildSuggestions(role) {
  const cleanRole = String(role || '').trim()
  return [
    'What should I study today?',
    cleanRole ? `Am I ready for a ${cleanRole} role?` : 'Am I ready for an SDE internship?',
    'What skill should I learn next?',
    'Review my project.',
    'How can I improve my resume?',
  ]
}

function initialGreeting(user) {
  return {
    id: 'msg-init',
    sender: 'mentor',
    text: `Hello ${user?.name ? user.name.split(' ')[0] : 'there'}! I am your AI Career Mentor. I use your saved profile, real skills and latest career assessment to give personalized advice.

How can I accelerate your placement journey today?`,
    time: 'Just now',
  }
}

function loadSavedMessages(userKey, user) {
  const saved = readJSON(`${CHAT_KEY_PREFIX}${userKey}`, null)
  if (
    Array.isArray(saved) &&
    saved.length > 0 &&
    saved.every((m) => m && (m.sender === 'user' || m.sender === 'mentor') && typeof m.text === 'string')
  ) {
    return saved
  }
  return [initialGreeting(user)]
}

function readDemoProfile(onboarding) {
  const demoProfile = readJSON('acc_demo_profile', {}) || {}
  const demoSavedSkills = readJSON('acc_demo_skills', null)
  const profile = {
    ...onboarding,
    ...demoProfile,
    targetRole: demoProfile.targetRole || onboarding.targetRole || '',
    targetCompany: demoProfile.targetCompany || onboarding.targetCompany || '',
  }
  if (Array.isArray(demoSavedSkills) && demoSavedSkills.length > 0) {
    profile.skills = demoSavedSkills.map((s) => (typeof s === 'string' ? s : s?.name)).filter(Boolean)
  }
  return profile
}

function buildLocalContext(profile, assessment) {
  const localAnalysis = scoreProfile(profile)
  const radar = assessment?.skillRadar || {
    dsa: localAnalysis.radarSkills[0]?.value,
    development: localAnalysis.radarSkills[1]?.value,
    projects: localAnalysis.radarSkills[2]?.value,
    csFundamentals: localAnalysis.radarSkills[3]?.value,
    resume: localAnalysis.radarSkills[4]?.value,
    communication: localAnalysis.radarSkills[5]?.value,
  }
  const assessmentGaps = (assessment?.careerGaps || []).map((g) => (typeof g === 'string' ? g : g?.name)).filter(Boolean)
  const strengths = assessment?.strengths?.length ? assessment.strengths : localAnalysis.strengths.map((s) => s.title)
  const weaknesses = assessment?.weaknesses?.length ? assessment.weaknesses : localAnalysis.weaknesses.map((w) => w.title)

  return {
    targetRole: profile.targetRole || '',
    targetCompany: profile.targetCompany || '',
    readinessScore: assessment?.readinessScore ?? localAnalysis.score,
    atsScore: radar.resume ?? null,
    topStrength: strengths[0] || '',
    topGap: weaknesses[0] || assessmentGaps[0] || localAnalysis.careerGaps[0]?.title || '',
    profile,
    assessment: assessment || {
      readinessScore: localAnalysis.score,
      status: localAnalysis.status,
      strengths,
      weaknesses,
      careerGaps: localAnalysis.careerGaps.map((g) => ({ name: g.title, priority: g.priority })),
    },
    skills: (profile.skills || []).filter(Boolean),
  }
}

function localMentorReply(query, ctx, { offline = false, demo = false } = {}) {
  const q = query.toLowerCase()
  const profile = ctx.profile || {}
  const role = ctx.targetRole || 'your target role'
  const company = ctx.targetCompany
  const projects = (Array.isArray(profile.projects) ? profile.projects : []).filter(
    (p) => p && (p.name || p.description)
  )
  const skills = (ctx.skills || []).filter(Boolean)
  const gaps = (ctx.assessment?.careerGaps || [])
    .map((g) => (typeof g === 'string' ? g : g?.name))
    .filter(Boolean)
  const weaknesses = (ctx.assessment?.weaknesses || []).filter(Boolean)
  const topGap = gaps[0] || weaknesses[0] || ctx.topGap
  const note = offline
    ? "I couldn't reach the live AI service, so here is guidance built from your saved profile:\n\n"
    : demo
      ? 'Demo guidance based on your sample profile:\n\n'
      : ''
  let body

  if (/study|today|plan|schedule|routine/.test(q)) {
    body = `**Today's focus for ${role}${company ? ` at ${company}` : ''}**

1. **Close your top gap first** — ${topGap ? `spend one focused block on **${topGap}** and write down what you built or learned.` : 'open Career Twin to see your biggest gap, then study that area first.'}
2. **Keep DSA warm** — solve 1–2 timed problems and review the approach you missed.
3. **Make it concrete** — end the session with one small deliverable (a commit, a README update, or notes you can explain in an interview).

Open the **Daily Planner** and choose your available hours — it will build a task list for today and track your XP automatically.`
  } else if (/ready|readiness|internship|job|hire|placement|interview ready/.test(q)) {
    const score = ctx.readinessScore
    const status = ctx.assessment?.status
    if (Number.isFinite(Number(score))) {
      body = `Your current readiness estimate is **${Number(score)}/100**${status ? ` (${status})` : ''} for **${role}**${company ? ` at ${company}` : ''}.

- **Strongest area:** ${ctx.topStrength || 'not enough profile evidence yet'}
- **Biggest bottleneck:** ${topGap || 'add more skills and projects to surface one'}
- **Resume signal:** ${ctx.atsScore != null ? `${Math.round(Number(ctx.atsScore))}/100` : 'not assessed yet'}

${Number(score) >= 75
        ? 'You are in a solid range — keep applying while strengthening your weakest area and practicing mock interviews.'
        : 'Focus on your top gap for the next few weeks, add one portfolio project that proves it, and run a mock interview before applying broadly.'}`
    } else {
      body = `I don't have a generated Career Twin assessment yet, so I can't give you an honest readiness score. Open **Career Twin** and click **Recalibrate from profile** — it will score your DSA, development, projects, CS fundamentals, resume and communication from your saved profile.`
    }
  } else if (/resume|cv|ats/.test(q)) {
    body = `**Resume next steps for ${role}**
${profile.resumeFileName ? `- Your profile lists **${profile.resumeFileName}** — run it through the Resume Analyzer for a real ATS-style breakdown.` : '- No resume is listed in your profile yet. Add it in your profile and analyze it in the Resume Analyzer.'}
- Start every bullet with an action verb and include a measurable result (latency, users, time saved, rank, score).
- Mirror 6–10 keywords from a real job description for **${role}** in your skills and project bullets.
- Link your GitHub and live demo so recruiters can verify the work.

Use **Resume Analyzer** to paste or upload your resume and get specific fixes.`
  } else if (/project|portfolio|github/.test(q)) {
    if (projects.length > 0) {
      const lines = projects.slice(0, 4).map((p, i) => {
        const name = p.name || p.title || `Project ${i + 1}`
        const desc = p.description ? ` — ${String(p.description).slice(0, 140)}` : ' — no description yet'
        const stack = p.techStack ? ` (${p.techStack})` : ''
        return `${i + 1}. **${name}**${stack}${desc}`
      })
      body = `**Quick review of the projects in your profile**

${lines.join('\n')}

To make these stronger for **${role}**:
- Add a clear problem → approach → result line for each project.
- Quantify an outcome (users, speedup, accuracy, load time) if possible.
- Deploy a live demo and write a README with architecture decisions and screenshots.
- Be ready to explain one hard tradeoff or bug from each project in interviews.`
    } else {
      body = `No projects are listed in your profile yet. For **${role}**, one complete project beats several half-finished ones:

1. Pick a real user problem and write a one-line spec.
2. Build an end-to-end MVP with authentication, a database and a clean UI/API.
3. Deploy it and add a README with screenshots, setup steps and tradeoffs.

Add it in your **Profile** or onboarding so the roadmap and Career Twin can account for it.`
    }
  } else if (/\bdsa\b|algorithm|leetcode|data structure/.test(q)) {
    body = `**DSA plan for ${role}**
- Current profile signal: ${profile.dsaLevel || 'level not set'}${profile.dsaProblems ? `, ${profile.dsaProblems}` : ''}.
- Practice by pattern, not random problems: arrays/hashing → trees → graphs → dynamic programming.
- For each problem, state the brute force, then optimize and explain time/space complexity out loud.
- Use the **Daily Planner** to schedule timed sets and the **Career Roadmap** for a phased plan.`
  } else if (/skill|learn next|next skill|improve|weak|gap/.test(q)) {
    body = `**What to focus on next for ${role}**

${topGap ? `1. **Priority gap: ${topGap}** — build one small project or study module that proves this skill.` : '1. **Find your gap** — recalibrate Career Twin to see which of the six dimensions is lowest.'}
2. **Your current skills on file:** ${skills.length ? skills.slice(0, 12).join(', ') : 'none listed yet — add them in your profile so advice is specific'}.
3. **Proof over certificates:** turn the skill into a deployed feature, then add it to your profile and resume.

Ask me to “review my project” once you have a concrete idea and I will help shape it.`
  } else if (/interview|mock|behavioral|star/.test(q)) {
    body = `**Interview preparation for ${role}**
- Run a **Mock Interview** session to practice role-specific questions and get structured feedback.
- Prepare 3 STAR stories (conflict, failure, impact) with concrete metrics.
- Practice explaining your top project in 90 seconds: problem, architecture, tradeoff, result.
- Revisit any question you score low on and retry it after targeted study.`
  } else if (/roadmap|phase|milestone/.test(q)) {
    body = `Your **Career Roadmap** is generated from your target role, skills and gaps. Open it to see phased tasks, resources, project ideas and milestones — check off tasks there to earn XP and update your progress automatically.`
  } else {
    body = `Here is a snapshot I'm working from:

- **Target role:** ${role}${company ? ` at ${company}` : ''}
- **Readiness estimate:** ${Number.isFinite(Number(ctx.readinessScore)) ? `${Number(ctx.readinessScore)}/100` : 'not assessed yet'}
- **Top strength:** ${ctx.topStrength || 'add skills and projects to surface one'}
- **Top bottleneck:** ${topGap || 'recalibrate Career Twin to identify it'}
- **Skills on file:** ${skills.length ? skills.slice(0, 8).join(', ') : 'none yet'}

Ask me one of the suggested questions, or tell me a specific role, project or deadline and I'll give you a concrete next step.`
  }

  return `${note}${body}`
}

export default function MentorPage() {
  const { user, demoMode, getOnboardingData } = useAuth()
  const messagesEndRef = useRef(null)
  const userKey = user?.id || user?._id || user?.email || 'guest'

  // ── Conversation State (persisted per account) ───────────────
  const [messages, setMessages] = useState(() => loadSavedMessages(userKey, user))
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [suggestions, setSuggestions] = useState(() => buildSuggestions(getOnboardingData()?.targetRole))

  // Real career context for the sidebar (no fabricated numbers)
  const [ctx, setCtx] = useState(null)

  useEffect(() => {
    try {
      const trimmed = messages.slice(-40)
      localStorage.setItem(`${CHAT_KEY_PREFIX}${userKey}`, JSON.stringify(trimmed))
    } catch (_) {
      // Storage may be unavailable — conversation still works in memory.
    }
  }, [messages, userKey])

  useEffect(() => {
    let cancelled = false
    const onboarding = getOnboardingData() || {}

    if (demoMode) {
      const profile = readDemoProfile(onboarding)
      setCtx(buildLocalContext(profile, null))
      setSuggestions(buildSuggestions(profile.targetRole))
      return undefined
    }

    Promise.allSettled([
      careerAPI.getAssessment(),
      profileAPI.get(),
      skillsAPI.getAll(),
      mentorAPI.getSuggestions(),
    ]).then(([assessmentR, profileR, skillsR, suggestionsR]) => {
      if (cancelled) return
      const assessment = assessmentR.status === 'fulfilled' ? assessmentR.value?.assessment : null
      const apiProfile = profileR.status === 'fulfilled' ? profileR.value?.profile : null
      const apiSkills = skillsR.status === 'fulfilled'
        ? (skillsR.value?.skills || []).map((s) => s.name).filter(Boolean)
        : []
      const mergedProfile = {
        ...onboarding,
        ...Object.fromEntries(
          Object.entries(apiProfile || {}).filter(([, v]) => v !== undefined && v !== null && v !== '')
        ),
        skills: apiSkills.length ? apiSkills : (onboarding.skills || []),
      }
      setCtx(buildLocalContext(mergedProfile, assessment))
      const nextSuggestions = suggestionsR.status === 'fulfilled' ? suggestionsR.value?.suggestions : null
      if (Array.isArray(nextSuggestions) && nextSuggestions.length) {
        setSuggestions(nextSuggestions)
      } else {
        setSuggestions(buildSuggestions(mergedProfile.targetRole))
      }
    })

    return () => { cancelled = true }
  }, [demoMode, getOnboardingData, user])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isTyping])

  const handleSendMessage = useCallback(async (textToSend) => {
    const query = (textToSend || inputMessage).trim()
    if (!query || isTyping) return

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const userMsg = { id: `usr-${Date.now()}`, sender: 'user', text: query, time: now }
    setMessages((prev) => [...prev, userMsg])
    if (!textToSend) setInputMessage('')
    setIsTyping(true)

    const localFallback = (offline) => {
      const onboarding = getOnboardingData() || {}
      const baseCtx = ctx || buildLocalContext(
        demoMode ? readDemoProfile(onboarding) : onboarding,
        null
      )
      return localMentorReply(query, baseCtx, { offline, demo: demoMode })
    }

    if (demoMode) {
      const replyText = localFallback(false)
      window.setTimeout(() => {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'mentor',
            text: replyText,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ])
        setIsTyping(false)
      }, 350)
      return
    }

    try {
      const res = await mentorAPI.chat(query)
      const replyText = res?.response?.message || 'I received an empty response. Please try rephrasing your question.'
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'mentor',
          text: replyText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch (err) {
      // Service unavailable — give honest, profile-grounded local guidance.
      const offline = !err?.status || err?.status === 0 || err?.status >= 500
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'mentor',
          text: offline
            ? localFallback(true)
            : (err?.message || "I couldn't reach the AI mentor service right now. Please try again."),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } finally {
      setIsTyping(false)
    }
  }, [ctx, demoMode, getOnboardingData, inputMessage, isTyping])

  const handleResetChat = () => {
    const reset = initialGreeting(user)
    setMessages([reset])
    setInputMessage('')
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* ════════════════════ PAGE HEADER ════════════════════ */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-800/80"
      >
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 text-xs font-semibold mb-2">
            <Bot size={13} />
            <span>Personalized Conversational Copilot</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
            AI Career Mentor
          </h1>
          <p className="text-gray-400 text-sm sm:text-base mt-1">
            Personalized career advice grounded in your saved skills, projects, gaps and target role.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/planner">
            <Button variant="secondary" size="sm" icon={Calendar} className="border-purple-500/30 text-purple-300 hover:text-white">
              Daily Planner
            </Button>
          </Link>
          <Link to="/career-roadmap">
            <Button variant="primary" size="sm" iconRight={ArrowRight} className="shadow-glow-cyan">
              Roadmap
            </Button>
          </Link>
        </div>
      </motion.div>

      {/* ════════════ MAIN CONVERSATION LAYOUT ════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Student Career Context Sidebar (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-5 bg-card/95 border-card-border shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-800">
              <span className="text-2xs font-extrabold uppercase tracking-wider text-cyan-400">
                Active Candidate Context
              </span>
              <Badge variant="cyan" dot>{demoMode ? 'Demo profile' : ctx ? 'Synchronized' : 'Loading'}</Badge>
            </div>

            {/* Profile Snapshot */}
            <div className="p-3.5 rounded-xl bg-bg-secondary/80 border border-gray-800 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-400">Target Role</span>
                <strong className="text-white text-right">{ctx?.targetRole || 'Not set'}</strong>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-400">Target Company</span>
                <strong className="text-purple-300 text-right">{ctx?.targetCompany || 'Not set'}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Career Readiness</span>
                <strong className="text-emerald-400 font-mono">{ctx?.readinessScore != null ? `${Math.round(Number(ctx.readinessScore))} / 100` : '—'}</strong>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Resume Signal</span>
                <strong className="text-cyan-400 font-mono">{ctx?.atsScore != null ? `${Math.round(Number(ctx.atsScore))} / 100` : '—'}</strong>
              </div>
            </div>

            {/* Strength vs Bottleneck */}
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center justify-between gap-2">
                <span className="shrink-0">Top Strength:</span>
                <strong className="font-bold text-right line-clamp-2">{ctx?.topStrength || '—'}</strong>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center justify-between gap-2">
                <span className="shrink-0">Top Bottleneck:</span>
                <strong className="font-bold text-right line-clamp-2">{ctx?.topGap || '—'}</strong>
              </div>
            </div>

            <p className="text-2xs text-gray-500 leading-relaxed">
              {demoMode
                ? 'Demo mode: replies use local guidance built from your sample profile and saved preferences.'
                : 'Mentor replies adapt to your saved profile, real skills, projects and latest career assessment. Conversation history is stored in this browser.'}
            </p>
            <Link to="/profile" className="inline-flex items-center gap-1 text-2xs text-cyan-400 hover:text-cyan-300 font-medium">
              <Target size={12} /> Update your profile context <ArrowRight size={11} />
            </Link>
          </Card>

          {/* Quick Prompts Panel */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-300 flex items-center gap-1.5">
                <Sparkles size={14} className="text-cyan-400" /> Suggested Questions
              </h3>
            </div>

            <div className="space-y-2">
              {suggestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isTyping}
                  onClick={() => handleSendMessage(q)}
                  className="w-full text-left p-2.5 rounded-xl bg-bg-secondary hover:bg-cyan-500/10 border border-gray-800 hover:border-cyan-500/40 text-xs text-gray-300 hover:text-cyan-300 transition-all cursor-pointer flex items-center justify-between gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="line-clamp-1">{q}</span>
                  <ArrowRight size={13} className="opacity-0 group-hover:opacity-100 text-cyan-400 transition-opacity shrink-0" />
                </button>
              ))}
            </div>
          </Card>
        </div>

        {/* RIGHT COLUMN: Conversational Chat Stream (8 cols) */}
        <div className="lg:col-span-8">
          <Card className="h-[640px] flex flex-col justify-between p-0 overflow-hidden bg-card/95 border-card-border shadow-2xl relative">
            {/* Chat Window Header */}
            <div className="p-4 px-6 border-b border-gray-800 flex items-center justify-between bg-bg-secondary/40">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 flex items-center justify-center shadow-glow-cyan text-white">
                  <Bot size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    AI Mentor Copilot
                    <span className={`h-2 w-2 rounded-full ${demoMode ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}`} />
                  </h3>
                  <p className="text-2xs text-gray-400">
                    {demoMode ? 'Local demo guidance' : 'Grounded in your profile & career assessment'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetChat}
                className="text-gray-500 hover:text-gray-300 transition-colors p-1"
                title="Reset Conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={15} />
              </button>
            </div>

            {/* Chat Messages Stream */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {messages.map((msg) => {
                const isMentor = msg.sender === 'mentor'
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={`flex gap-3 ${isMentor ? 'justify-start' : 'justify-end'}`}
                  >
                    {isMentor && (
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0 mt-0.5">
                        <Bot size={16} />
                      </div>
                    )}

                    <div
                      className={`max-w-xl p-4 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line ${
                        isMentor
                          ? 'bg-bg-secondary/80 border border-gray-800 text-gray-200'
                          : 'bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 text-white font-medium shadow-glow-cyan/20'
                      }`}
                    >
                      {msg.text}
                      <span className={`block text-3xs mt-2 text-right ${isMentor ? 'text-gray-500' : 'text-cyan-200'}`}>
                        {msg.time}
                      </span>
                    </div>

                    {!isMentor && (
                      <div className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-purple-300 shrink-0 mt-0.5">
                        <User size={16} />
                      </div>
                    )}
                  </motion.div>
                )
              })}

              {isTyping && (
                <div className="flex gap-3 items-center text-xs text-gray-400">
                  <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                    <Bot size={16} />
                  </div>
                  <div className="p-3 rounded-2xl bg-bg-secondary border border-gray-800 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Chat Input Bar */}
            <div className="p-4 border-t border-gray-800 bg-bg-secondary/30">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSendMessage()
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Ask your AI Career Mentor anything about skills, prep, or resume..."
                  aria-label="Message your AI Career Mentor"
                  className="input-base flex-1 text-xs sm:text-sm py-3 px-4 bg-bg-secondary/80 border-gray-700/80 focus:border-cyan-400"
                />

                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  type="submit"
                  disabled={!inputMessage.trim() || isTyping}
                  className="h-10 px-4 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 text-white font-bold flex items-center justify-center shadow-glow-cyan hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer"
                  aria-label="Send message"
                >
                  <Send size={15} />
                </motion.button>
              </form>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
