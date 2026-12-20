/**
 * AuthContext — Authentication state with offline/demo mode support.
 *
 * When the backend (port 5000) is unavailable, the app falls back to
 * a local demo session so the UI is fully explorable without a server.
 */
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authAPI } from '../services/api'
import { mockUser } from '../data/mockData'

export const STORAGE_KEYS = {
  USER:             'acc_user',
  TOKEN:            'acc_token',
  ONBOARDING:       'acc_onboarding',
  ONBOARDING_DONE:  'acc_onboarding_done',
  DEMO_MODE:        'acc_demo_mode',
}

const AuthContext = createContext(null)

// ─── Demo session ─────────────────────────────────────────────
// A synthetic user that works entirely from mock data when the
// backend is offline. Token is a placeholder — never sent to server.
const DEMO_USER = {
  id:    'demo_001',
  name:  mockUser.name,
  email: mockUser.email,
  plan:  'Pro',
  demo:  true,
}
const DEMO_TOKEN = 'demo_offline_token'
const DEMO_CREDENTIALS = { email: 'demo@example.com', password: 'Demo@1234' }

function isBackendError(err) {
  // Status 0 = network / ECONNREFUSED; no status = fetch threw
  return !err.status || err.status === 0
}

function safeParse(value, fallback) {
  try { return JSON.parse(value) } catch (_) { return fallback }
}

const DEMO_SEED_PROFILE = {
  name: 'Suryansh Pandey',
  email: mockUser.email,
  targetRole: 'Software Development Engineer',
  targetCompany: 'Google / Amazon',
  college: 'NIT Allahabad',
  branch: 'Computer Science',
  currentYear: '3rd Year',
  location: 'Prayagraj, India',
  dsaProblems: '250 – 350',
  dsaTopics: ['Arrays & Strings', 'Trees & BST', 'Dynamic Programming', 'Graphs'],
  dsaLevel: 'Intermediate',
  tenthPercent: '92',
  twelfthPercent: '89',
  skills: ['React.js', 'Node.js', 'JavaScript', 'Python', 'SQL', 'C++'],
  projects: [
    {
      name: 'Campus Marketplace',
      description: 'Full-stack marketplace where students buy and sell textbooks with authentication, search and messaging.',
      techStack: 'React, Node.js, MongoDB',
      github: 'https://github.com/suryansh-demo/campus-marketplace',
      liveUrl: 'https://campus-marketplace.demo.app',
    },
    {
      name: 'AI Study Planner',
      description: 'Generates personalized daily study plans from learning goals and tracks completed tasks. Deployed live with a Python service.',
      techStack: 'Python, Flask, PostgreSQL, Gemini',
      github: 'https://github.com/suryansh-demo/ai-study-planner',
      liveUrl: 'https://ai-study-planner.demo.app',
    },
    {
      name: 'Developer Portfolio',
      description: 'Responsive personal portfolio presenting projects, skills and contact details with accessible navigation.',
      techStack: 'HTML, CSS, JavaScript, TailwindCSS',
      github: 'https://github.com/suryansh-demo/portfolio',
      liveUrl: 'https://suryansh.dev',
    },
  ],
  certifications: [
    { name: 'AWS Certified Cloud Practitioner', issuer: 'Amazon Web Services', year: '2025' },
  ],
  resumeFileName: 'Suryansh_Resume.pdf',
  github: 'https://github.com/suryansh-demo',
  linkedin: 'https://linkedin.com/in/suryansh-demo',
  portfolio: 'https://suryansh.dev',
  bio: '3rd year Computer Science student at NIT Allahabad targeting SDE internships.',
}

const DEMO_SEED_SKILLS = [
  { _id: 'demo-skill-react', name: 'React.js', category: 'Development', level: 78, priority: 'High', isGap: false },
  { _id: 'demo-skill-node', name: 'Node.js', category: 'Development', level: 70, priority: 'High', isGap: false },
  { _id: 'demo-skill-js', name: 'JavaScript', category: 'Development', level: 82, priority: 'Medium', isGap: false },
  { _id: 'demo-skill-python', name: 'Python', category: 'CS Fundamentals', level: 74, priority: 'Medium', isGap: false },
  { _id: 'demo-skill-sql', name: 'SQL', category: 'CS Fundamentals', level: 66, priority: 'High', isGap: false },
  { _id: 'demo-skill-cpp', name: 'C++', category: 'DSA', level: 80, priority: 'High', isGap: false },
]

