/**
 * Personalized Contributor Welcome Journey & Recognition Onboarding Service (#6560)
 *
 * Reuses Civic Help Setu's existing recognition primitives:
 * - contributorRankingService (tiers, scoring weights, bot filtering)
 * - contributorBadgeService (evidence-based badge definitions)
 * - contributionPassportService (conservative visibility options)
 * - githubContributorsService (canonical repository coordinates)
 *
 * Guarantees:
 * - All profile fields are optional with conservative privacy defaults (PRIVATE, toggles off)
 * - First-time milestones trigger at most once and are idempotent against duplicate GitHub events
 * - Dismissed / completed onboarding states are respected for returning users
 * - GitHub API unavailability, rate limits, and network failures fall back cleanly to real
 *   open-issue label URLs on GitHub
 * - Safe storage access (works in SSR, private mode, and corrupted localStorage scenarios)
 */

import {
  CONTRIBUTOR_TIERS,
  SCORING_WEIGHTS,
  isBotAccount,
} from './contributorRankingService.js';
import { BADGE_DEFINITIONS } from './contributorBadgeService.js';
import { VISIBILITY_OPTIONS } from './contributionPassportService.js';
import { REPO_OWNER, REPO_NAME } from './githubContributorsService.js';

export const REPO_SLUG = `${REPO_OWNER}/${REPO_NAME}`;
export const REPO_BASE_URL = `https://github.com/${REPO_SLUG}`;
export const GITHUB_ISSUES_API_URL = `https://api.github.com/repos/${REPO_SLUG}/issues?state=open&per_page=40`;

export const ONBOARDING_STORAGE_KEY = 'civic_help_setu_contributor_onboarding_v1';
export const ISSUES_CACHE_KEY = 'civic_help_setu_onboarding_issues_cache_v1';
export const EVENTS_CACHE_PREFIX = 'civic_help_setu_onboarding_events_cache_v1_';

export const ONBOARDING_SCHEMA_VERSION = 1;
export const ISSUES_CACHE_TTL_MS = 10 * 60 * 1000;
export const EVENTS_CACHE_TTL_MS = 5 * 60 * 1000;
export const MAX_DISPLAY_NAME_LENGTH = 60;
export const MAX_BIO_LENGTH = 240;
export const MAX_PROCESSED_EVENT_IDS = 500;

export const ONBOARDING_STATUSES = Object.freeze({
  NOT_STARTED: 'not_started',
  ACTIVE: 'active',
  DISMISSED: 'dismissed',
  COMPLETED: 'completed',
});

export const ONBOARDING_STEPS = Object.freeze([
  { id: 'recognition', label: 'How Recognition Works' },
  { id: 'profile', label: 'Profile & Privacy' },
  { id: 'next-steps', label: 'Beginner Next Steps' },
  { id: 'milestones', label: 'Your Milestones' },
]);

export const INTEREST_AREAS = Object.freeze([
  {
    id: 'documentation',
    label: 'Documentation',
    shortDescription: 'Improve setup guides, scheme checklists, and plain-language civic explanations.',
    labels: ['documentation', 'docs', 'civic-data', 'translation'],
    fallbackQuery: 'is%3Aissue+is%3Aopen+label%3Adocumentation',
    repoPath: 'docs',
    starterSteps: [
      'Clarify a confusing setup instruction or troubleshooting tip in README.md or docs/.',
      'Review a civic guide for plain language and verify its official source links.',
      'Help document common terms so new contributors can navigate the codebase faster.',
    ],
  },
  {
    id: 'testing',
    label: 'Testing',
    shortDescription: 'Strengthen reliability with focused unit tests, edge cases, and regression checks.',
    labels: ['testing', 'test', 'qa', 'bug'],
    fallbackQuery: 'is%3Aissue+is%3Aopen+label%3Atesting',
    repoPath: 'tests',
    starterSteps: [
      'Add a missing edge-case test for an existing service or helper function.',
      'Verify empty, loading, and error states using Vitest and Testing Library.',
      'Report clear reproduction steps when you spot unexpected behavior.',
    ],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    shortDescription: 'Make civic tools usable with keyboards, screen readers, and reduced motion.',
    labels: ['accessibility', 'a11y', 'wcag'],
    fallbackQuery: 'is%3Aissue+is%3Aopen+label%3Aaccessibility',
    repoPath: 'src/components',
    starterSteps: [
      'Audit keyboard focus order and visible focus rings on a page you care about.',
      'Check form labels, ARIA live regions, and heading structure for screen readers.',
      'Verify layouts respect prefers-reduced-motion and remain readable at 200% zoom.',
    ],
  },
  {
    id: 'design',
    label: 'Design',
    shortDescription: 'Refine clarity, spacing, responsive layouts, and calm visual hierarchy.',
    labels: ['ui', 'ux', 'design', 'css'],
    fallbackQuery: 'is%3Aissue+is%3Aopen+label%3Aui',
    repoPath: 'src/components',
    starterSteps: [
      'Review mobile spacing and touch target sizes on narrow screens.',
      'Suggest clearer copy or visual hierarchy for dense civic checklists.',
      'Share annotated screenshots or layout suggestions on open UI issues.',
    ],
  },
  {
    id: 'code',
    label: 'Code',
    shortDescription: 'Build modular React components, services, and helpful civic workflow features.',
    labels: ['enhancement', 'good first issue', 'good-first-issue', 'feature', 'code'],
    fallbackQuery: 'is%3Aissue+is%3Aopen+label%3Aenhancement',
    repoPath: 'src/services',
    starterSteps: [
      'Pick a small, well-scoped issue labelled good first issue or enhancement.',
      'Keep changes focused on one task and follow existing component and test patterns.',
      'Run targeted Vitest tests and npm run lint:security before opening a PR.',
    ],
  },
]);

