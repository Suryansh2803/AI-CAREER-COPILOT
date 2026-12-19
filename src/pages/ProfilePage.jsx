import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Mail, MapPin, Briefcase, Edit3, Plus, Trash2, FileText, CheckCircle2,
  AlertCircle, Target, GraduationCap, Globe, ExternalLink,
  RefreshCw, Award,
} from 'lucide-react'

function GithubIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
    </svg>
  )
}

function LinkedinIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}
import Card from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import Avatar from '../components/ui/Avatar'
import ProgressBar from '../components/ui/ProgressBar'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Textarea from '../components/ui/Textarea'
import { useAuth } from '../context/AuthContext'
import { authAPI, profileAPI, skillsAPI, progressAPI, resumeAPI } from '../services/api'

const CATEGORY_OPTIONS = [
  'DSA', 'Development', 'Projects', 'CS Fundamentals', 'Resume', 'Communication', 'Other',
].map((c) => ({ value: c, label: c }))

const PRIORITY_OPTIONS = ['Critical', 'High', 'Medium', 'Low'].map((p) => ({ value: p, label: p }))

const YEAR_OPTIONS = [
  { value: '1st Year', label: '1st Year' },
  { value: '2nd Year', label: '2nd Year' },
  { value: '3rd Year', label: '3rd Year' },
  { value: '4th Year', label: '4th Year' },
  { value: 'Graduate / Alumni', label: 'Graduate / Alumni' },
]

const DEMO_PROFILE_KEY = 'acc_demo_profile'
const DEMO_SKILLS_KEY = 'acc_demo_skills'

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (_) {
    return fallback
  }
}

function makeDemoSkills(names = []) {
  const source = names.length ? names : ['React.js', 'JavaScript', 'Python', 'Node.js', 'SQL']
  return source.map((name, i) => ({
    _id: `demo-skill-${i}-${name}`,
    name,
    category: 'Development',
    level: 60,
    priority: 'Medium',
    isGap: false,
  }))
}