function activateDemoSession(setUser) {
  // Seed sample profile data once so every demo page shows a coherent candidate.
  try {
    if (!localStorage.getItem('acc_demo_profile')) {
      localStorage.setItem('acc_demo_profile', JSON.stringify(DEMO_SEED_PROFILE))
    }
    if (!localStorage.getItem('acc_demo_skills')) {
      localStorage.setItem('acc_demo_skills', JSON.stringify(DEMO_SEED_SKILLS))
    }
    if (!localStorage.getItem(STORAGE_KEYS.ONBOARDING)) {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(DEMO_SEED_PROFILE))
    }
    if (!localStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE)) {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, 'true')
    }
  } catch (_) {
    // Storage may be unavailable — demo pages still have their own fallbacks.
  }
  localStorage.setItem(STORAGE_KEYS.USER,      JSON.stringify(DEMO_USER))
  localStorage.setItem(STORAGE_KEYS.TOKEN,     DEMO_TOKEN)
  localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'true')
  setUser(DEMO_USER)
}

/**
 * Merge server-persisted onboarding data into the local cache so a user
 * signing in on a new device gets their profile context on every page.
 */
function hydrateOnboardingFromUser(user) {
  const serverData =
    user?.onboardingData && typeof user.onboardingData === 'object' && !Array.isArray(user.onboardingData)
      ? user.onboardingData
      : null
  const localData = safeParse(localStorage.getItem(STORAGE_KEYS.ONBOARDING), {}) || {}

  if (serverData && Object.keys(serverData).length > 0) {
    const merged = { ...localData, ...serverData }
    if (user?.name && !merged.name) merged.name = user.name
    localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(merged))
  } else {
    // Fresh user: wipe any leftover local onboarding data so input starts at zero
    localStorage.removeItem(STORAGE_KEYS.ONBOARDING)
    localStorage.removeItem(STORAGE_KEYS.ONBOARDING_DONE)
  }

  if (user?.onboardingCompleted) {
    localStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, 'true')
  } else {
    localStorage.removeItem(STORAGE_KEYS.ONBOARDING_DONE)
  }
}

function clearOnboardingCache() {
  localStorage.removeItem(STORAGE_KEYS.ONBOARDING)
  localStorage.removeItem(STORAGE_KEYS.ONBOARDING_DONE)
}