export const VALID_INTEREST_IDS = new Set(INTEREST_AREAS.map((area) => area.id));
export const VALID_VISIBILITY_VALUES = new Set(Object.values(VISIBILITY_OPTIONS));
export const BEGINNER_LABELS = new Set(['good first issue', 'good-first-issue', 'help wanted', 'beginner-friendly']);

export const DEFAULT_PROFILE = Object.freeze({
  displayName: '',
  bio: '',
  interests: Object.freeze([]),
  visibility: VISIBILITY_OPTIONS.PRIVATE,
  showContributionCount: false,
  showActivityTimestamps: false,
  allowMentorSuggestions: false,
});

export const MILESTONE_DEFINITIONS = Object.freeze({
  first_issue: {
    id: 'first_issue',
    title: 'First Issue',
    celebrationHeadline: 'Thank you for raising your voice with your first issue!',
    description:
      'Opening or triaging an issue helps the whole community see what citizens and contributors need next.',
    gentleNote: 'Every clear bug report or thoughtful idea moves public tech forward at your own pace.',
  },
  first_review: {
    id: 'first_review',
    title: 'First Review',
    celebrationHeadline: 'Warm thanks for sharing your first review!',
    description:
      'Constructive reviews protect accuracy, accessibility, and kindness across the codebase.',
    gentleNote: 'Reviewing others’ work is just as valuable as writing code — no leaderboard needed.',
  },
  first_merged_pr: {
    id: 'first_merged_pr',
    title: 'First Merged Contribution',
    celebrationHeadline: 'Welcome aboard — your first contribution is merged!',
    description:
      'Whether it was a guide fix, test, design tweak, accessibility improvement, or feature, it now helps real people.',
    gentleNote: 'Celebrate this moment! Take a break or pick a next step whenever you feel ready.',
  },
});

export const RECOGNITION_PILLARS = Object.freeze([
  {
    id: 'code',
    title: 'Code & Bug Fixes',
    summary: `Features (+${SCORING_WEIGHTS.MERGED_FEATURE_PR} pts) and bug fixes (+${SCORING_WEIGHTS.MERGED_BUGFIX_PR} pts) keep civic tools working reliably.`,
  },
  {
    id: 'reviews',
    title: 'Constructive Reviews',
    summary: `Helpful reviews (+${SCORING_WEIGHTS.CONSTRUCTIVE_CODE_REVIEW} pts, capped at 80 pts) improve quality and welcome new contributors.`,
  },
  {
    id: 'testing',
    title: 'Testing & Safety',
    summary: `Automated test suites (+${SCORING_WEIGHTS.TEST_SUITE_CONTRIBUTION} pts) catch regressions before they reach citizens.`,
  },
  {
    id: 'docs',
    title: 'Documentation & Triage',
    summary: `Docs PRs (+${SCORING_WEIGHTS.MERGED_DOC_PR} pts, capped at 50 pts) and issue triage (+${SCORING_WEIGHTS.VALID_ISSUE_TRIAGE} pts, capped at 30 pts) make the project welcoming.`,
  },
]);

export const RANK_CRITERIA_GUIDE = Object.freeze([
  {
    tier: CONTRIBUTOR_TIERS.INITIATE,
    label: 'Initiate',
    pointsRange: '0 – 29 pts',
    plainExplanation: 'Where every contributor begins — exploring, learning the repo, and landing a first thoughtful improvement.',
  },
  {
    tier: CONTRIBUTOR_TIERS.APPRENTICE,
    label: 'Apprentice',
    pointsRange: '30 – 74 pts',
    plainExplanation: 'Reached after a couple of merged fixes, guides, tests, or steady peer reviews.',
  },
  {
    tier: CONTRIBUTOR_TIERS.BUILDER,
    label: 'Builder',
    pointsRange: '75 – 149 pts',
    plainExplanation: 'Consistent, reliable contributions across features, bug fixes, documentation, or testing.',
  },
  {
    tier: CONTRIBUTOR_TIERS.CORE_STEWARD,
    label: 'Core Steward',
    pointsRange: '150 – 299 pts',
    plainExplanation: 'Sustained stewardship through quality code, thoughtful reviews, and helping others succeed.',
  },
  {
    tier: CONTRIBUTOR_TIERS.FELLOW,
    label: 'Fellow',
    pointsRange: '300+ pts',
    plainExplanation: 'Long-term community impact strengthening civic tools and mentoring fellow contributors.',
  },
]);

const BADGE_PLAIN_CRITERIA = Object.freeze({
  FIRST_MERGED_PR: 'Have at least 1 pull request merged into the repository.',
  DOC_STEWARD: 'Author or improve 3 or more documentation files or public guides.',
  ACCESSIBILITY_ADVOCATE: 'Land a pull request tagged with accessibility or a11y improvements.',
  TEST_GUARDIAN: 'Contribute 5 or more meaningful automated test cases.',
  SECURITY_SENTINEL: 'Deliver a verified security, CSP, or privacy-hardening improvement.',
});

