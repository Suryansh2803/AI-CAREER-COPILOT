import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  HelpCircle, Search, ChevronDown, Bot, UserCircle, Map, FileText,
  Briefcase, Mic2, CalendarDays, TrendingUp, ArrowRight, Rocket,
  ShieldCheck, Sparkles, MessageSquare, Settings,
} from 'lucide-react'
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'

const GUIDES = [
  {
    title: 'Set up your career profile',
    description: 'Add your target role, company, skills, projects and resume so every AI tool is personalized.',
    path: '/onboarding',
    icon: UserCircle,
    color: 'text-cyan-400',
  },
  {
    title: 'Review your Career Twin',
    description: 'See your readiness score, six-dimension skill radar, strengths, weaknesses and top gaps.',
    path: '/career-twin',
    icon: Sparkles,
    color: 'text-purple-400',
  },
  {
    title: 'Follow your Career Roadmap',
    description: 'Work through phased tasks, track progress, explore resources and keep private notes.',
    path: '/career-roadmap',
    icon: Map,
    color: 'text-blue-400',
  },
  {
    title: 'Plan your day',
    description: 'Choose how much time you have and get a daily study plan that earns XP and streaks.',
    path: '/planner',
    icon: CalendarDays,
    color: 'text-emerald-400',
  },
  {
    title: 'Check your resume',
    description: 'Paste or upload your resume for an ATS-style analysis with keyword and impact feedback.',
    path: '/resume-analyzer',
    icon: FileText,
    color: 'text-amber-400',
  },
  {
    title: 'Match a job description',
    description: 'Compare your real skills and projects against a job post to see matches and missing skills.',
    path: '/job-match',
    icon: Briefcase,
    color: 'text-indigo-400',
  },
  {
    title: 'Practice a mock interview',
    description: 'Answer role-specific questions, get structured feedback and track completed sessions.',
    path: '/mock-interview',
    icon: Mic2,
    color: 'text-pink-400',
  },
  {
    title: 'Ask your AI Mentor',
    description: 'Get tailored advice about study priorities, projects, resumes and interview preparation.',
    path: '/mentor',
    icon: Bot,
    color: 'text-purple-400',
  },
  {
    title: 'Track progress & achievements',
    description: 'See your XP, level, streak, weekly activity, milestones and unlocked badges.',
    path: '/progress',
    icon: TrendingUp,
    color: 'text-teal-400',
  },
]

const FAQS = [
  {
    category: 'Getting Started',
    q: 'How do I get the most accurate career readiness score?',
    a: 'Complete every section of onboarding (or update your profile) with your real target role, target company, current skills, projects and DSA preparation. Then open Career Twin and click “Recalibrate from profile”. The assessment is generated from your saved profile, real skills and latest activity — no fabricated defaults are added.',
  },
  {
    category: 'Getting Started',
    q: 'What is the difference between the demo account and a real account?',
    a: 'The real account stores your profile, skills, roadmap, planner, analyses and progress in the backend database, so your changes persist. Demo mode runs entirely in this browser and saves sample changes to local storage — it is useful for exploring the interface quickly and works even when the backend is offline.',
  },
  {
    category: 'AI Tools',
    q: 'Why does a page occasionally show an estimate or offline fallback?',
    a: 'AI features call the backend, which uses Google Gemini when configured. If the server or AI provider is temporarily unavailable, pages either show an honest error or fall back to clearly labelled local logic built from your saved profile. You can retry the action once the service is back.',
  },
  {
    category: 'AI Tools',
    q: 'How often should I recalibrate my Career Twin or roadmap?',
    a: 'Recalibrate after meaningful changes — finishing a project, adding new skills, completing a resume review or updating your target role. Routine page visits reuse the latest saved assessment so the app stays fast and doesn’t call the AI unnecessarily.',
  },
  {
    category: 'Planner & Progress',
    q: 'How do XP, levels, streaks and badges work?',
    a: 'Completing planner tasks and roadmap tasks earns XP. Levels increase every 100 XP (level = floor(total XP / 100) + 1), and finishing a task on a new day extends your consecutive-day streak. Badges unlock from real activity such as finishing planner tasks, completing roadmap tasks, analyzing a resume, matching jobs or completing mock interviews.',
  },
  {
    category: 'Planner & Progress',
    q: 'What happens if I reset or regenerate my daily plan?',
    a: 'Regenerating today’s plan replaces its tasks and removes the XP previously earned from that plan, so your totals stay consistent. Resetting completed tasks also reverses their XP. Roadmap task toggles similarly add or remove XP and recalculate roadmap progress.',
  },
  {
    category: 'Account & Privacy',
    q: 'How do I change my password, export data or delete my account?',
    a: 'Open Settings from the sidebar or profile menu. You can update personal information and connected links, change your password (real accounts), export all your data as JSON, and delete your account after typing DELETE to confirm. Demo sessions describe clearly which actions apply locally instead.',
  },
  {
    category: 'Account & Privacy',
    q: 'Where are my onboarding changes saved when I edit my profile?',
    a: 'Profile edits are written to the backend and synced with your onboarding data, so Career Twin, roadmap, mentor, job matching and planner all stay consistent. Skills added, edited or deleted on the Profile page are stored as real skill records and mirrored into your onboarding context.',
  },
]

