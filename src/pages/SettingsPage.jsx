import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Bell, Shield, Palette, User, Link2, Download, Trash2,
  CheckCircle2, AlertCircle, Eye, EyeOff,
} from 'lucide-react'
import Card from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import Modal from '../components/ui/Modal'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'
import Textarea from '../components/ui/Textarea'
import { useAuth } from '../context/AuthContext'
import { authAPI, profileAPI } from '../services/api'

const NOTIF_KEY = 'acc_notification_prefs'
const VISIBILITY_KEY = 'acc_profile_visibility'
const ACCENT_KEY = 'acc_accent_color'
const DEMO_SETTINGS_KEY = 'acc_demo_settings'

const ACCENTS = [
  { id: 'cyan', label: 'Cyan', color: '#22d3ee', soft: 'rgba(34,211,238,0.2)' },
  { id: 'purple', label: 'Purple', color: '#a78bfa', soft: 'rgba(167,139,250,0.2)' },
  { id: 'blue', label: 'Blue', color: '#60a5fa', soft: 'rgba(96,165,250,0.2)' },
]

const VISIBILITY_OPTIONS = [
  { value: 'private', label: 'Private — only visible to you' },
  { value: 'recruiters', label: 'Recruiters — visible to verified recruiters' },
  { value: 'public', label: 'Public — anyone with your profile link' },
]

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback
  } catch (_) {
    return fallback
  }
}