export const BADGE_CATALOGUE_GUIDE = Object.freeze(
  Object.values(BADGE_DEFINITIONS).map((def) => ({
    id: def.id,
    name: def.name,
    category: def.category,
    description: def.description,
    howToEarn: BADGE_PLAIN_CRITERIA[def.id] || 'Complete verified work matching maintainer review criteria.',
    evidenceNote: 'Backed by PR number, commit reference, and a deterministic verification digest.',
  }))
);

export const CERTIFICATE_ELIGIBILITY_GUIDE = Object.freeze({
  summary:
    'Certificates celebrate meaningful, verifiable participation in Civic Help Setu. They are never required to contribute — they are simply an optional way to recognize sustained public-good work.',
  criteria: [
    'Make at least one verified, substantive contribution merged or reviewed in the repository (automated bots and spam PRs are excluded).',
    'Follow the project Code of Conduct and keep reviews and discussions respectful.',
    'Reference verifiable evidence (issue/PR links, tests run, and official sources when editing civic data).',
    'Complete any program-specific verification steps announced for seasonal cohorts (such as NSoC) when applicable.',
  ],
  disclaimer:
    'This guide is informational. Final certificate issuance is confirmed by repository maintainers after reviewing verified contribution evidence.',
});

export const VISIBILITY_CHOICES = Object.freeze([
  {
    value: VISIBILITY_OPTIONS.PRIVATE,
    label: 'Private (Recommended default)',
    description: 'Only visible to you in this browser. Nothing is shared publicly.',
  },
  {
    value: VISIBILITY_OPTIONS.UNLISTED,
    label: 'Unlisted',
    description: 'Intended only for people you choose to share a link with if you later publish a passport.',
  },
  {
    value: VISIBILITY_OPTIONS.PUBLIC,
    label: 'Public',
    description: 'Signals that you are comfortable featuring your optional profile details publicly.',
  },
]);

/**
 * Strips ASCII control characters and trims surrounding whitespace.
 * @param {unknown} value
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizePlainText(value, maxLength = 240) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 10) {
      out += value[i];
    }
  }
  return out.trim().slice(0, maxLength);
}

/**
 * Validates and normalizes a GitHub username.
 * @param {unknown} username
 * @returns {string}
 */
export function sanitizeGitHubUsername(username) {
  if (typeof username !== 'string') return '';
  const cleaned = username.trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

/**
 * Checks whether a URL points safely to https://github.com/.
 * @param {unknown} rawUrl
 * @returns {boolean}
 */
export function isSafeGitHubUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
  } catch {
    return false;
  }
}

/**
 * Normalizes optional profile fields while enforcing conservative privacy defaults.
 * @param {Object} input
 * @returns {Object}
 */
export function normalizeProfile(input = {}) {
  const raw = input && typeof input === 'object' ? input : {};
  const rawInterests = Array.isArray(raw.interests) ? raw.interests : [];
  const uniqueInterests = [];
  const seen = new Set();

  for (const item of rawInterests) {
    if (typeof item === 'string' && VALID_INTEREST_IDS.has(item) && !seen.has(item)) {
      seen.add(item);
      uniqueInterests.push(item);
    }
  }

  const visibility = VALID_VISIBILITY_VALUES.has(raw.visibility)
    ? raw.visibility
    : VISIBILITY_OPTIONS.PRIVATE;

  return {
    displayName: sanitizePlainText(raw.displayName, MAX_DISPLAY_NAME_LENGTH),
    bio: sanitizePlainText(raw.bio, MAX_BIO_LENGTH),
    interests: uniqueInterests,
    visibility,
    showContributionCount: raw.showContributionCount === true,
    showActivityTimestamps: raw.showActivityTimestamps === true,
    allowMentorSuggestions: raw.allowMentorSuggestions === true,
  };
}

/**
 * Summarizes optional profile completion without treating empty fields as errors.
 * @param {Object} profile
 * @returns {{ isIncomplete: boolean, completedOptionalCount: number, totalOptionalCount: number, missingFields: string[] }}
 */
export function getProfileCompletionSummary(profile = DEFAULT_PROFILE) {
  const normalized = normalizeProfile(profile);
  const checks = [
    { key: 'displayName', done: Boolean(normalized.displayName) },
    { key: 'bio', done: Boolean(normalized.bio) },
    { key: 'interests', done: normalized.interests.length > 0 },
  ];
  const completedOptionalCount = checks.filter((c) => c.done).length;
  const missingFields = checks.filter((c) => !c.done).map((c) => c.key);

  return {
    isIncomplete: missingFields.length > 0,
    completedOptionalCount,
    totalOptionalCount: checks.length,
    missingFields,
  };
}

/**
 * Creates a fresh, privacy-conservative onboarding state.
 * @param {string} [username]
 * @returns {Object}
 */
export function createDefaultOnboardingState(username = '') {
  return {
    schemaVersion: ONBOARDING_SCHEMA_VERSION,
    username: sanitizeGitHubUsername(username),
    status: ONBOARDING_STATUSES.NOT_STARTED,
    profile: normalizeProfile(DEFAULT_PROFILE),
    visitedSteps: [],
    firstVerifiedContribution: null,
    triggeredMilestones: {},
    seenCelebrations: [],
    processedEventIds: [],
    dismissedAt: null,
    completedAt: null,
    updatedAt: null,
    isReturningUser: false,
  };
}

