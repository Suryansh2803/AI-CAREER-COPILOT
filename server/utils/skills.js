import Skill from '../models/Skill.js';

const CATEGORY_RULES = [
  [/dsa|algorithm|data structure|leetcode|problem solving/i, 'DSA'],
  [/sql|dbms|database|operating system|computer network|oops|object oriented|system design|\bos\b|\bcn\b/i, 'CS Fundamentals'],
  [/communicat|public speaking|presentation|teamwork|leadership/i, 'Communication'],
  [/resume|linkedin|portfolio/i, 'Resume'],
  [/project|git|github|docker|aws|cloud|devops/i, 'Projects'],
];

export function inferSkillCategory(name = '') {
  const value = String(name || '');
  for (const [pattern, category] of CATEGORY_RULES) {
    if (pattern.test(value)) return category;
  }
  return 'Development';
}

export function normalizeSkillName(value) {
  return String(value || '').trim().slice(0, 60);
}

/**
 * Ensure every skill chosen during onboarding exists as a real Skill record
 * for the user (without overwriting any level/progress already recorded).
 */
export async function syncSkillsFromOnboarding(userId, skills = []) {
  const names = [
    ...new Set((Array.isArray(skills) ? skills : []).map(normalizeSkillName).filter(Boolean)),
  ];
  if (!names.length) return [];

  await Promise.all(
    names.map((name) =>
      Skill.updateOne(
        { user: userId, name },
        {
          $setOnInsert: {
            category: inferSkillCategory(name),
            level: 50,
            previousLevel: 50,
            priority: 'Medium',
            isGap: false,
          },
        },
        { upsert: true }
      ).catch(() => null)
    )
  );

  return Skill.find({ user: userId });
}
