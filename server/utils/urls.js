/**
 * Resolve the public origin of the frontend.
 * 1. Explicit CLIENT_URL (e.g. http://localhost:5180 in dev)
 * 2. Vercel production domain (auto-provided by Vercel)
 * 3. Vercel deployment URL (previews)
 * 4. Local dev fallback
 */
export function getClientUrl() {
  if (process.env.CLIENT_URL) {
    return process.env.CLIENT_URL.replace(/\/+$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return 'http://localhost:5180';
}

/**
 * Google OAuth redirect URI. Must be registered in Google Cloud Console under
 * "Authorized redirect URIs".
 */
export function getGoogleCallbackUrl() {
  return `${getClientUrl()}/auth/google/callback`;
}