/**
 * Normalizes a persisted state object safely (handles partial or older shapes).
 * @param {unknown} rawState
 * @param {string} [fallbackUsername]
 * @returns {Object}
 */
export function normalizeOnboardingState(rawState, fallbackUsername = '') {
  if (!rawState || typeof rawState !== 'object') {
    return createDefaultOnboardingState(fallbackUsername);
  }

  const validStatuses = new Set(Object.values(ONBOARDING_STATUSES));
  const status = validStatuses.has(rawState.status)
    ? rawState.status
    : ONBOARDING_STATUSES.NOT_STARTED;

  const validStepIds = new Set(ONBOARDING_STEPS.map((s) => s.id));
  const visitedSteps = Array.isArray(rawState.visitedSteps)
    ? Array.from(new Set(rawState.visitedSteps.filter((id) => validStepIds.has(id))))
    : [];

  const seenCelebrations = Array.isArray(rawState.seenCelebrations)
    ? Array.from(
      new Set(rawState.seenCelebrations.filter((id) => Boolean(MILESTONE_DEFINITIONS[id])))
    )
    : [];

  const processedEventIds = Array.isArray(rawState.processedEventIds)
    ? Array.from(new Set(rawState.processedEventIds.filter((id) => typeof id === 'string' && id.trim())))
      .slice(-MAX_PROCESSED_EVENT_IDS)
    : [];

  const triggeredMilestones = {};
  if (rawState.triggeredMilestones && typeof rawState.triggeredMilestones === 'object') {
    for (const [key, value] of Object.entries(rawState.triggeredMilestones)) {
      if (MILESTONE_DEFINITIONS[key] && value && typeof value === 'object') {
        triggeredMilestones[key] = {
          milestoneId: key,
          eventId: typeof value.eventId === 'string' ? value.eventId : '',
          triggeredAt: typeof value.triggeredAt === 'string' ? value.triggeredAt : null,
          referenceNumber: typeof value.referenceNumber === 'number' ? value.referenceNumber : null,
          title: sanitizePlainText(value.title, 160),
          url: isSafeGitHubUrl(value.url) ? value.url : '',
        };
      }
    }
  }

  const rawFirst = rawState.firstVerifiedContribution;
  const firstVerifiedContribution =
    rawFirst && typeof rawFirst === 'object' && typeof rawFirst.eventId === 'string'
      ? {
        eventId: rawFirst.eventId,
        type: typeof rawFirst.type === 'string' ? rawFirst.type : 'first_merged_pr',
        timestamp: typeof rawFirst.timestamp === 'string' ? rawFirst.timestamp : null,
        referenceNumber: typeof rawFirst.referenceNumber === 'number' ? rawFirst.referenceNumber : null,
        title: sanitizePlainText(rawFirst.title, 160),
        url: isSafeGitHubUrl(rawFirst.url) ? rawFirst.url : '',
      }
      : null;

  return {
    schemaVersion: ONBOARDING_SCHEMA_VERSION,
    username: sanitizeGitHubUsername(rawState.username) || sanitizeGitHubUsername(fallbackUsername),
    status,
    profile: normalizeProfile(rawState.profile),
    visitedSteps,
    firstVerifiedContribution,
    triggeredMilestones,
    seenCelebrations,
    processedEventIds,
    dismissedAt: typeof rawState.dismissedAt === 'string' ? rawState.dismissedAt : null,
    completedAt: typeof rawState.completedAt === 'string' ? rawState.completedAt : null,
    updatedAt: typeof rawState.updatedAt === 'string' ? rawState.updatedAt : null,
    isReturningUser: Boolean(
      rawState.updatedAt ||
        rawState.completedAt ||
        rawState.dismissedAt ||
        status === ONBOARDING_STATUSES.COMPLETED ||
        status === ONBOARDING_STATUSES.DISMISSED
    ),
  };
}

/**
 * Safely resolves localStorage in browser contexts.
 * @param {Storage|null|undefined} explicitStorage
 * @returns {Storage|null}
 */
function resolveStorage(explicitStorage) {
  if (explicitStorage !== undefined) return explicitStorage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Loads onboarding state from storage safely.
 * @param {Object} [options]
 * @param {Storage|null} [options.storage]
 * @param {string} [options.username]
 * @returns {Object}
 */
export function loadOnboardingState(options = {}) {
  const storage = resolveStorage(options.storage);
  const username = sanitizeGitHubUsername(options.username);

  if (!storage) {
    return createDefaultOnboardingState(username);
  }

  try {
    const raw = storage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return createDefaultOnboardingState(username);
    const parsed = JSON.parse(raw);
    return normalizeOnboardingState(parsed, username);
  } catch {
    return createDefaultOnboardingState(username);
  }
}

/**
 * Saves onboarding state to storage safely.
 * @param {Object} state
 * @param {Object} [options]
 * @param {Storage|null} [options.storage]
 * @returns {{ ok: boolean, state: Object }}
 */
export function saveOnboardingState(state, options = {}) {
  const normalized = normalizeOnboardingState(state);
  const storage = resolveStorage(options.storage);

  if (!storage) {
    return { ok: false, state: normalized };
  }

  try {
    storage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(normalized));
    return { ok: true, state: normalized };
  } catch {
    return { ok: false, state: normalized };
  }
}