const CATEGORIES = ['All', 'Getting Started', 'AI Tools', 'Planner & Progress', 'Account & Privacy']

export default function HelpPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [openIndex, setOpenIndex] = useState(0)

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FAQS.filter((item) => {
      const matchesCategory = category === 'All' || item.category === category
      const matchesQuery = !q || `${item.q} ${item.a} ${item.category}`.toLowerCase().includes(q)
      return matchesCategory && matchesQuery
    })
  }, [query, category])

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return GUIDES
    return GUIDES.filter((guide) => `${guide.title} ${guide.description}`.toLowerCase().includes(q))
  }, [query])

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="text-center max-w-2xl mx-auto"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-cyan-400 text-xs font-semibold mb-3">
          <HelpCircle size={13} /> Help Center
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          How can we help you?
        </h1>
        <p className="text-sm text-gray-400 mt-2">
          Search the guides and frequently asked questions, or jump straight into a feature.
        </p>

        <div className="relative mt-5 max-w-lg mx-auto">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpenIndex(0) }}
            placeholder="Search help topics (e.g. XP, roadmap, password, demo)"
            className="input-base pl-10 pr-4 py-3 text-sm"
            aria-label="Search help topics"
          />
        </div>
      </motion.div>

      {/* Quick start banner */}
      <Card className="p-5 bg-gradient-to-r from-cyan-950/25 via-card to-purple-950/20 border-cyan-500/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
              <Rocket size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">New here? Start with these three steps</h2>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                1. Complete onboarding · 2. Review your Career Twin and generate a roadmap · 3. Pick a daily plan and start earning XP.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link to="/onboarding">
              <Button variant="secondary" size="sm" iconRight={ArrowRight}>Set up profile</Button>
            </Link>
            <Link to="/mentor">
              <Button variant="primary" size="sm" icon={Bot}>Ask AI Mentor</Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Feature guides */}
      <section>
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Feature guides</h2>
            <p className="text-xs text-gray-500 mt-0.5">Open any page with a quick explanation of what it does.</p>
          </div>
          <Badge variant="cyan" size="sm">{filteredGuides.length} guides</Badge>
        </div>
        {filteredGuides.length === 0 ? (
          <Card className="p-6 text-center text-sm text-gray-500">
            No feature guides match “{query.trim()}”.
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredGuides.map((guide, idx) => {
              const Icon = guide.icon
              return (
                <motion.div
                  key={guide.path}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: idx * 0.03 }}
                >
                  <Link
                    to={guide.path}
                    className="group block h-full p-4 rounded-xl bg-white/[0.03] border border-white/[0.07] hover:border-cyan-500/35 hover:bg-white/[0.05] transition-all"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className={`h-9 w-9 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center ${guide.color}`}>
                        <Icon size={16} />
                      </span>
                      <ArrowRight size={14} className="text-gray-600 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h3 className="text-sm font-semibold text-gray-100 group-hover:text-white">{guide.title}</h3>
                    <p className="text-xs text-gray-500 mt-1 leading-relaxed">{guide.description}</p>
                  </Link>
                </motion.div>
              )
            })}
          </div>
        )}
      </section>

      {/* FAQ */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Frequently asked questions</h2>
            <p className="text-xs text-gray-500 mt-0.5">Clear answers about how the app behaves and where your data goes.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => { setCategory(cat); setOpenIndex(0) }}
                aria-pressed={category === cat}
                className={`px-2.5 py-1 rounded-lg text-2xs font-semibold border transition-colors ${
                  category === cat
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                    : 'bg-white/[0.03] border-white/[0.07] text-gray-500 hover:text-gray-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredFaqs.length === 0 ? (
            <Card className="p-6 text-center text-sm text-gray-500">
              No questions match your search. Try another keyword or ask the AI Mentor.
            </Card>
          ) : (
            filteredFaqs.map((item, idx) => {
              const isOpen = openIndex === idx
              return (
                <Card key={item.q} className="overflow-hidden p-0">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-white/[0.02] transition-colors"
                  >
                    <span className="flex items-start gap-3 min-w-0">
                      <MessageSquare size={15} className="text-cyan-400 shrink-0 mt-0.5" />
                      <span>
                        <span className="block text-2xs uppercase tracking-wider text-gray-600 font-semibold">{item.category}</span>
                        <span className="block text-sm font-semibold text-gray-100 mt-0.5">{item.q}</span>
                      </span>
                    </span>
                    <ChevronDown
                      size={16}
                      className={`text-gray-500 shrink-0 transition-transform ${isOpen ? 'rotate-180 text-cyan-400' : ''}`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 pl-[3.25rem] text-xs sm:text-sm text-gray-400 leading-relaxed border-t border-white/[0.05] pt-3">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              )
            })
          )}
        </div>
      </section>

      {/* Still need help */}
      <Card className="p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="h-9 w-9 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-300 shrink-0">
              <ShieldCheck size={17} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Still stuck?</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Ask the AI Mentor with your question, or check Settings to review your account and data options.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/settings">
              <Button variant="secondary" size="sm" icon={Settings}>Open Settings</Button>
            </Link>
            <Link to="/mentor">
              <Button variant="primary" size="sm" icon={Bot}>Ask AI Mentor</Button>
            </Link>
          </div>
        </div>
      </Card>
    </div>
  )
}
