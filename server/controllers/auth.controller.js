import User from '../models/User.js';
import Profile from '../models/Profile.js';
import Progress from '../models/Progress.js';
import Skill from '../models/Skill.js';
import Roadmap from '../models/Roadmap.js';
import DailyTask from '../models/DailyTask.js';
import Resume from '../models/Resume.js';
import Job from '../models/Job.js';
import Interview from '../models/Interview.js';
import CareerAssessment from '../models/CareerAssessment.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendTokenResponse, generateToken } from '../utils/jwt.js';
import { syncSkillsFromOnboarding } from '../utils/skills.js';
import { getClientUrl } from '../utils/urls.js';

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Check if user exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    res.status(400);
    throw new Error('An account with this email already exists.');
  }

  // Create user
  const user = await User.create({ name, email, password, provider: 'local' });

  // Create blank profile
  await Profile.create({ user: user._id });

  // Create blank progress/achievements
  await Progress.create({ user: user._id });

  sendTokenResponse(user, 201, res);
});

/**
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password.');
  }

  // Find user (include password for comparison)
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user) {
    res.status(401);
    throw new Error('Invalid email or password.');
  }

  if (!user.password) {
    res.status(401);
    throw new Error('This account was created with Google. Please use "Continue with Google" to sign in.');
  }

  // Check password
  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    res.status(401);
    throw new Error('Invalid email or password.');
  }

  // Update last login
  user.lastLogin = Date.now();
  await user.save();

  sendTokenResponse(user, 200, res);
});

/**
 * POST /api/auth/logout
 */
export const logout = asyncHandler(async (_req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 5 * 1000),
    httpOnly: true,
  });

  res.json({ success: true, message: 'Logged out successfully' });
});

/**
 * GET /api/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ success: true, user });
});

/**
 * PUT /api/auth/onboarding
 * Saves the complete onboarding survey onto the user and keeps the
 * Profile + Skill collections in sync so every AI feature has real data.
 */
export const completeOnboarding = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const payload =
    req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? { ...req.body }
      : {};

  // Never let the client overwrite account/security fields through this route.
  for (const key of ['_id', 'id', 'password', 'role', 'email', 'user', 'onboardingCompleted', 'createdAt', 'updatedAt']) {
    delete payload[key];
  }

  if (payload.targetRole !== undefined) {
    payload.targetRole = String(payload.targetRole || '').trim();
  }
  if (payload.year && !payload.currentYear) {
    payload.currentYear = String(payload.year);
  }
  if (payload.currentYear && !payload.year) {
    payload.year = String(payload.currentYear);
  }
  if (typeof payload.name === 'string') {
    const trimmedName = payload.name.trim();
    if (trimmedName.length >= 2 && trimmedName.length <= 50) {
      user.name = trimmedName;
      payload.name = trimmedName;
    } else {
      delete payload.name;
    }
  }
  if (Array.isArray(payload.skills)) {
    payload.skills = [
      ...new Set(payload.skills.map((s) => String(s || '').trim()).filter(Boolean)),
    ];
  }

  user.onboardingData = {
    ...(user.onboardingData && typeof user.onboardingData === 'object'
      ? user.onboardingData
      : {}),
    ...payload,
  };
  user.onboardingCompleted = true;
  await user.save();

  const profileUpdates = {};
  for (const field of ['targetRole', 'currentYear', 'college', 'branch', 'targetCompany']) {
    const value = user.onboardingData[field];
    if (value !== undefined && value !== null && value !== '') {
      profileUpdates[field] = String(value);
    }
  }
  if (Object.keys(profileUpdates).length) {
    await Profile.findOneAndUpdate(
      { user: user._id },
      { $set: profileUpdates },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  await syncSkillsFromOnboarding(user._id, user.onboardingData.skills || []);

  res.json({ success: true, user: user.toJSON() });
});

/**
 * PUT /api/auth/me
 * Update basic account details (name / email).
 */
export const updateMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { name, email } = req.body || {};

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (trimmed.length < 2 || trimmed.length > 50) {
      res.status(400);
      throw new Error('Name must be between 2 and 50 characters.');
    }
    user.name = trimmed;
  }

  if (email !== undefined) {
    const lower = String(email).trim().toLowerCase();
    if (!EMAIL_RE.test(lower)) {
      res.status(400);
      throw new Error('Please provide a valid email address.');
    }
    if (lower !== user.email) {
      const exists = await User.findOne({ email: lower, _id: { $ne: user._id } });
      if (exists) {
        res.status(400);
        throw new Error('An account with this email already exists.');
      }
      user.email = lower;
    }
  }

  await user.save();
  res.json({ success: true, user: user.toJSON() });
});

/**
 * PUT /api/auth/password
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};

  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Please provide your current password and a new password.');
  }
  if (String(newPassword).length < 6) {
    res.status(400);
    throw new Error('New password must be at least 6 characters.');
  }
  if (currentPassword === newPassword) {
    res.status(400);
    throw new Error('New password must be different from your current password.');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    res.status(400);
    throw new Error('Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();

  res.json({ success: true, message: 'Password updated successfully' });
});

/**
 * DELETE /api/auth/me
 * Permanently delete the account and all associated data.
 */
export const deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  await Promise.all([
    Profile.deleteMany({ user: userId }),
    Progress.deleteMany({ user: userId }),
    Skill.deleteMany({ user: userId }),
    Roadmap.deleteMany({ user: userId }),
    DailyTask.deleteMany({ user: userId }),
    Resume.deleteMany({ user: userId }),
    Job.deleteMany({ user: userId }),
    Interview.deleteMany({ user: userId }),
    CareerAssessment.deleteMany({ user: userId }),
  ]);
  await User.deleteOne({ _id: userId });

  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 5 * 1000),
    httpOnly: true,
  });

  res.json({ success: true, message: 'Account deleted successfully' });
});

/**
 * GET /api/auth/export
 * Download everything stored for the signed-in user as JSON.
 */
export const exportData = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [profile, skills, progress, roadmaps, planner, resumes, jobs, interviews, assessments] =
    await Promise.all([
      Profile.findOne({ user: userId }).lean(),
      Skill.find({ user: userId }).lean(),
      Progress.findOne({ user: userId }).lean(),
      Roadmap.find({ user: userId }).lean(),
      DailyTask.find({ user: userId }).lean(),
      Resume.find({ user: userId }).lean(),
      Job.find({ user: userId }).lean(),
      Interview.find({ user: userId }).lean(),
      CareerAssessment.find({ user: userId }).sort({ createdAt: -1 }).lean(),
    ]);

  res.json({
    success: true,
    exportedAt: new Date().toISOString(),
    user: req.user.toJSON(),
    data: {
      profile,
      skills,
      progress,
      roadmaps,
      planner,
      resumes,
      jobs,
      interviews,
      assessments,
    },
  });
});

/**
 * GET /api/auth/google/callback
 * OAuth2 callback from Google — creates/finds user and redirects to frontend with token.
 */
export const googleAuthCallback = asyncHandler(async (req, res) => {
  if (!req.user) {
    res.status(401);
    throw new Error('Google authentication failed');
  }

  const token = generateToken(req.user._id);
  const frontendUrl = getClientUrl();

  // Redirect to a dedicated SPA callback route (different from the proxied
  // /auth/google/callback path) with the token in the URL fragment.
  const redirectUrl = `${frontendUrl}/auth/callback#access_token=${token}&token_type=Bearer&expires_in=604800&name=${encodeURIComponent(
    req.user.name || 'User'
  )}&email=${encodeURIComponent(req.user.email)}`;

  res.redirect(redirectUrl);
});