/**
 * Updates optional profile preferences without clearing unrelated onboarding progress.
 * @param {Object} state
 * @param {Object} partialProfile
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function updateOnboardingProfile(state, partialProfile = {}, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  return {
    ...base,
    profile: normalizeProfile({
      ...base.profile,
      ...(partialProfile && typeof partialProfile === 'object' ? partialProfile : {}),
    }),
    updatedAt: nowIso,
  };
}

/**
 * Records that a contributor visited an onboarding step.
 * @param {Object} state
 * @param {string} stepId
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function markStepVisited(state, stepId, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  const validStepIds = new Set(ONBOARDING_STEPS.map((s) => s.id));
  if (!validStepIds.has(stepId)) return base;

  const visitedSteps = base.visitedSteps.includes(stepId)
    ? base.visitedSteps
    : [...base.visitedSteps, stepId];

  return {
    ...base,
    visitedSteps,
    updatedAt: nowIso,
  };
}

/**
 * Dismisses onboarding gently without losing saved profile or milestones.
 * @param {Object} state
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function dismissOnboarding(state, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  return {
    ...base,
    status: ONBOARDING_STATUSES.DISMISSED,
    dismissedAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Reopens onboarding from a dismissed or completed state at the contributor's pace.
 * @param {Object} state
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function revisitOnboarding(state, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  return {
    ...base,
    status: ONBOARDING_STATUSES.ACTIVE,
    updatedAt: nowIso,
  };
}

/**
 * Marks onboarding completed while preserving profile and milestone history.
 * @param {Object} state
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function completeOnboarding(state, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  return {
    ...base,
    status: ONBOARDING_STATUSES.COMPLETED,
    completedAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Marks a first-time milestone celebration banner as seen.
 * @param {Object} state
 * @param {string} milestoneId
 * @param {string} [nowIso]
 * @returns {Object}
 */
export function acknowledgeCelebration(state, milestoneId, nowIso = new Date().toISOString()) {
  const base = normalizeOnboardingState(state);
  if (!MILESTONE_DEFINITIONS[milestoneId]) return base;
  if (base.seenCelebrations.includes(milestoneId)) return base;
  return {
    ...base,
    seenCelebrations: [...base.seenCelebrations, milestoneId],
    updatedAt: nowIso,
  };
}

/**
 * Maps a raw GitHub public event or normalized contribution event to an onboarding event record.
 * Returns null for unrecognized, unmerged, or bot events.
 * @param {Object} rawEvent
 * @returns {Object|null}
 */
export function normalizeGitHubEvent(rawEvent) {
  if (!rawEvent || typeof rawEvent !== 'object') return null;

  // Handle already-normalized records
  if (typeof rawEvent.eventId === 'string' && typeof rawEvent.milestoneType === 'string') {
    if (!MILESTONE_DEFINITIONS[rawEvent.milestoneType]) return null;
    if (rawEvent.verified === false) return null;
    const username = sanitizeGitHubUsername(rawEvent.username);
    if (username && isBotAccount(username)) return null;
    if (rawEvent.isBot) return null;

    return {
      eventId: rawEvent.eventId.trim(),
      milestoneType: rawEvent.milestoneType,
      username,
      timestamp: typeof rawEvent.timestamp === 'string' ? rawEvent.timestamp : new Date().toISOString(),
      referenceNumber: typeof rawEvent.referenceNumber === 'number' ? rawEvent.referenceNumber : null,
      title: sanitizePlainText(rawEvent.title, 160),
      url: isSafeGitHubUrl(rawEvent.url) ? rawEvent.url : '',
    };
  }

  // Handle raw GitHub REST API public events
  const id = rawEvent.id ? String(rawEvent.id).trim() : '';
  const login = rawEvent.actor?.login || '';
  if (!id || !login || isBotAccount(login)) return null;

  const repoName = rawEvent.repo?.name;
  if (repoName && repoName.toLowerCase() !== REPO_SLUG.toLowerCase()) {
    return null;
  }

  const timestamp = typeof rawEvent.created_at === 'string'
    ? rawEvent.created_at
    : new Date().toISOString();
  const payload = rawEvent.payload || {};

  if (rawEvent.type === 'IssuesEvent' && payload.action === 'opened' && payload.issue) {
    return {
      eventId: `gh_event_${id}`,
      milestoneType: 'first_issue',
      username: sanitizeGitHubUsername(login),
      timestamp,
      referenceNumber: typeof payload.issue.number === 'number' ? payload.issue.number : null,
      title: sanitizePlainText(payload.issue.title, 160),
      url: isSafeGitHubUrl(payload.issue.html_url) ? payload.issue.html_url : '',
    };
  }

  if (rawEvent.type === 'PullRequestReviewEvent' && payload.action === 'created' && payload.pull_request) {
    return {
      eventId: `gh_event_${id}`,
      milestoneType: 'first_review',
      username: sanitizeGitHubUsername(login),
      timestamp,
      referenceNumber: typeof payload.pull_request.number === 'number' ? payload.pull_request.number : null,
      title: sanitizePlainText(payload.pull_request.title, 160),
      url: isSafeGitHubUrl(payload.review?.html_url || payload.pull_request.html_url)
        ? (payload.review?.html_url || payload.pull_request.html_url)
        : '',
    };
  }

  if (
    rawEvent.type === 'PullRequestEvent' &&
    payload.action === 'closed' &&
    payload.pull_request?.merged === true
  ) {
    return {
      eventId: `gh_event_${id}`,
      milestoneType: 'first_merged_pr',
      username: sanitizeGitHubUsername(login),
      timestamp,
      referenceNumber: typeof payload.pull_request.number === 'number' ? payload.pull_request.number : null,
      title: sanitizePlainText(payload.pull_request.title, 160),
      url: isSafeGitHubUrl(payload.pull_request.html_url) ? payload.pull_request.html_url : '',
    };
  }

  return null;
}