function applyAccent(id) {
  const accent = ACCENTS.find((a) => a.id === id) || ACCENTS[0]
  document.documentElement.style.setProperty('--accent-color', accent.color)
  document.documentElement.style.setProperty('--accent-color-soft', accent.soft)
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'bg-cyan-500/80 border-cyan-400'
          : 'bg-gray-800 border-gray-700'
      }`}
    >
      <span
        className="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform"
        style={{ transform: checked ? 'translateX(22px)' : 'translateX(4px)' }}
      />
    </button>
  )
}

export default function SettingsPage() {
  const navigate = useNavigate()
  const { user, demoMode, logout, updateUser, getOnboardingData, saveOnboardingData } = useAuth()

  const [modal, setModal] = useState(null) // 'personal' | 'password' | 'connected' | 'delete'
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Persisted preferences
  const [notifications, setNotifications] = useState(() => readJSON(NOTIF_KEY, {
    email: true,
    push: false,
    weekly: true,
  }))
  const [visibility, setVisibility] = useState(() => localStorage.getItem(VISIBILITY_KEY) || 'private')
  const [accent, setAccent] = useState(() => localStorage.getItem(ACCENT_KEY) || 'cyan')

  // Profile-derived fields (for personal / connected modals)
  const [profile, setProfile] = useState(() => {
    const onboarding = getOnboardingData()
    return {
      bio: onboarding.bio || '',
      github: onboarding.github || '',
      linkedin: onboarding.linkedin || '',
      portfolio: onboarding.portfolio || '',
    }
  })

  // Forms
  const [personalForm, setPersonalForm] = useState({ name: '', email: '', bio: '' })
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' })
  const [showPasswords, setShowPasswords] = useState(false)
  const [connectedForm, setConnectedForm] = useState({ github: '', linkedin: '', portfolio: '' })
  const [deleteConfirm, setDeleteConfirm] = useState('')

  useEffect(() => {
    applyAccent(accent)
  }, [accent])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (demoMode) {
        const saved = readJSON(DEMO_SETTINGS_KEY, {})
        if (!cancelled && Object.keys(saved).length) setProfile((p) => ({ ...p, ...saved }))
        return
      }
      try {
        const res = await profileAPI.get()
        if (cancelled) return
        const p = res?.profile || {}
        setProfile((prev) => ({
          bio: p.bio || prev.bio || '',
          github: p.github || prev.github || '',
          linkedin: p.linkedin || prev.linkedin || '',
          portfolio: p.portfolio || prev.portfolio || '',
        }))
      } catch (_) {
        // Keep onboarding fallbacks
      }
    })()
    return () => { cancelled = true }
  }, [demoMode])

  const flash = useCallback((message) => {
    setError('')
    setNotice(message)
    setTimeout(() => setNotice(''), 3500)
  }, [])

  const updateNotification = (key, value) => {
    setNotifications((prev) => {
      const next = { ...prev, [key]: value }
      localStorage.setItem(NOTIF_KEY, JSON.stringify(next))
      return next
    })
  }

  const handleVisibility = (value) => {
    setVisibility(value)
    localStorage.setItem(VISIBILITY_KEY, value)
    flash('Profile visibility updated.')
  }

  const handleAccent = (id) => {
    setAccent(id)
    localStorage.setItem(ACCENT_KEY, id)
    applyAccent(id)
    flash('Accent color updated.')
  }

  /* ── Open modals ── */
  const openPersonal = () => {
    setPersonalForm({ name: user?.name || '', email: user?.email || '', bio: profile.bio || '' })
    setError('')
    setModal('personal')
  }
  const openPassword = () => {
    setPasswordForm({ current: '', next: '', confirm: '' })
    setShowPasswords(false)
    setError('')
    setModal('password')
  }
  const openConnected = () => {
    setConnectedForm({
      github: profile.github || '',
      linkedin: profile.linkedin || '',
      portfolio: profile.portfolio || '',
    })
    setError('')
    setModal('connected')
  }
  const openDelete = () => {
    setDeleteConfirm('')
    setError('')
    setModal('delete')
  }
  const closeModal = () => { if (!saving) setModal(null) }

  /* ── Handlers ── */
  const handleSavePersonal = async (e) => {
    e?.preventDefault?.()
    if (saving) return
    const name = personalForm.name.trim()
    const email = personalForm.email.trim().toLowerCase()
    const bio = personalForm.bio.trim()
    if (name.length < 2) { setError('Name must be at least 2 characters.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Please enter a valid email address.'); return }
    setSaving(true)
    setError('')
    try {
      if (demoMode) {
        updateUser({ name, email })
        const saved = readJSON(DEMO_SETTINGS_KEY, {})
        localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify({ ...saved, bio }))
        setProfile((p) => ({ ...p, bio }))
        saveOnboardingData({ name, bio })
      } else {
        const accountPayload = {}
        if (name !== user?.name) accountPayload.name = name
        if (email !== user?.email) accountPayload.email = email
        const tasks = []
        if (Object.keys(accountPayload).length) tasks.push(authAPI.updateMe(accountPayload))
        tasks.push(profileAPI.update({ bio }))
        const results = await Promise.all(tasks)
        const meRes = results.find((r) => r?.user)
        updateUser({
          ...(meRes?.user || {}),
          ...(accountPayload.name ? { name } : {}),
          ...(accountPayload.email ? { email } : {}),
        })
        setProfile((p) => ({ ...p, bio }))
        saveOnboardingData({ name, bio })
      }
      setModal(null)
      flash('Personal information updated.')
    } catch (err) {
      setError(err?.message || 'Could not update your information.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e?.preventDefault?.()
    if (saving) return
    const { current, next, confirm } = passwordForm
    if (!current || !next || !confirm) { setError('Please fill in all password fields.'); return }
    if (next.length < 6) { setError('New password must be at least 6 characters.'); return }
    if (next !== confirm) { setError('New password and confirmation do not match.'); return }
    if (demoMode) {
      setError('Password changes are disabled in demo mode. Sign in with a real account to manage your password.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await authAPI.changePassword(current, next)
      setModal(null)
      flash('Password updated successfully.')
    } catch (err) {
      setError(err?.message || 'Could not update password.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveConnected = async (e) => {
    e?.preventDefault?.()
    if (saving) return
    const payload = {
      github: connectedForm.github.trim(),
      linkedin: connectedForm.linkedin.trim(),
      portfolio: connectedForm.portfolio.trim(),
    }
    setSaving(true)
    setError('')
    try {
      if (demoMode) {
        const saved = readJSON(DEMO_SETTINGS_KEY, {})
        localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify({ ...saved, ...payload }))
      } else {
        await profileAPI.update(payload)
      }
      setProfile((p) => ({ ...p, ...payload }))
      saveOnboardingData(payload)
      setModal(null)
      flash('Connected accounts updated.')
    } catch (err) {
      setError(err?.message || 'Could not update links.')
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async () => {
    setError('')
    try {
      let payload
      if (demoMode) {
        const localData = {}
        for (let i = 0; i < localStorage.length; i += 1) {
          const key = localStorage.key(i)
          if (key && key.startsWith('acc_')) {
            localData[key] = localStorage.getItem(key)
          }
        }
        payload = {
          exportedAt: new Date().toISOString(),
          demo: true,
          user: { name: user?.name, email: user?.email },
          localStorage: localData,
        }
      } else {
        payload = await authAPI.exportData()
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `career-copilot-export-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      flash('Your data export has been downloaded.')
    } catch (err) {
      setError(err?.message || 'Could not export your data.')
    }
  }

  const handleDeleteAccount = async (e) => {
    e?.preventDefault?.()
    if (saving) return
    if (deleteConfirm.trim().toUpperCase() !== 'DELETE') {
      setError('Type DELETE to confirm account deletion.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (!demoMode) {
        await authAPI.deleteAccount()
      }
      await logout()
      if (demoMode) {
        try { localStorage.clear() } catch (_) {}
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(err?.message || 'Could not delete account. Please try again.')
      setSaving(false)
    }
  }

  const bio = profile.bio

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mb-8"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-white mb-1">Settings</h1>
          {demoMode && <Badge variant="yellow" size="sm">Demo mode</Badge>}
        </div>
        <p className="text-gray-400 text-sm">Manage your account preferences</p>
      </motion.div>

      {notice && (
        <div role="status" className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 size={15} /> {notice}
        </div>
      )}
      {error && !modal && (
        <div role="alert" className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <div className="space-y-5">
        {/* Account */}
        <Card animate>
          <SectionHeader icon={User} title="Account" />
          <div className="divide-y divide-gray-800/70">
            <SettingRow
              label="Personal Information"
              description="Update your name, email and bio"
              onClick={openPersonal}
            />
            <SettingRow
              label="Change Password"
              description={demoMode ? 'Demo mode — use a real account to change passwords' : 'Manage your account security'}
              onClick={openPassword}
            />
            <SettingRow
              label="Connected Accounts"
              description="GitHub, LinkedIn and portfolio links"
              badge={
                [profile.github, profile.linkedin, profile.portfolio].filter(Boolean).length
                  ? `${[profile.github, profile.linkedin, profile.portfolio].filter(Boolean).length} linked`
                  : 'None linked'
              }
              onClick={openConnected}
            />
          </div>
        </Card>

        {/* Notifications */}
        <Card animate delay={0.06}>
          <SectionHeader icon={Bell} title="Notifications" />
          <div className="divide-y divide-gray-800/70">
            <ToggleRow
              label="Email Notifications"
              description="Job matches, career insights and account updates"
              checked={notifications.email}
              onChange={(v) => updateNotification('email', v)}
            />
            <ToggleRow
              label="Push Notifications"
              description="Browser alerts for planner reminders and streaks"
              checked={notifications.push}
              onChange={(v) => updateNotification('push', v)}
            />
            <ToggleRow
              label="Weekly Digest"
              description="Career progress summaries and next-week focus"
              checked={notifications.weekly}
              onChange={(v) => updateNotification('weekly', v)}
            />
          </div>
          <p className="text-2xs text-gray-500 mt-3">
            Preferences are saved on this device. In-app notifications are always shown in the bell menu.
          </p>
        </Card>

        {/* Privacy & Security */}
        <Card animate delay={0.12}>
          <SectionHeader icon={Shield} title="Privacy & Security" />
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
              <div>
                <p className="text-sm font-medium text-gray-200">Profile Visibility</p>
                <p className="text-xs text-gray-500 mt-0.5">Control who can see your career profile</p>
              </div>
              <div className="w-full sm:w-72">
                <Select
                  options={VISIBILITY_OPTIONS}
                  placeholder={null}
                  value={visibility}
                  onChange={(e) => handleVisibility(e.target.value)}
                  aria-label="Profile visibility"
                />
              </div>
            </div>
            <div className="h-px bg-gray-800/70" />
            <SettingRow
              label="Data Export"
              description="Download your profile, skills, roadmap, planner and analyses as JSON"
              icon={Download}
              onClick={handleExport}
            />
            <div className="h-px bg-gray-800/70" />
            <SettingRow
              label="Delete Account"
              description={
                demoMode
                  ? 'Clears this demo session data from your browser'
                  : 'Permanently remove your account and all associated data'
              }
              icon={Trash2}
              danger
              onClick={openDelete}
            />
          </div>
        </Card>

        {/* Appearance */}
        <Card animate delay={0.18}>
          <SectionHeader icon={Palette} title="Appearance" />
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-gray-200">Theme</p>
                <p className="text-xs text-gray-500 mt-0.5">Dark theme is currently the only available theme</p>
              </div>
              <Badge variant="default" size="sm">Dark</Badge>
            </div>
            <div className="h-px bg-gray-800/70" />
            <div>
              <p className="text-sm font-medium text-gray-200">Accent Color</p>
              <p className="text-xs text-gray-500 mt-0.5 mb-3">Used for focus highlights across inputs and controls</p>
              <div className="flex flex-wrap gap-2.5">
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleAccent(a.id)}
                    aria-pressed={accent === a.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                      accent === a.id
                        ? 'border-cyan-400/60 bg-white/[0.06] text-white'
                        : 'border-gray-700/70 text-gray-400 hover:border-gray-600 hover:text-gray-200'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: a.color }} />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="mt-6 text-center text-xs text-gray-600">
        AI Career Copilot v1.0.0 · Phase 1 Foundation
      </div>

      {/* Personal Info Modal */}
      <Modal
        isOpen={modal === 'personal'}
        onClose={closeModal}
        title="Personal Information"
        description="Update your account name, email and bio."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={closeModal} disabled={saving}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleSavePersonal} disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleSavePersonal} className="space-y-4">
          {error && <ModalError message={error} />}
          <Input
            label="Full Name"
            value={personalForm.name}
            onChange={(e) => setPersonalForm((p) => ({ ...p, name: e.target.value }))}
            autoFocus
          />
          <Input
            label="Email Address"
            type="email"
            value={personalForm.email}
            onChange={(e) => setPersonalForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Textarea
            label="Bio"
            rows={3}
            placeholder="A short summary shown on your profile"
            value={personalForm.bio}
            onChange={(e) => setPersonalForm((p) => ({ ...p, bio: e.target.value }))}
          />
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      {/* Password Modal */}
      <Modal
        isOpen={modal === 'password'}
        onClose={closeModal}
        title="Change Password"
        description={demoMode ? 'Demo sessions do not have a backend password.' : 'Enter your current password and choose a new one.'}
        size="md"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={closeModal} disabled={saving}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleChangePassword} disabled={saving}>
              {saving ? 'Updating…' : 'Update Password'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          {error && <ModalError message={error} />}
          <Input
            label="Current Password"
            type={showPasswords ? 'text' : 'password'}
            value={passwordForm.current}
            onChange={(e) => setPasswordForm((p) => ({ ...p, current: e.target.value }))}
            autoFocus
          />
          <Input
            label="New Password"
            type={showPasswords ? 'text' : 'password'}
            value={passwordForm.next}
            onChange={(e) => setPasswordForm((p) => ({ ...p, next: e.target.value }))}
            hint="At least 6 characters"
          />
          <Input
            label="Confirm New Password"
            type={showPasswords ? 'text' : 'password'}
            value={passwordForm.confirm}
            onChange={(e) => setPasswordForm((p) => ({ ...p, confirm: e.target.value }))}
          />
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="text-xs text-gray-400 hover:text-cyan-300 inline-flex items-center gap-1.5"
          >
            {showPasswords ? <EyeOff size={13} /> : <Eye size={13} />}
            {showPasswords ? 'Hide passwords' : 'Show passwords'}
          </button>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      {/* Connected Accounts Modal */}
      <Modal
        isOpen={modal === 'connected'}
        onClose={closeModal}
        title="Connected Accounts"
        description="Link your GitHub, LinkedIn and portfolio so they appear on your profile."
        size="lg"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={closeModal} disabled={saving}>Cancel</Button>
            <Button variant="primary" size="sm" onClick={handleSaveConnected} disabled={saving}>
              {saving ? 'Saving…' : 'Save Links'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleSaveConnected} className="space-y-4">
          {error && <ModalError message={error} />}
          <Input
            label="GitHub URL"
            placeholder="https://github.com/username"
            value={connectedForm.github}
            onChange={(e) => setConnectedForm((p) => ({ ...p, github: e.target.value }))}
            autoFocus
          />
          <Input
            label="LinkedIn URL"
            placeholder="https://linkedin.com/in/username"
            value={connectedForm.linkedin}
            onChange={(e) => setConnectedForm((p) => ({ ...p, linkedin: e.target.value }))}
          />
          <Input
            label="Portfolio / Website"
            placeholder="https://yourportfolio.dev"
            value={connectedForm.portfolio}
            onChange={(e) => setConnectedForm((p) => ({ ...p, portfolio: e.target.value }))}
          />
          <p className="text-2xs text-gray-500 flex items-center gap-1.5">
            <Link2 size={12} /> Links are stored on your profile and shown as clickable badges.
          </p>
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        isOpen={modal === 'delete'}
        onClose={closeModal}
        title="Delete Account"
        description={
          demoMode
            ? 'This clears your demo session and local demo data from this browser.'
            : 'This permanently deletes your account, profile, skills, roadmaps and analyses. This cannot be undone.'
        }
        size="md"
        footer={(
          <>
            <Button variant="ghost" size="sm" onClick={closeModal} disabled={saving}>Cancel</Button>
            <Button variant="danger" size="sm" onClick={handleDeleteAccount} disabled={saving || deleteConfirm.trim().toUpperCase() !== 'DELETE'}>
              {saving ? 'Deleting…' : 'Delete Permanently'}
            </Button>
          </>
        )}
      >
        <form onSubmit={handleDeleteAccount} className="space-y-3">
          {error && <ModalError message={error} />}
          <p className="text-xs text-gray-400">
            Type <span className="font-mono font-bold text-red-400">DELETE</span> to confirm.
          </p>
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="DELETE"
            autoFocus
          />
          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </Modal>
    </div>
  )
}

