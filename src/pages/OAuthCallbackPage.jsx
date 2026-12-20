/**
 * OAuthCallbackPage — Handles the OAuth redirect callback.
 * The backend redirects here with the JWT in the URL fragment:
 *   /auth/callback#access_token=...&name=...&email=...
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Parse a URL hash fragment (e.g. "#access_token=x&name=y") into an object.
function parseHashFragment(hash) {
  const params = new URLSearchParams(String(hash || '').replace(/^#/, ''))
  const result = {}
  for (const [key, value] of params) result[key] = value
  return result
}

export default function OAuthCallbackPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { loginWithToken } = useAuth()
  const [error, setError] = useState('')
  const handled = useRef(false)

  useEffect(() => {
    if (handled.current) return
    handled.current = true

    const hash = location.hash || ''
    const params = parseHashFragment(hash)

    if (!params.access_token) {
      setError('No access token found in the sign-in callback.')
      setTimeout(() => navigate('/login', { replace: true }), 2500)
      return
    }

    loginWithToken(params)
      .then(() => navigate('/dashboard', { replace: true }))
      .catch((err) => {
        setError(err?.message || 'Google sign-in failed. Please try again.')
        setTimeout(() => navigate('/login', { replace: true }), 3000)
      })
  }, [location.hash, loginWithToken, navigate])

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <h1 className="text-xl font-bold text-white mb-2">Authentication Error</h1>
          <p className="text-sm text-gray-400 mb-3">{error}</p>
          <p className="text-xs text-gray-600">Redirecting to login…</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="h-8 w-8 rounded-full border-2 border-gray-400 border-t-transparent animate-spin mx-auto mb-3" />
        <p className="text-sm text-gray-400">Completing sign in…</p>
      </div>
    </div>
  )
}