/**
 * Processes contributor events idempotently:
 * - Ignores bots, unverified events, and unrelated repos
 * - Skips already-processed event IDs
 * - Triggers each first-time milestone AT MOST ONCE
 * - Never reopens dismissed or completed onboarding states
 *
 * @param {Object} state
 * @param {Array<Object>} rawEvents
 * @param {Object} [options]
 * @returns {{ state: Object, newlyTriggeredMilestones: Object[], duplicateCount: number, ignoredCount: number }}
 */
export function processContributorEvents(state, rawEvents = [], options = {}) {
  const base = normalizeOnboardingState(state);
  const events = Array.isArray(rawEvents) ? rawEvents : [];
  const processedSet = new Set(base.processedEventIds);
  const triggeredMilestones = { ...base.triggeredMilestones };
  let firstVerifiedContribution = base.firstVerifiedContribution;
  let username = base.username;
  const newlyTriggeredMilestones = [];
  let duplicateCount = 0;
  let ignoredCount = 0;

  for (const raw of events) {
    const normalized = normalizeGitHubEvent(raw);
    if (!normalized) {
      ignoredCount += 1;
      continue;
    }

    if (processedSet.has(normalized.eventId)) {
      duplicateCount += 1;
      continue;
    }

    processedSet.add(normalized.eventId);

    if (!username && normalized.username) {
      username = normalized.username;
    }

    if (!firstVerifiedContribution) {
      firstVerifiedContribution = {
        eventId: normalized.eventId,
        type: normalized.milestoneType,
        timestamp: normalized.timestamp,
        referenceNumber: normalized.referenceNumber,
        title: normalized.title,
        url: normalized.url,
      };
    }

    // Trigger each first-time milestone only once
    if (!triggeredMilestones[normalized.milestoneType]) {
      const milestoneRecord = {
        milestoneId: normalized.milestoneType,
        eventId: normalized.eventId,
        triggeredAt: normalized.timestamp,
        referenceNumber: normalized.referenceNumber,
        title: normalized.title,
        url: normalized.url,
      };
      triggeredMilestones[normalized.milestoneType] = milestoneRecord;
      newlyTriggeredMilestones.push(milestoneRecord);
    }
  }

  let status = base.status;
  if (
    firstVerifiedContribution &&
    status === ONBOARDING_STATUSES.NOT_STARTED &&
    options.autoActivateOnFirstContribution !== false
  ) {
    status = ONBOARDING_STATUSES.ACTIVE;
  }

  const nextState = {
    ...base,
    username,
    status,
    firstVerifiedContribution,
    triggeredMilestones,
    processedEventIds: Array.from(processedSet).slice(-MAX_PROCESSED_EVENT_IDS),
    updatedAt: options.nowIso || base.updatedAt || (newlyTriggeredMilestones.length > 0 ? new Date().toISOString() : null),
  };

  return {
    state: nextState,
    newlyTriggeredMilestones,
    duplicateCount,
    ignoredCount,
  };
}

/**
 * Determines whether the personalized welcome panel should be expanded automatically.
 * @param {Object} state
 * @returns {boolean}
 */
export function shouldShowWelcomePanel(state) {
  const normalized = normalizeOnboardingState(state);
  if (normalized.status === ONBOARDING_STATUSES.DISMISSED) return false;
  if (normalized.status === ONBOARDING_STATUSES.COMPLETED) return false;
  return Boolean(normalized.firstVerifiedContribution) || normalized.status === ONBOARDING_STATUSES.ACTIVE;
}

/**
 * Builds a warm, personalized, non-competitive greeting for the welcome panel.
 * @param {Object} state
 * @returns {{ name: string, headline: string, subtitle: string }}
 */
export function buildWelcomeGreeting(state) {
  const normalized = normalizeOnboardingState(state);
  const displayName = normalized.profile.displayName;
  const username = normalized.username;
  const name = displayName || (username ? `@${username}` : '');

  if (normalized.firstVerifiedContribution) {
    const milestone = MILESTONE_DEFINITIONS[normalized.firstVerifiedContribution.type];
    return {
      name: name || 'Contributor',
      headline: name ? `Welcome to Civic Help Setu, ${name}!` : 'Welcome to Civic Help Setu!',
      subtitle: milestone
        ? `Your first verified contribution (${milestone.title.toLowerCase()}) is live. Explore recognition, optional profile settings, and next steps at your own pace.`
        : 'Your first verified contribution is live. Explore how recognition works and pick next steps at your own pace.',
    };
  }

  return {
    name: name || 'Contributor',
    headline: name ? `Welcome to the journey, ${name}!` : 'Welcome to your contributor journey!',
    subtitle:
      'Your personalized welcome unlocks after your first verified contribution. You are always welcome to explore the recognition guide, optional profile settings, and beginner-friendly tasks right now.',
  };
}

/**
 * Builds real, open GitHub issue search URLs for the chosen interests.
 * @param {string[]} [selectedInterests]
 * @returns {Array<{ interestId: string, label: string, description: string, url: string, repoPath: string, starterSteps: string[] }>}
 */