function SectionHeader({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-card-border">
      <Icon size={16} className="text-cyan-400" />
      <h2 className="text-sm font-semibold text-gray-200">{title}</h2>
    </div>
  )
}

function SettingRow({ label, description, badge, icon: Icon, danger = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between gap-3 p-3 rounded-xl hover:bg-gray-800/60 transition-colors group text-left"
    >
      <div className="flex items-center gap-3 min-w-0">
        {Icon && <Icon size={15} className={danger ? 'text-red-400 shrink-0' : 'text-gray-500 shrink-0'} />}
        <div className="min-w-0">
          <p className={`text-sm font-medium ${danger ? 'text-red-400' : 'text-gray-200'}`}>{label}</p>
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {badge && <Badge variant="default" size="sm">{badge}</Badge>}
        <span className="text-2xs text-cyan-500/70 group-hover:text-cyan-300 transition-colors">
          {label === 'Data Export' ? 'Download' : label === 'Delete Account' ? 'Delete' : 'Edit'}
        </span>
      </div>
    </button>
  )
}

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div>
        <p className="text-sm font-medium text-gray-200">{label}</p>
        <p className="text-xs text-gray-500 mt-0.5">{description}</p>
      </div>
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

function ModalError({ message }) {
  return (
    <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
      <AlertCircle size={14} className="shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  )
}
