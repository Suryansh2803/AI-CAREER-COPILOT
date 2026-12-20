import { Router } from 'express';
import { body } from 'express-validator';
import passport from 'passport';
import {
  register,
  login,
  logout,
  getMe,
  completeOnboarding,
  updateMe,
  changePassword,
  deleteAccount,
  exportData,
  googleAuthCallback,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// ─── Google OAuth ───
const googleIsConfigured = () => Boolean(
  process.env.GOOGLE_CLIENT_ID &&
  process.env.GOOGLE_CLIENT_SECRET
);

router.get('/google', (req, res, next) => {
  if (!googleIsConfigured()) {
    return res.status(503).json({
      error: 'Google Sign-In is not configured on this server.',
      message: 'Please contact the administrator or use email/password authentication.',
    });
  }

  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
  })(req, res, next);
});

export const googleCallbackHandlers = [
  (req, res, next) => {
    if (!googleIsConfigured()) {
      return res.status(503).json({
        error: 'Google Sign-In is not configured.',
      });
    }

    return passport.authenticate('google', { session: false, failWithError: true })(
      req,
      res,
      next
    );
  },
  googleAuthCallback,
];

router.get('/google/callback', ...googleCallbackHandlers);

router.post('/register', [
  body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  validate,
], register);

router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
], login);

router.post('/logout', logout);

router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);
router.put('/password', protect, changePassword);
router.delete('/me', protect, deleteAccount);
router.get('/export', protect, exportData);

router.put('/onboarding', protect, completeOnboarding);

export default router;