export function getFallbackIssueLinks(selectedInterests = []) {
  const validSelected = Array.isArray(selectedInterests)
    ? selectedInterests.filter((id) => VALID_INTEREST_IDS.has(id))
    : [];

  const targetAreas = validSelected.length > 0
    ? INTEREST_AREAS.filter((area) => validSelected.includes(area.id))
    : INTEREST_AREAS;

  return targetAreas.map((area) => ({
    interestId: area.id,
    label: area.label,
    description: area.shortDescription,
    url: `${REPO_BASE_URL}/issues?q=${area.fallbackQuery}`,
    repoPath: area.repoPath,
    starterSteps: area.starterSteps,
  }));
}

/**
 * Matches a GitHub issue object against the contributor's selected interests.
 * @param {Object} issue
 * @param {string[]} selectedInterests
 * @returns {{ matchedInterests: string[], isBeginnerFriendly: boolean }}
 */
export function matchIssueToInterests(issue, selectedInterests = []) {
  const labelNames = Array.isArray(issue?.labels)
    ? issue.labels
      .map((l) => (typeof l === 'string' ? l : l?.name || ''))
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean)
    : [];

  const isBeginnerFriendly = labelNames.some((label) => BEGINNER_LABELS.has(label));
  const activeInterestIds = Array.isArray(selectedInterests) && selectedInterests.length > 0
    ? selectedInterests.filter((id) => VALID_INTEREST_IDS.has(id))
    : INTEREST_AREAS.map((area) => area.id);

  const matchedInterests = [];
  for (const area of INTEREST_AREAS) {
    if (!activeInterestIds.includes(area.id)) continue;
    const matched = area.labels.some((targetLabel) =>
      labelNames.some((issueLabel) => issueLabel === targetLabel || issueLabel.includes(targetLabel))
    );
    if (matched) matchedInterests.push(area.id);
  }

  return { matchedInterests, isBeginnerFriendly };
}

/**
 * Fetches real, open GitHub issues matched to chosen interests with caching and graceful fallbacks.
 * Excludes pull requests, closed issues, and non-GitHub URLs.
 *
 * @param {Object} [options]
 * @param {string[]} [options.interests]
 * @param {typeof fetch} [options.fetchImpl]
 * @param {Storage|null} [options.storage]
 * @param {boolean} [options.forceRefresh]
 * @param {number} [options.now]
 * @param {number} [options.limit]
 * @returns {Promise<{
 *   status: 'success' | 'empty' | 'rate_limited' | 'error' | 'unavailable',
 *   issues: Array<Object>,
 *   fallbackLinks: Array<Object>,
 *   isCached?: boolean,
 *   errorMessage?: string
 * }>}
 */
export async function fetchRecommendedIssues(options = {}) {
  const interests = Array.isArray(options.interests)
    ? options.interests.filter((id) => VALID_INTEREST_IDS.has(id))
    : [];
  const limit = typeof options.limit === 'number' && options.limit > 0 ? options.limit : 8;
  const fallbackLinks = getFallbackIssueLinks(interests);
  const fetchFn = options.fetchImpl || (typeof window !== 'undefined' ? window.fetch : null);
  const storage = resolveStorage(options.storage);
  const forceRefresh = Boolean(options.forceRefresh);
  const now = typeof options.now === 'number' ? options.now : Date.now();

  const filterAndRank = (rawIssues) => {
    const matched = [];
    for (const item of rawIssues) {
      if (!item || typeof item !== 'object') continue;
      if (item.pull_request) continue;
      if (item.state && item.state !== 'open') continue;
      if (!isSafeGitHubUrl(item.html_url)) continue;

      const { matchedInterests, isBeginnerFriendly } = matchIssueToInterests(item, interests);
      if (interests.length > 0 && matchedInterests.length === 0 && !isBeginnerFriendly) {
        continue;
      }

      const labels = Array.isArray(item.labels)
        ? item.labels
          .map((l) => (typeof l === 'string' ? l : l?.name || ''))
          .filter(Boolean)
          .slice(0, 5)
        : [];

      matched.push({
        id: item.id || item.number,
        number: item.number,
        title: sanitizePlainText(item.title, 180) || `Issue #${item.number}`,
        url: item.html_url,
        labels,
        matchedInterests: matchedInterests.length > 0 ? matchedInterests : ['code'],
        isBeginnerFriendly,
      });
    }

    matched.sort((a, b) => {
      if (a.isBeginnerFriendly !== b.isBeginnerFriendly) {
        return a.isBeginnerFriendly ? -1 : 1;
      }
      return b.matchedInterests.length - a.matchedInterests.length;
    });

    return matched.slice(0, limit);
  };

  // Check cache first
  if (!forceRefresh && storage) {
    try {
      const cachedRaw = storage.getItem(ISSUES_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && typeof parsed.timestamp === 'number' && now - parsed.timestamp < ISSUES_CACHE_TTL_MS) {
          const cachedIssues = Array.isArray(parsed.issues) ? filterAndRank(parsed.issues) : [];
          return {
            status: cachedIssues.length > 0 ? 'success' : 'empty',
            issues: cachedIssues,
            fallbackLinks,
            isCached: true,
          };
        }
      }
    } catch {
      // Ignore invalid cache entries
    }
  }

  if (!fetchFn) {
    return {
      status: 'unavailable',
      issues: [],
      fallbackLinks,
      errorMessage: 'Live GitHub issue lookup is currently unavailable.',
    };
  }

  try {
    const response = await fetchFn(GITHUB_ISSUES_API_URL, {
      headers: { Accept: 'application/vnd.github.v3+json' },
    });

    const rateHeader = response.headers?.get?.('x-ratelimit-remaining');
    const rateRemaining = rateHeader !== undefined && rateHeader !== null ? parseInt(rateHeader, 10) : undefined;

    if (response.status === 403 && rateRemaining === 0) {
      return {
        status: 'rate_limited',
        issues: [],
        fallbackLinks,
        errorMessage: 'GitHub API rate limit reached. You can still browse open labelled issues directly on GitHub.',
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        issues: [],
        fallbackLinks,
        errorMessage: `Unable to load live GitHub issues right now (HTTP ${response.status}).`,
      };
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      return {
        status: 'error',
        issues: [],
        fallbackLinks,
        errorMessage: 'Unexpected response format from GitHub issues API.',
      };
    }

    const rawOpenIssues = data.filter(
      (item) => item && !item.pull_request && item.state === 'open' && isSafeGitHubUrl(item.html_url)
    );

    if (storage) {
      try {
        storage.setItem(
          ISSUES_CACHE_KEY,
          JSON.stringify({ timestamp: now, issues: rawOpenIssues })
        );
      } catch {
        // Ignore storage quota errors
      }
    }

    const ranked = filterAndRank(rawOpenIssues);
    return {
      status: ranked.length > 0 ? 'success' : 'empty',
      issues: ranked,
      fallbackLinks,
    };
  } catch (err) {
    return {
      status: 'error',
      issues: [],
      fallbackLinks,
      errorMessage: err?.message || 'GitHub data is temporarily unavailable.',
    };
  }
}

