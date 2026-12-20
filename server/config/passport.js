import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import User from '../models/User.js';
import Profile from '../models/Profile.js';
import Progress from '../models/Progress.js';
import { getGoogleCallbackUrl } from '../utils/urls.js';

/**
 * Configure Passport.js for Google OAuth 2.0
 *
 * Required environment variables:
 *   - GOOGLE_CLIENT_ID: Your Google OAuth 2.0 client ID
 *   - GOOGLE_CLIENT_SECRET: Your Google OAuth 2.0 client secret
 *   - CLIENT_URL: Your frontend URL (e.g., http://localhost:5180 for dev)
 *
 * If credentials are not set, Google sign-in will show "Sign in unavailable".
 */
export function configurePassport() {
  const googleCreds = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET;

  if (!googleCreds) {
    console.log('⚠️  Google OAuth credentials not configured. Google sign-in will be disabled.');
    return;
  }

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id);
      done(null, user);
    } catch (err) {
      done(err, null);
    }
  });

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        // Must match the Authorized redirect URI in Google Cloud Console:
        // <CLIENT_URL>/auth/google/callback
        // (on Vercel this maps to https://<domain>/auth/google/callback)
        callbackURL: getGoogleCallbackUrl(),
        proxy: true,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          if (!email) return done(new Error('No email found in Google profile'), null);

          let user = await User.findOne({ email });

          if (!user) {
            user = await User.create({
              name: profile.displayName || profile.name?.givenName || 'Google User',
              email,
              avatar: profile.photos?.[0]?.value || null,
              role: 'user',
              provider: 'google',
            });

            await Profile.create({ user: user._id });
            await Progress.create({ user: user._id });
          }

          if (profile.photos?.[0]?.value) {
            user.avatar = profile.photos[0].value;
            await user.save();
          }

          return done(null, user);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );
}