function normalizeUrl(url) {
  if (!url) return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

export default function ProfilePage() {
  const { user, demoMode, getOnboardingData, saveOnboardingData, updateUser, refreshUser } = useAuth()
  const onboarding = getOnboardingData()

  const [profile, setProfile] = useState({})
  const [skills, setSkills] = useState([])
  const [progress, setProgress] = useState(null)
  const [resumes, setResumes] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  // Edit profile modal
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [profileForm, setProfileForm] = useState({})
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileFormError, setProfileFormError] = useState('')

  // Add/edit skill modal
  const [skillModalOpen, setSkillModalOpen] = useState(false)
  const [editingSkill, setEditingSkill] = useState(null)
  const [skillForm, setSkillForm] = useState({ name: '', category: 'Development', level: 50, priority: 'Medium' })
  const [skillSaving, setSkillSaving] = useState(false)
  const [skillFormError, setSkillFormError] = useState('')
  const [deletingSkillId, setDeletingSkillId] = useState(null)
  const [notice, setNotice] = useState('')

  const loadAll = useCallback(async () => {
    setLoadError('')
    setLoading(true)
    const localOnboarding = getOnboardingData()

    if (demoMode) {
      const savedProfile = readLocal(DEMO_PROFILE_KEY, {})
      setProfile({
        targetRole: localOnboarding.targetRole || '',
        targetCompany: localOnboarding.targetCompany || '',
        currentYear: localOnboarding.currentYear || localOnboarding.year || '',
        college: localOnboarding.college || '',
        branch: localOnboarding.branch || '',
        location: localOnboarding.location || '',
        bio: localOnboarding.bio || '',
        github: localOnboarding.github || '',
        linkedin: localOnboarding.linkedin || '',
        portfolio: localOnboarding.portfolio || '',
        ...savedProfile,
      })
      const savedSkills = readLocal(DEMO_SKILLS_KEY, null)
      if (Array.isArray(savedSkills)) {
        setSkills(savedSkills)
      } else {
        const seeded = makeDemoSkills(localOnboarding.skills || [])
        setSkills(seeded)
        localStorage.setItem(DEMO_SKILLS_KEY, JSON.stringify(seeded))
      }
      setProgress(readLocal('acc_demo_progress', { totalXP: 0, level: 1, streak: { current: 0, longest: 0 } }))
      setResumes([])
      setLoading(false)
      return
    }

    try {
      const [pRes, sRes, progRes, resumeRes] = await Promise.all([
        profileAPI.get().catch((e) => { throw e }),
        skillsAPI.getAll().catch(() => ({ skills: [] })),
        progressAPI.get().catch(() => null),
        resumeAPI.getHistory().catch(() => ({ resumes: [] })),
      ])
      const p = pRes?.profile || {}
      setProfile({
        targetRole: p.targetRole || localOnboarding.targetRole || '',
        ...p,
        targetCompany: p.targetCompany || localOnboarding.targetCompany || '',
        currentYear: p.currentYear || localOnboarding.currentYear || localOnboarding.year || '',
        college: p.college || localOnboarding.college || '',
        branch: p.branch || localOnboarding.branch || '',
      })
      setSkills(sRes?.skills || [])
      setProgress(progRes?.progress || null)
      setResumes(resumeRes?.resumes || [])
    } catch (err) {
      setLoadError(err?.message || 'Could not load your profile. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [demoMode, getOnboardingData])

  useEffect(() => { loadAll() }, [loadAll])

  const userName = user?.name || onboarding.name || 'Student'
  const userEmail = user?.email || ''
  const targetRole = profile.targetRole || onboarding.targetRole || 'Not set'
  const location = profile.location || onboarding.location || 'Not set'
  const targetCompany = profile.targetCompany || onboarding.targetCompany || ''
  const targetPackage = onboarding.targetPackage || ''
  const resumeFileName = onboarding.resumeFileName || ''

  const completeness = useMemo(() => {
    const items = [
      { label: 'Basic Info', done: Boolean(userName && userEmail && (profile.college || onboarding.college)) },
      { label: 'Education', done: Boolean((profile.branch || onboarding.branch) && (profile.currentYear || onboarding.year)) },
      { label: 'Career Goals', done: Boolean(profile.targetRole || onboarding.targetRole) && Boolean(targetCompany) },
      { label: 'Skills', done: skills.length > 0 },
      { label: 'Resume', done: resumes.length > 0 || Boolean(resumeFileName) },
      {
        label: 'Projects',
        done: Array.isArray(onboarding.projects) && onboarding.projects.some((p) => p?.name?.trim()),
      },
    ]
    const done = items.filter((i) => i.done).length
    return { items, percent: Math.round((done / items.length) * 100) }
  }, [profile, onboarding, userName, userEmail, targetCompany, skills.length, resumes.length, resumeFileName])

  const profileFields = [
    { label: 'Email', value: userEmail || 'Not set', icon: Mail },
    { label: 'Location', value: location, icon: MapPin },
    { label: 'Target Role', value: targetRole, icon: Briefcase },
    ...(targetCompany ? [{ label: 'Target Company', value: targetCompany, icon: Target }] : []),
    ...(profile.college || onboarding.college
      ? [{
          label: 'Education',
          value: [profile.college || onboarding.college, profile.branch || onboarding.branch, profile.currentYear || onboarding.year]
            .filter(Boolean).join(' · '),
          icon: GraduationCap,
        }]
      : []),
  ]

  const linkItems = [
    { key: 'github', label: 'GitHub', value: profile.github || onboarding.github, icon: GithubIcon },
    { key: 'linkedin', label: 'LinkedIn', value: profile.linkedin || onboarding.linkedin, icon: LinkedinIcon },
    { key: 'portfolio', label: 'Portfolio', value: profile.portfolio || onboarding.portfolio, icon: Globe },
  ].filter((l) => l.value)

  /* ── Edit profile ── */
  const openProfileModal = () => {
    setProfileForm({
      name: userName,
      targetRole: profile.targetRole || onboarding.targetRole || '',
      targetCompany: targetCompany || '',
      currentYear: profile.currentYear || onboarding.currentYear || onboarding.year || '',
      college: profile.college || onboarding.college || '',
      branch: profile.branch || onboarding.branch || '',
      location: profile.location || '',
      bio: profile.bio || '',
      github: profile.github || '',
      linkedin: profile.linkedin || '',
      portfolio: profile.portfolio || '',
    })
    setProfileFormError('')
    setProfileModalOpen(true)
  }

  const handleSaveProfile = async (e) => {
    e?.preventDefault?.()
    if (profileSaving) return
    const trimmedName = String(profileForm.name || '').trim()
    if (trimmedName.length < 2) {
      setProfileFormError('Name must be at least 2 characters.')
      return
    }
    setProfileSaving(true)
    setProfileFormError('')

    const profilePayload = {
      targetRole: String(profileForm.targetRole || '').trim(),
      targetCompany: String(profileForm.targetCompany || '').trim(),
      currentYear: String(profileForm.currentYear || '').trim(),
      college: String(profileForm.college || '').trim(),
      branch: String(profileForm.branch || '').trim(),
      location: String(profileForm.location || '').trim(),
      bio: String(profileForm.bio || '').trim(),
      github: String(profileForm.github || '').trim(),
      linkedin: String(profileForm.linkedin || '').trim(),
      portfolio: String(profileForm.portfolio || '').trim(),
    }

    try {
      if (demoMode) {
        const saved = { ...readLocal(DEMO_PROFILE_KEY, {}), ...profilePayload }
        localStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(saved))
        updateUser({ name: trimmedName })
        saveOnboardingData({
          name: trimmedName,
          targetRole: profilePayload.targetRole,
          targetCompany: profilePayload.targetCompany,
          year: profilePayload.currentYear,
          currentYear: profilePayload.currentYear,
          college: profilePayload.college,
          branch: profilePayload.branch,
          ...profilePayload,
        })
      } else {
        const tasks = [
          profileAPI.update(profilePayload),
          trimmedName !== user?.name ? authAPI.updateMe({ name: trimmedName }) : Promise.resolve(null),
        ]
        const [pRes, meRes] = await Promise.all(tasks)
        setProfile((prev) => ({ ...prev, ...(pRes?.profile || profilePayload) }))
        if (meRes?.user) {
          updateUser({ name: meRes.user.name })
        } else if (trimmedName !== user?.name) {
          updateUser({ name: trimmedName })
        }
        saveOnboardingData({
          name: trimmedName,
          targetRole: profilePayload.targetRole,
          targetCompany: profilePayload.targetCompany,
          year: profilePayload.currentYear,
          currentYear: profilePayload.currentYear,
          college: profilePayload.college,
          branch: profilePayload.branch,
          github: profilePayload.github,
          linkedin: profilePayload.linkedin,
          portfolio: profilePayload.portfolio,
        })
      }
      setProfileModalOpen(false)
      setNotice('Profile updated successfully.')
      setTimeout(() => setNotice(''), 3500)
    } catch (err) {
      setProfileFormError(err?.message || 'Could not save profile. Please try again.')
    } finally {
      setProfileSaving(false)
    }
  }

  /* ── Skills CRUD ── */
  const openAddSkill = () => {
    setEditingSkill(null)
    setSkillForm({ name: '', category: 'Development', level: 50, priority: 'Medium' })
    setSkillFormError('')
    setSkillModalOpen(true)
  }

  const openEditSkill = (skill) => {
    setEditingSkill(skill)
    setSkillForm({
      name: skill.name || '',
      category: skill.category || 'Development',
      level: Number(skill.level) || 0,
      priority: skill.priority || 'Medium',
    })
    setSkillFormError('')
    setSkillModalOpen(true)
  }

  const persistDemoSkills = (next) => {
    setSkills(next)
    localStorage.setItem(DEMO_SKILLS_KEY, JSON.stringify(next))
  }

  const handleSaveSkill = async (e) => {
    e?.preventDefault?.()
    if (skillSaving) return
    const name = String(skillForm.name || '').trim()
    if (!name) {
      setSkillFormError('Skill name is required.')
      return
    }
    const level = Math.max(0, Math.min(100, Math.round(Number(skillForm.level) || 0)))
    const payload = { name, category: skillForm.category, level, priority: skillForm.priority }
    setSkillSaving(true)
    setSkillFormError('')
    let nextNames = []
    try {
      if (demoMode) {
        let nextSkills
        if (editingSkill) {
          nextSkills = skills.map((s) => (s._id === editingSkill._id ? { ...s, ...payload } : s))
        } else {
          if (skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
            throw new Error('This skill is already in your profile.')
          }
          nextSkills = [...skills, { _id: `demo-skill-${Date.now()}`, ...payload, isGap: false }]
        }
        persistDemoSkills(nextSkills)
        nextNames = nextSkills.map((s) => s.name)
      } else if (editingSkill) {
        const res = await skillsAPI.update(editingSkill._id, payload)
        const nextSkills = skills.map((s) => (s._id === editingSkill._id ? (res.skill || { ...s, ...payload }) : s))
        setSkills(nextSkills)
        nextNames = nextSkills.map((s) => s.name)
      } else {
        const res = await skillsAPI.add(payload)
        const nextSkills = [...skills, res.skill]
        setSkills(nextSkills)
        nextNames = nextSkills.map((s) => s.name)
      }
      saveOnboardingData({ skills: nextNames })
      setSkillModalOpen(false)
      setNotice(editingSkill ? 'Skill updated.' : 'Skill added.')
      setTimeout(() => setNotice(''), 3000)
    } catch (err) {
      setSkillFormError(err?.message || 'Could not save skill. Please try again.')
    } finally {
      setSkillSaving(false)
    }
  }

  const handleDeleteSkill = async (skill) => {
    setDeletingSkillId(skill._id)
    setSkillFormError('')
    try {
      const nextSkills = skills.filter((s) => s._id !== skill._id)
      if (demoMode) {
        persistDemoSkills(nextSkills)
      } else {
        await skillsAPI.remove(skill._id)
        setSkills(nextSkills)
      }
      saveOnboardingData({ skills: nextSkills.map((s) => s.name) })
      setNotice(`Removed ${skill.name}.`)
      setTimeout(() => setNotice(''), 3000)
    } catch (err) {
      setNotice('')
      setLoadError(err?.message || 'Could not remove skill. Please try again.')
    } finally {
      setDeletingSkillId(null)
    }
  }

  const handleRefresh = async () => {
    if (!demoMode) await refreshUser()
    await loadAll()
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <motion.h1
          className="text-2xl font-bold text-white"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          My Profile
        </motion.h1>
        <div className="flex items-center gap-2">
          {demoMode && <Badge variant="yellow" size="sm">Demo mode · saved locally</Badge>}
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={handleRefresh} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}
      {loadError && (
        <div role="alert" className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} /> {loadError}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        {/* Profile card */}
        <Card animate className="lg:col-span-1 text-center">
          <div className="relative inline-block mb-4">
            <Avatar name={userName} size="xl" status="online" />
            <button
              type="button"
              onClick={openProfileModal}
              title="Edit profile"
              aria-label="Edit profile"
              className="absolute -bottom-1 -right-1 h-7 w-7 bg-cyan-500 hover:bg-cyan-400 rounded-full flex items-center justify-center transition-colors shadow-glow-cyan"
            >
              <Edit3 size={13} className="text-bg-primary" />
            </button>
          </div>

          <h2 className="text-lg font-bold text-white">{userName}</h2>
          <p className="text-sm text-gray-400 mb-3">
            {[profile.branch || onboarding.branch, profile.currentYear || onboarding.year].filter(Boolean).join(' · ') || 'Student'}
            {profile.targetRole || onboarding.targetRole ? ` · Aspiring ${profile.targetRole || onboarding.targetRole}` : ''}
          </p>

          <div className="flex justify-center gap-2 mb-5 flex-wrap">
            {(user?.plan || (demoMode ? 'Demo' : 'Free')) && (
              <Badge variant="cyan" dot>{user?.plan || (demoMode ? 'Demo' : 'Free')} Member</Badge>
            )}
            {progress ? (
              <Badge variant="purple">Level {progress.level || 1}</Badge>
            ) : (
              <Badge variant="purple">Active</Badge>
            )}
          </div>

          <div className="space-y-2.5 text-left">
            {profileFields.map((f) => (
              <div key={f.label} className="flex items-center gap-3">
                <f.icon size={14} className="text-gray-500 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-2xs text-gray-600">{f.label}</p>
                  <p className="text-xs text-gray-300 break-words">{f.value}</p>
                </div>
              </div>
            ))}
          </div>

          {linkItems.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 mt-4">
              {linkItems.map((l) => (
                <a
                  key={l.key}
                  href={normalizeUrl(l.value)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1.5 text-2xs px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/10 text-gray-300 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors"
                >
                  <l.icon size={12} /> {l.label} <ExternalLink size={10} />
                </a>
              ))}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            icon={Edit3}
            fullWidth
            className="mt-5"
            onClick={openProfileModal}
          >
            Edit Profile
          </Button>
        </Card>

        {/* Details */}
        <div className="lg:col-span-2 space-y-5">
          {/* Profile completion */}
          <Card animate delay={0.1}>
            <Card.Header>
              <div className="flex items-center justify-between">
                <div>
                  <Card.Title>Profile Completeness</Card.Title>
                  <Card.Description>Complete your profile for better AI recommendations</Card.Description>
                </div>
                <span className="text-2xl font-bold gradient-text">{completeness.percent}%</span>
              </div>
            </Card.Header>
            <ProgressBar value={completeness.percent} variant="gradient" size="md" />
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {completeness.items.map((item) => (
                <div key={item.label} className={`flex items-center gap-2 ${item.done ? 'text-gray-300' : 'text-gray-500'}`}>
                  <div className={`h-1.5 w-1.5 rounded-full ${item.done ? 'bg-emerald-400' : 'bg-gray-700'}`} />
                  {item.label}
                </div>
              ))}
            </div>
          </Card>

          {/* Skills */}
          <Card animate delay={0.15}>
            <Card.Header>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <Card.Title>Skills</Card.Title>
                  <Card.Description>{skills.length} skill{skills.length === 1 ? '' : 's'} tracked in your profile</Card.Description>
                </div>
                <Button variant="outline" size="xs" icon={Plus} onClick={openAddSkill}>
                  Add Skill
                </Button>
              </div>
            </Card.Header>

            {loading ? (
              <p className="text-xs text-gray-500 py-3">Loading skills…</p>
            ) : skills.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-gray-700 rounded-xl">
                <Award size={22} className="mx-auto text-gray-600 mb-2" />
                <p className="text-sm text-gray-400">No skills yet</p>
                <p className="text-xs text-gray-500 mb-3">Add skills so job matching, roadmaps and mentors know your stack.</p>
                <Button variant="primary" size="sm" icon={Plus} onClick={openAddSkill}>Add your first skill</Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {skills.map((skill) => (
                  <div
                    key={skill._id || skill.name}
                    className="p-3 rounded-xl bg-bg-secondary/50 border border-gray-800 flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2 mb-1.5">
                        <span className="text-sm font-semibold text-white truncate">{skill.name}</span>
                        <Badge variant="cyan" size="sm">{skill.category || 'Other'}</Badge>
                        {skill.isGap && <Badge variant="red" size="sm">Gap</Badge>}
                        {skill.priority && skill.priority !== 'Medium' && (
                          <Badge variant={skill.priority === 'Critical' || skill.priority === 'High' ? 'orange' : 'default'} size="sm">
                            {skill.priority}
                          </Badge>
                        )}
                      </div>
                      <ProgressBar value={Number(skill.level) || 0} size="xs" variant="cyan" />
                    </div>
                    <span className="text-xs font-mono text-cyan-400 w-9 text-right">{Number(skill.level) || 0}%</span>
                    <button
                      type="button"
                      onClick={() => openEditSkill(skill)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-cyan-300 hover:bg-cyan-500/10 transition-colors"
                      title={`Edit ${skill.name}`}
                      aria-label={`Edit ${skill.name}`}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSkill(skill)}
                      disabled={deletingSkillId === skill._id}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-40"
                      title={`Remove ${skill.name}`}
                      aria-label={`Remove ${skill.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* About */}
          <Card animate delay={0.2}>
            <Card.Header>
              <div className="flex items-center justify-between">
                <Card.Title>About</Card.Title>
                <Button variant="ghost" size="xs" icon={Edit3} onClick={openProfileModal}>Edit</Button>
              </div>
            </Card.Header>
            {profile.bio ? (
              <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line">{profile.bio}</p>
            ) : (
              <p className="text-sm text-gray-500 italic">
                No bio yet. Click Edit to tell mentors and recruiters about your goals.
              </p>
            )}
            {(targetPackage || onboarding.goals?.length > 0) && (
              <div className="mt-4 pt-4 border-t border-gray-800 flex flex-wrap gap-2">
                {targetPackage && <Badge variant="indigo" size="sm">Target package: {targetPackage}</Badge>}
                {(onboarding.goals || []).map((g) => (
                  <Badge key={g} variant="default" size="sm">{g}</Badge>
                ))}
              </div>
            )}
          </Card>

          {/* Resumes */}
          <Card animate delay={0.25}>
            <Card.Header>
              <Card.Title>Resume History</Card.Title>
              <Card.Description>
                {resumes.length > 0
                  ? `${resumes.length} analyzed resume${resumes.length === 1 ? '' : 's'}`
                  : resumeFileName
                  ? `Uploaded during onboarding: ${resumeFileName}`
                  : 'No resume analyzed yet'}
              </Card.Description>
            </Card.Header>
            {resumes.length > 0 ? (
              <div className="space-y-2">
                {resumes.slice(0, 5).map((r) => (
                  <div key={r._id} className="flex items-center justify-between p-3 rounded-xl bg-bg-secondary/50 border border-gray-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText size={15} className="text-cyan-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-200 truncate">{r.fileName || 'Resume.pdf'}</p>
                        <p className="text-2xs text-gray-500">
                          {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ''}
                        </p>
                      </div>
                    </div>
                    <Badge variant={(r.atsScore || 0) >= 80 ? 'green' : (r.atsScore || 0) >= 60 ? 'yellow' : 'red'} size="sm">
                      ATS {r.atsScore ?? '—'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-gray-500">
                Analyze a resume in the Resume Analyzer to track ATS scores here.
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => !profileSaving && setProfileModalOpen(false)}
        title="Edit Profile"
        description="These details personalize your Career Twin, roadmap and mentor answers."
        size="2xl"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={() => setProfileModalOpen(false)} disabled={profileSaving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveProfile} disabled={profileSaving}>
              {profileSaving ? 'Saving…' : 'Save Changes'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          {profileFormError && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle size={14} /> {profileFormError}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              value={profileForm.name || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <Input
              label="Email"
              value={userEmail}
              disabled
              hint="Change your email in Settings → Personal Info"
            />
            <Input
              label="Target Role"
              placeholder="e.g. Frontend Engineer"
              value={profileForm.targetRole || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, targetRole: e.target.value }))}
            />
            <Input
              label="Target Company"
              placeholder="e.g. Google"
              value={profileForm.targetCompany || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, targetCompany: e.target.value }))}
            />
            <Input
              label="College / University"
              value={profileForm.college || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, college: e.target.value }))}
            />
            <Input
              label="Branch / Degree"
              value={profileForm.branch || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, branch: e.target.value }))}
            />
            <Select
              label="Current Year"
              options={YEAR_OPTIONS}
              placeholder="Select year"
              value={profileForm.currentYear || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, currentYear: e.target.value }))}
            />
            <Input
              label="Location"
              placeholder="e.g. Bengaluru, India"
              value={profileForm.location || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, location: e.target.value }))}
            />
          </div>
          <Textarea
            label="Bio"
            rows={3}
            placeholder="Tell mentors about your interests, experience and goals…"
            value={profileForm.bio || ''}
            onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
          />
          <div className="grid sm:grid-cols-3 gap-4">
            <Input
              label="GitHub URL"
              placeholder="https://github.com/username"
              value={profileForm.github || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, github: e.target.value }))}
            />
            <Input
              label="LinkedIn URL"
              placeholder="https://linkedin.com/in/username"
              value={profileForm.linkedin || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, linkedin: e.target.value }))}
            />
            <Input
              label="Portfolio URL"
              placeholder="https://yourportfolio.dev"
              value={profileForm.portfolio || ''}
              onChange={(e) => setProfileForm((p) => ({ ...p, portfolio: e.target.value }))}
            />
          </div>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      {/* Add/Edit Skill Modal */}
      <Modal
        isOpen={skillModalOpen}
        onClose={() => !skillSaving && setSkillModalOpen(false)}
        title={editingSkill ? `Edit ${editingSkill.name}` : 'Add Skill'}
        description="Rate your current confidence so gap analysis is accurate."
        size="md"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={() => setSkillModalOpen(false)} disabled={skillSaving}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveSkill} disabled={skillSaving}>
              {skillSaving ? 'Saving…' : editingSkill ? 'Save Skill' : 'Add Skill'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleSaveSkill} className="space-y-4">
          {skillFormError && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle size={14} /> {skillFormError}
            </div>
          )}
          <Input
            label="Skill Name"
            placeholder="e.g. TypeScript, System Design, DSA"
            value={skillForm.name}
            onChange={(e) => setSkillForm((p) => ({ ...p, name: e.target.value }))}
            autoFocus
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Category"
              options={CATEGORY_OPTIONS}
              value={skillForm.category}
              onChange={(e) => setSkillForm((p) => ({ ...p, category: e.target.value }))}
            />
            <Select
              label="Priority"
              options={PRIORITY_OPTIONS}
              value={skillForm.priority}
              onChange={(e) => setSkillForm((p) => ({ ...p, priority: e.target.value }))}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Current Level: <span className="text-cyan-400 font-bold">{skillForm.level}%</span>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              value={skillForm.level}
              onChange={(e) => setSkillForm((p) => ({ ...p, level: Number(e.target.value) }))}
              className="w-full accent-cyan-400"
            />
          </div>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  )
}