/**
 * Fetches public GitHub events for a contributor handle to detect verified first-time milestones.
 * Safely degrades when GitHub is unreachable, rate-limited, or returns 404.
 *
 * @param {Object} [options]
 * @param {string} options.username
 * @param {typeof fetch} [options.fetchImpl]
 * @param {Storage|null} [options.storage]
 * @param {boolean} [options.forceRefresh]
 * @param {number} [options.now]
 * @returns {Promise<{
 *   status: 'success' | 'empty' | 'rate_limited' | 'not_found' | 'error' | 'unavailable',
 *   events: Object[],
 *   isCached?: boolean,
 *   errorMessage?: string
 * }>}
 */
export async function fetchContributorPublicEvents(options = {}) {
  const rawUsername = typeof options.username === 'string' ? options.username.trim().replace(/^@+/, '') : '';
  if (rawUsername && isBotAccount(rawUsername)) {
    return {
      status: 'empty',
      events: [],
      errorMessage: 'Automated bot accounts are not eligible for contributor onboarding milestones.',
    };
  }

  const username = sanitizeGitHubUsername(rawUsername);
  if (!username) {
    return {
      status: 'error',
      events: [],
      errorMessage: 'Please enter a valid GitHub username.',
    };
  }

  const fetchFn = options.fetchImpl || (typeof window !== 'undefined' ? window.fetch : null);
  const storage = resolveStorage(options.storage);
  const forceRefresh = Boolean(options.forceRefresh);
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const cacheKey = `${EVENTS_CACHE_PREFIX}${username.toLowerCase()}`;

  if (!forceRefresh && storage) {
    try {
      const cachedRaw = storage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed && typeof parsed.timestamp === 'number' && now - parsed.timestamp < EVENTS_CACHE_TTL_MS) {
          const cachedEvents = Array.isArray(parsed.events) ? parsed.events : [];
          return {
            status: cachedEvents.length > 0 ? 'success' : 'empty',
            events: cachedEvents,
            isCached: true,
          };
        }
      }
    } catch {
      // Ignore cache read failures
    }
  }

  if (!fetchFn) {
    return {
      status: 'unavailable',
      events: [],
      errorMessage: 'Live GitHub activity check is currently unavailable.',
    };
  }

  try {
    const response = await fetchFn(
      `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=30`,
      { headers: { Accept: 'application/vnd.github.v3+json' } }
    );

    const rateHeader = response.headers?.get?.('x-ratelimit-remaining');
    const rateRemaining = rateHeader !== undefined && rateHeader !== null ? parseInt(rateHeader, 10) : undefined;

    if (response.status === 404) {
      return {
        status: 'not_found',
        events: [],
        errorMessage: `We could not find public GitHub activity for @${username}.`,
      };
    }

    if (response.status === 403 && rateRemaining === 0) {
      return {
        status: 'rate_limited',
        events: [],
        errorMessage: 'GitHub API rate limit reached. Please try checking your milestones again later.',
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        events: [],
        errorMessage: `GitHub activity lookup failed (HTTP ${response.status}).`,
      };
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      return {
        status: 'error',
        events: [],
        errorMessage: 'Unexpected response format from GitHub events API.',
      };
    }

    const normalizedEvents = data
      .map((item) => normalizeGitHubEvent(item))
      .filter(Boolean);

    if (storage) {
      try {
        storage.setItem(cacheKey, JSON.stringify({ timestamp: now, events: normalizedEvents }));
      } catch {
        // Ignore quota errors
      }
    }

    return {
      status: normalizedEvents.length > 0 ? 'success' : 'empty',
      events: normalizedEvents,
    };
  } catch (err) {
    return {
      status: 'error',
      events: [],
      errorMessage: err?.message || 'Unable to reach GitHub right now.',
    };
  }
}