// ─── Provider ────────────────────────────────────────────────
export function AuthProvider({ children }) {
  const [user,       setUser]       = useState(null)
  const [loading,    setLoading]    = useState(true)
  const [demoMode,   setDemoMode]   = useState(false)
  const [serverDown, setServerDown] = useState(false)

  const persistUser = useCallback((nextUser) => {
    setUser(nextUser)
    if (nextUser) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(nextUser))
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER)
    }
  }, [])

  /* ── Rehydrate session on mount ── */
  useEffect(() => {
    const rehydrate = async () => {
      try {
        const storedUser  = localStorage.getItem(STORAGE_KEYS.USER)
        const storedToken = localStorage.getItem(STORAGE_KEYS.TOKEN)
        const isDemo      = localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true'

        if (storedUser && storedToken) {
          if (isDemo || storedToken === DEMO_TOKEN) {
            // Demo session — restore without hitting backend
            setUser(safeParse(storedUser, DEMO_USER))
            setDemoMode(true)
          } else {
            // Real session — try to verify with backend
            try {
              const data = await authAPI.getMe()
              setUser(data.user)
              localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user))
              hydrateOnboardingFromUser(data.user)
            } catch (err) {
              if (isBackendError(err)) {
                // Backend down — keep cached user and mark server as down
                const cached = safeParse(storedUser, null)
                setUser(cached)
                setServerDown(true)
                hydrateOnboardingFromUser(cached)
              } else {
                // 401 or bad token — clear storage
                localStorage.removeItem(STORAGE_KEYS.USER)
                localStorage.removeItem(STORAGE_KEYS.TOKEN)
              }
            }
          }
        }
      } catch (_) {
        localStorage.removeItem(STORAGE_KEYS.USER)
        localStorage.removeItem(STORAGE_KEYS.TOKEN)
      } finally {
        setLoading(false)
      }
    }

    rehydrate()
  }, [])

  /* ── Login ── */
  const login = useCallback(async (email, password) => {
    // Demo credentials → always work offline
    const isDemoCreds =
      email.toLowerCase().trim() === DEMO_CREDENTIALS.email &&
      password === DEMO_CREDENTIALS.password

    try {
      const data = await authAPI.login(email, password)
      const { token, user: loggedInUser } = data
      localStorage.setItem(STORAGE_KEYS.USER,      JSON.stringify(loggedInUser))
      localStorage.setItem(STORAGE_KEYS.TOKEN,     token)
      localStorage.removeItem(STORAGE_KEYS.DEMO_MODE)
      hydrateOnboardingFromUser(loggedInUser)
      setUser(loggedInUser)
      setDemoMode(false)
      setServerDown(false)
      return loggedInUser
    } catch (err) {
      if (isBackendError(err)) {
        // Server is offline
        setServerDown(true)
        if (isDemoCreds) {
          // Demo credentials → activate local demo session
          activateDemoSession(setUser)
          setDemoMode(true)
          return DEMO_USER
        }
        throw new Error('Server is offline. Use demo@example.com / Demo@1234 to explore the app.')
      }
      throw new Error(err.message || 'Invalid email or password.')
    }
  }, [])

  /* ── Demo login (one-click, always works) ── */
  const loginDemo = useCallback(() => {
    activateDemoSession(setUser)
    setDemoMode(true)
    setServerDown(false)
    return DEMO_USER
  }, [])

  /* ── Register ── */
  const register = useCallback(async (name, email, password) => {
    try {
      const data = await authAPI.register(name, email, password)
      const { token, user: newUser } = data
      clearOnboardingCache()
      localStorage.setItem(STORAGE_KEYS.USER,      JSON.stringify(newUser))
      localStorage.setItem(STORAGE_KEYS.TOKEN,     token)
      localStorage.removeItem(STORAGE_KEYS.DEMO_MODE)
      setUser(newUser)
      setDemoMode(false)
      setServerDown(false)
      return newUser
    } catch (err) {
      if (isBackendError(err)) {
        setServerDown(true)
        throw new Error('Server is offline. Use "Try Demo" on the login page to explore the app.')
      }
      throw new Error(err.message || 'Registration failed. Please try again.')
    }
  }, [])

  /* ── Logout ── */
  const logout = useCallback(async () => {
    if (!demoMode) {
      try { await authAPI.logout() } catch (_) {}
    }
    localStorage.removeItem(STORAGE_KEYS.USER)
    localStorage.removeItem(STORAGE_KEYS.TOKEN)
    localStorage.removeItem(STORAGE_KEYS.DEMO_MODE)
    localStorage.removeItem(STORAGE_KEYS.ONBOARDING)
    localStorage.removeItem(STORAGE_KEYS.ONBOARDING_DONE)
    setUser(null)
    setDemoMode(false)
  }, [demoMode])

  /* ── Account refresh / partial update ── */
  const refreshUser = useCallback(async () => {
    if (demoMode) return user
    try {
      const data = await authAPI.getMe()
      persistUser(data.user)
      hydrateOnboardingFromUser(data.user)
      return data.user
    } catch (_) {
      return user
    }
  }, [demoMode, persistUser, user])

  const updateUser = useCallback((partial) => {
    setUser((prev) => {
      if (!prev) return prev
      const next = { ...prev, ...partial }
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next))
      return next
    })
  }, [])

  /* ── Onboarding helpers ── */
  const getOnboardingData = useCallback(() => {
    return safeParse(localStorage.getItem(STORAGE_KEYS.ONBOARDING), {}) || {}
  }, [])

  const saveOnboardingData = useCallback((data) => {
    const merged = { ...getOnboardingData(), ...data }
    localStorage.setItem(STORAGE_KEYS.ONBOARDING, JSON.stringify(merged))
  }, [getOnboardingData])

  /**
   * Persist onboarding to the backend (real accounts) or locally (demo).
   * Throws on failure so the caller can surface the error and let the user retry.
   */
  const markOnboardingDone = useCallback(async () => {
    const data = getOnboardingData()

    if (demoMode) {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, 'true')
      setUser((prev) => (prev ? { ...prev, onboardingCompleted: true } : prev))
      return true
    }

    const result = await authAPI.completeOnboarding(data)
    if (result?.user) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(result.user))
      setUser(result.user)
      hydrateOnboardingFromUser(result.user)
    } else {
      localStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, 'true')
    }
    return true
  }, [demoMode, getOnboardingData])

  const isOnboardingDone = useCallback(() => {
    return localStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE) === 'true'
  }, [])

  // ── OAuth callback helper ─────────────────────────────────────────────
  // Called after Google OAuth redirects with token in URL fragment.
  const loginWithToken = useCallback(async (params) => {
    const token = params.access_token
    if (!token) throw new Error('No access token provided')

    localStorage.setItem(STORAGE_KEYS.TOKEN, token)

    // Fetch user profile from backend using the token
    const result = await authAPI.getMeWithToken(token)
    if (!result?.user) throw new Error('Failed to fetch user profile')

    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(result.user))
    localStorage.removeItem(STORAGE_KEYS.DEMO_MODE)
    setUser(result.user)
    setDemoMode(false)
    hydrateOnboardingFromUser(result.user)
    return result.user
  }, [])

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isAuthenticated: !!user,
      demoMode,
      serverDown,
      login,
      loginDemo,
      loginWithToken,
      register,
      logout,
      refreshUser,
      updateUser,
      saveOnboardingData,
      getOnboardingData,
      markOnboardingDone,
      isOnboardingDone,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
