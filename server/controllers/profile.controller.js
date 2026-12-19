import Profile from '../models/Profile.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * GET /api/profile
 */
export const getProfile = asyncHandler(async (req, res) => {
  let profile = await Profile.findOne({ user: req.user._id });

  if (!profile) {
    profile = await Profile.create({ user: req.user._id });
  }

  res.json({ success: true, profile });
});

/**
 * PUT /api/profile
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'targetRole', 'targetCompany', 'currentYear', 'college', 'branch',
    'location', 'bio', 'linkedin', 'github', 'portfolio',
  ];

  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  const profile = await Profile.findOneAndUpdate(
    { user: req.user._id },
    updates,
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  // Keep the onboarding snapshot used by AI features in sync with edits.
  const syncedFields = ['targetRole', 'currentYear', 'college', 'branch', 'targetCompany'];
  const syncUpdates = {};
  for (const field of syncedFields) {
    if (updates[field] !== undefined) syncUpdates[field] = updates[field];
  }
  if (updates.currentYear !== undefined) syncUpdates.year = updates.currentYear;
  if (Object.keys(syncUpdates).length) {
    const user = await User.findById(req.user._id);
    if (user) {
      user.onboardingData = {
        ...(user.onboardingData && typeof user.onboardingData === 'object'
          ? user.onboardingData
          : {}),
        ...syncUpdates,
      };
      await user.save();
    }
  }

  res.json({ success: true, profile });
});
