/**
 * OAuthCallbackPage — Handles the OAuth redirect callback.
 * Reads the token from URL fragment and completes the login flow.
 * Redirected to: /auth/google/callback#access_token=...
 */
import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { STORAGE_KEYS } from '../context/AuthContext'

// Helper to parse hash fragment into object
function parseHashFragment(hash) {
  const params = new URLSearchParams(hash.replace('#', '?'))
  const result = {}
  for (const [key, value] of params) {
    result[key] = value
  }
  return result
}

export default function OAuthCallbackPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { loginWithToken } = useAuth()
  const [processing, setProcessing] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function processCallback() {
      try {
        const params = parseHashFragment(location.hash || '')

        if (!params.access_token) {
          setError('No access token found in callback')
          setTimeout(() => navigate('/login'), 2000)
          return
        }

        // Complete the OAuth flow by setting the token and refreshing user
        await loginWithToken(params)

        // Redirect to dashboard or original destination
        const from = location.state?.from?.pathname || '/dashboard'
        navigate(from, { replace: true })
      } catch (err) {
        setError(err?.message || 'Authentication failed')
        setTimeout(() => navigate('/login'), 3000)
      } finally {
        setProcessing(false)
      }
    }

    processCallback()
  }, [location])

  // Add route for OAuth callback in App.jsx
  if (error) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-xl font-bold text-white mb-2">Authentication Error</h1>
          <p className="text-gray-400 mb-4">{error}</p>
          <p className="text-xs text-gray-600">Redirecting to login...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center">
      <div className="text-center">
        <div className="h-8 w-8 rounded-full border-2 border-gray-400 border-t-transparent animate-spin mx-auto mb-3" />
        <p className="text-gray-400">Completing sign in…</p>
      </div>
    </div>
  )
}