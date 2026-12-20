import 'dotenv/config';
/**
 * Vercel Serverless Function entry point.
 *
 * vercel.json rewrites /api/* and /auth/google/callback to this function and
 * passes the original path in the `__path` query parameter so Express can
 * route requests exactly as it does on the local Node server.
 */
import app from '../server/app.js';

export default function handler(req, res) {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    const rawPath = url.searchParams.get('__path');

    if (rawPath !== null) {
      url.searchParams.delete('__path');
      const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      const queryString = url.searchParams.toString();
      req.url = `${path}${queryString ? `?${queryString}` : ''}`;
    }
  } catch {
    // Malformed URL — let Express handle the original request.
  }

  return app(req, res);
}
