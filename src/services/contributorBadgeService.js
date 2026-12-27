/**
 * Evidence-Based Contributor Badge Catalogue & Achievement Service
 *
 * Implements a transparent, reproducible, privacy-safe recognition system for
 * Civic Help Setu that cleanly separates:
 * - Achievement Milestone Badges (BADGE_DEFINITIONS, badgeType: 'milestone'):
 *   Celebrate specific verified contributions across onboarding, documentation,
 *   accessibility, civic research, bug fixing, feature delivery, testing,
 *   security, constructive public code review, and sustained participation.
 * - Contributor Rank Badges (RANK_BADGE_DEFINITIONS, badgeType: 'rank'):
 *   Reflect cumulative weighted standing from contributorRankingService.js
 *   (INITIATE -> APPRENTICE -> BUILDER -> CORE_STEWARD -> FELLOW).
 *
 * Privacy & Fairness Guarantees:
 * - Private review activity and personal data (email, IP, location, private
 *   comments, tokens) are never stored, exported, or displayed.
 * - Automated bot accounts and reverted/revoked/draft/spam events are excluded.
 * - Singular milestone awards are strictly idempotent and cannot be duplicated.
 * - Revocations append immutable tombstones without erasing audit history.
 * - Every badge links to safe GitHub URLs and documents a correction path.
 */

import {
  CONTRIBUTOR_TIERS,
  calculateContributorScore,
  isBotAccount,
  resolveContributorTier
} from './contributorRankingService.js';

export const DEFAULT_REPO_OWNER = 'GoldRay19';
export const DEFAULT_REPO_NAME = 'Civic-Help-Setu';
export const DEFAULT_REPO_URL = `https://github.com/${DEFAULT_REPO_OWNER}/${DEFAULT_REPO_NAME}`;
export const BADGE_SCHEMA_VERSION = '2.0.0';

const PRIVATE_OR_SENSITIVE_KEYS = new Set([
  'email',
  'emails',
  'ip',
  'ipAddress',
  'phone',
  'location',
  'realName',
  'privateReview',
  'privateReviewBody',
  'privateComment',
  'commentBody',
  'token',
  'accessToken',
  'sessionId',
  'rawHeaders',
  'userAgent'
]);

const REVOKED_STATUSES = new Set(['reverted', 'revoked']);
const INVALID_STATUSES = new Set(['draft', 'closed', 'spam', 'invalid', 'rejected', 'unmerged']);
const VALID_MERGED_STATUSES = new Set(['merged', 'approved', 'verified']);
const TRIVIAL_REVIEW_PATTERNS = [/^\s*(lgtm|\+1|looks good|ok|ship it|approved)[.!]*\s*$/i];

/**
 * Achievement Milestone Badge Catalogue (independent of Contributor Ranks).
 */
export const BADGE_DEFINITIONS = Object.freeze({
  FIRST_MERGED_PR: {
    id: 'FIRST_MERGED_PR',
    assetId: 'badge-first-merged-pr',
    name: 'First Voyage',
    badgeType: 'milestone',
    category: 'ONBOARDING',
    categoryLabel: 'First Contribution',
    shape: 'medallion',
    icon: 'Flag',
    palette: {
      enamelStart: '#f59e0b',
      enamelEnd: '#d97706',
      accent: '#fef3c7',
      stroke: '#92400e',
      textLight: '#92400e',
      textDark: '#fcd34d'
    },
    meaning: 'Welcomes a contributor whose first pull request has been verified and merged.',
    description: 'Successfully landed first merged pull request into the codebase',
    criteriaSummary: '1+ verified merged pull request',
    eligibilityRules: [
      'Author is a human contributor account (bots excluded).',
      'At least 1 pull request is merged into the main branch and not reverted.',
      'No spam, draft, or revoked pull requests count toward qualification.'
    ],
    howToEarn: 'Pick an open issue, submit a pull request, and address review feedback until it is merged.',
    thresholds: { mergedPRCount: 1 },
    isSingular: true,
    revocationNote: 'Tombstoned if the sole qualifying pull request is reverted or invalidated.'
  },
  DOC_STEWARD: {
    id: 'DOC_STEWARD',
    assetId: 'badge-doc-steward',
    name: 'Documentation Steward',
    badgeType: 'milestone',
    category: 'KNOWLEDGE',
    categoryLabel: 'Documentation',
    shape: 'bookmark',
    icon: 'BookOpen',
    palette: {
      enamelStart: '#14b8a6',
      enamelEnd: '#0f766e',
      accent: '#ccfbf1',
      stroke: '#115e59',
      textLight: '#0f766e',
      textDark: '#5eead4'
    },
    meaning: 'Celebrates clear guides, setup docs, and contributor knowledge that lower barriers.',
    description: 'Authored or improved 3+ public documentation files or user guides',
    criteriaSummary: '3+ substantive documentation assets updated or authored',
    eligibilityRules: [
      'At least 3 documentation files, guides, or README/docs sections authored or updated.',
      'Changes must be part of merged, non-reverted pull requests.'
    ],
    howToEarn: 'Improve onboarding guides, service explanations, or technical documentation across 3+ files.',
    thresholds: { docsEditedCount: 3 },
    isSingular: true,
    revocationNote: 'Re-evaluated if qualifying documentation PRs are reverted.'
  },
  ACCESSIBILITY_ADVOCATE: {
    id: 'ACCESSIBILITY_ADVOCATE',
    assetId: 'badge-accessibility-advocate',
    name: 'Accessibility Advocate',
    badgeType: 'milestone',
    category: 'INCLUSIVITY',
    categoryLabel: 'Accessibility',
    shape: 'rosette',
    icon: 'Accessibility',
    palette: {
      enamelStart: '#6366f1',
      enamelEnd: '#4338ca',
      accent: '#e0e7ff',
      stroke: '#312e81',
      textLight: '#4338ca',
      textDark: '#a5b4fc'
    },
    meaning: 'Recognizes work that keeps civic tools usable with keyboards, screen readers, and high contrast.',
    description: 'Delivered WCAG 2.1 AA improvements, semantic HTML, or screen reader fixes',
    criteriaSummary: '1+ merged pull request tagged accessibility or a11y',
    eligibilityRules: [
      'At least 1 merged pull request labeled accessibility or a11y.',
      'Includes verified semantic HTML, ARIA, keyboard navigation, contrast, or screen-reader improvements.'
    ],
    howToEarn: 'Fix a focus trap, contrast gap, ARIA label, or screen-reader issue and tag the PR with a11y.',
    thresholds: { accessibilityPRCount: 1 },
    isSingular: true,
    revocationNote: 'Tombstoned if the qualifying accessibility PR is reverted.'
  },
  CIVIC_RESEARCHER: {
    id: 'CIVIC_RESEARCHER',
    assetId: 'badge-civic-researcher',
    name: 'Civic Researcher',
    badgeType: 'milestone',
    category: 'CIVIC_RESEARCH',
    categoryLabel: 'Civic Research',
    shape: 'octagon',
    icon: 'Compass',
    palette: {
      enamelStart: '#ea580c',
      enamelEnd: '#c2410c',
      accent: '#ffedd5',
      stroke: '#7c2d12',
      textLight: '#c2410c',
      textDark: '#fdba74'
    },
    meaning: 'Honors careful verification of public schemes, government sources, eligibility, and civic data.',
    description: 'Verified official civic sources, scheme guides, or public-interest research records',
    criteriaSummary: '1+ merged pull request tagged civic-research, civic-data, or research',
    eligibilityRules: [
      'At least 1 merged pull request labeled civic-research, civic-data, or research.',
      'Source citations or structured civic facts must be publicly verifiable.'
    ],
    howToEarn: 'Research an official scheme, fee rule, or citizen workflow and add verified references.',
    thresholds: { civicResearchPRCount: 1 },
    isSingular: true,
    revocationNote: 'Tombstoned if cited research is found inaccurate and reverted.'
  },
  BUG_SQUASHER: {
    id: 'BUG_SQUASHER',
    assetId: 'badge-bug-squasher',
    name: 'Bug Squasher',
    badgeType: 'milestone',
    category: 'BUG_FIXING',
    categoryLabel: 'Bug Fixing',
    shape: 'hexagon',
    icon: 'Bug',
    palette: {
      enamelStart: '#e11d48',
      enamelEnd: '#be123c',
      accent: '#ffe4e6',
      stroke: '#881337',
      textLight: '#be123c',
      textDark: '#fda4af'
    },
    meaning: 'Rewards steady debugging that restores reliability for citizens and fellow developers.',
    description: 'Resolved 2+ verified bugs or regressions through merged pull requests',
    criteriaSummary: '2+ merged bugfix pull requests',
    eligibilityRules: [
      'At least 2 merged pull requests labeled bug, bugfix, or fix.',
      'Reverted or closed-without-merge pull requests are excluded.'
    ],
    howToEarn: 'Reproduce and resolve verified issues labeled bug in 2+ merged pull requests.',
    thresholds: { mergedBugfixPRs: 2 },
    isSingular: true,
    revocationNote: 'Tombstoned if qualifying bugfix PRs drop below 2 after a revert.'
  },
  FEATURE_BUILDER: {
    id: 'FEATURE_BUILDER',
    assetId: 'badge-feature-builder',
    name: 'Feature Builder',
    badgeType: 'milestone',
    category: 'FEATURE_DELIVERY',
    categoryLabel: 'Feature Delivery',
    shape: 'diamond',
    icon: 'Sparkles',
    palette: {
      enamelStart: '#9333ea',
      enamelEnd: '#7e22ce',
      accent: '#f3e8ff',
      stroke: '#581c87',
      textLight: '#7e22ce',
      textDark: '#d8b4fe'
    },
    meaning: 'Celebrates contributors shipping meaningful, citizen-facing capabilities end to end.',
    description: 'Delivered 2+ verified feature pull requests merged into main',
    criteriaSummary: '2+ merged feature pull requests',
    eligibilityRules: [
      'At least 2 merged pull requests labeled feature or enhancement.',
      'Each feature PR must pass review and remain un-reverted.'
    ],
    howToEarn: 'Build and land 2+ reviewed feature pull requests that solve real citizen needs.',
    thresholds: { mergedFeaturePRs: 2 },
    isSingular: true,
    revocationNote: 'Tombstoned if qualifying feature PRs drop below 2 after a revert.'
  },
  TEST_GUARDIAN: {
    id: 'TEST_GUARDIAN',
    assetId: 'badge-test-guardian',
    name: 'Test Guardian',
    badgeType: 'milestone',
    category: 'RELIABILITY',
    categoryLabel: 'Testing & QA',
    shape: 'shield',
    icon: 'ShieldCheck',
    palette: {
      enamelStart: '#10b981',
      enamelEnd: '#047857',
      accent: '#d1fae5',
      stroke: '#065f46',
      textLight: '#047857',
      textDark: '#6ee7b7'
    },
    meaning: 'Highlights automated tests that protect civic workflows against regressions.',
    description: 'Contributed resilient unit, integration, or smoke test suites',
    criteriaSummary: '5+ verified test cases authored across merged contributions',
    eligibilityRules: [
      'At least 5 passing test cases added in merged unit, integration, or smoke suites.',
      'Tests tied to reverted pull requests are excluded.'
    ],
    howToEarn: 'Add 5+ focused automated test cases that verify edge cases and regressions.',
    thresholds: { testsAuthored: 5 },
    isSingular: true,
    revocationNote: 'Tombstoned if qualifying test suites are reverted below 5 cases.'
  },
  SECURITY_SENTINEL: {
    id: 'SECURITY_SENTINEL',
    assetId: 'badge-security-sentinel',
    name: 'Security Sentinel',
    badgeType: 'milestone',
    category: 'SECURITY',
    categoryLabel: 'Security',
    shape: 'shield-crest',
    icon: 'Lock',
    palette: {
      enamelStart: '#0284c7',
      enamelEnd: '#0369a1',
      accent: '#e0f2fe',
      stroke: '#0c4a6e',
      textLight: '#0369a1',
      textDark: '#7dd3fc'
    },
    meaning: 'Recognizes defensive engineering that protects citizen privacy and app integrity.',
    description: 'Hardened application boundaries, CSP policies, or storage leak guards',
    criteriaSummary: '1+ merged pull request tagged security or hardening',
    eligibilityRules: [
      'At least 1 merged pull request labeled security or hardening.',
      'Public summary never exposes sensitive exploit details or private reports.'
    ],
    howToEarn: 'Fix a security lint issue, tighten input validation, or harden CSP/storage boundaries.',
    thresholds: { securityPRCount: 1 },
    isSingular: true,
    revocationNote: 'Tombstoned if the qualifying hardening patch is reverted.'
  },
  REVIEW_ALLY: {
    id: 'REVIEW_ALLY',
    assetId: 'badge-review-ally',
    name: 'Review Ally',
    badgeType: 'milestone',
    category: 'REVIEW_SUPPORT',
    categoryLabel: 'Review Support',
    shape: 'ribbon-seal',
    icon: 'MessageSquareCheck',
    palette: {
      enamelStart: '#d97706',
      enamelEnd: '#b45309',
      accent: '#fef3c7',
      stroke: '#78350f',
      textLight: '#b45309',
      textDark: '#fbbf24'
    },
    meaning: 'Thanks contributors who strengthen others’ work with thoughtful public code reviews.',
    description: 'Provided 3+ constructive public pull request reviews',
    criteriaSummary: '3+ constructive public code reviews (private reviews excluded)',
    eligibilityRules: [
      'At least 3 public, constructive pull request reviews submitted.',
      'Trivial comments (e.g., "LGTM", "+1") and private review activity are excluded.',
      'Review comment text is never copied into public badge records.'
    ],
    howToEarn: 'Leave actionable, respectful feedback on 3+ open public pull requests.',
    thresholds: { publicReviewsConducted: 3 },
    isSingular: true,
    revocationNote: 'Tombstoned if reviews are retracted or marked invalid.'
  },
  SUSTAINED_STEWARD: {
    id: 'SUSTAINED_STEWARD',
    assetId: 'badge-sustained-steward',
    name: 'Sustained Steward',
    badgeType: 'milestone',
    category: 'SUSTAINED_PARTICIPATION',
    categoryLabel: 'Sustained Participation',
    shape: 'laurel-medallion',
    icon: 'CalendarCheck2',
    palette: {
      enamelStart: '#ca8a04',
      enamelEnd: '#a16207',
      accent: '#fef9c3',
      stroke: '#713f12',
      textLight: '#a16207',
      textDark: '#fde047'
    },
    meaning: 'Celebrates steady, long-term care for the Civic Help Setu community over time.',
    description: 'Maintained verified public contributions across 4+ distinct weeks or 2+ months',
    criteriaSummary: 'Verified activity across 4+ distinct calendar weeks or 2+ distinct months',
    eligibilityRules: [
      'Verified public contribution events span at least 4 distinct ISO weeks or 2 distinct calendar months.',
      'Bursting micro-commits within a single day never qualify.'
    ],
    howToEarn: 'Keep contributing verified improvements across multiple weeks or months.',
    thresholds: { activeWeeks: 4, activeMonths: 2 },
    isSingular: true,
    revocationNote: 'Re-evaluated if reverted events shrink the active contribution span below threshold.'
  }
});

/**
 * Contributor Rank Badge Catalogue (cumulative score tiers from contributorRankingService.js).
 * Kept strictly separate from achievement milestones (BADGE_DEFINITIONS).
 */
export const RANK_BADGE_DEFINITIONS = Object.freeze({
  RANK_INITIATE: {
    id: 'RANK_INITIATE',
    assetId: 'rank-initiate',
    tier: CONTRIBUTOR_TIERS.INITIATE,
    name: 'Initiate',
    badgeType: 'rank',
    category: 'RANK',
    categoryLabel: 'Contributor Rank',
    rankOrder: 1,
    shape: 'crest-ribbon',
    icon: 'Sprout',
    palette: {
      enamelStart: '#78716c',
      enamelEnd: '#57534e',
      accent: '#f5f5f4',
      stroke: '#292524',
      textLight: '#44403c',
      textDark: '#d6d3d1'
    },
    minScore: 0,
    maxScore: 29,
    meaning: 'Starting standing for newcomers exploring and making their first verified contributions.',
    description: 'Cumulative standing tier for 0–29 weighted contribution points',
    criteriaSummary: '0–29 weighted points (contributorRankingService)',
    eligibilityRules: [
      'Computed deterministically by calculateContributorScore().',
      'Automated bot accounts are excluded from ranks.'
    ],
    howToEarn: 'Begin contributing verified issues, docs, reviews, tests, or pull requests.',
    distinctionNote: 'Rank reflects cumulative weighted points and is independent of milestone badges.'
  },
  RANK_APPRENTICE: {
    id: 'RANK_APPRENTICE',
    assetId: 'rank-apprentice',
    tier: CONTRIBUTOR_TIERS.APPRENTICE,
    name: 'Apprentice',
    badgeType: 'rank',
    category: 'RANK',
    categoryLabel: 'Contributor Rank',
    rankOrder: 2,
    shape: 'crest-ribbon',
    icon: 'Hammer',
    palette: {
      enamelStart: '#c2410c',
      enamelEnd: '#9a3412',
      accent: '#ffedd5',
      stroke: '#431407',
      textLight: '#9a3412',
      textDark: '#fdba74'
    },
    minScore: 30,
    maxScore: 74,
    meaning: 'Consistent contributor actively delivering validated improvements.',
    description: 'Cumulative standing tier for 30–74 weighted contribution points',
    criteriaSummary: '30–74 weighted points (contributorRankingService)',
    eligibilityRules: [
      'Weighted score of at least 30 across PRs, docs, reviews, tests, and triage.',
      'Doc and triage caps prevent gaming via micro-edits.'
    ],
    howToEarn: 'Land multiple validated pull requests, reviews, or test additions to reach 30+ points.',
    distinctionNote: 'Rank reflects cumulative weighted points and is independent of milestone badges.'
  },
  RANK_BUILDER: {
    id: 'RANK_BUILDER',
    assetId: 'rank-builder',
    tier: CONTRIBUTOR_TIERS.BUILDER,
    name: 'Builder',
    badgeType: 'rank',
    category: 'RANK',
    categoryLabel: 'Contributor Rank',
    rankOrder: 3,
    shape: 'crest-banner',
    icon: 'Layers',
    palette: {
      enamelStart: '#475569',
      enamelEnd: '#334155',
      accent: '#e2e8f0',
      stroke: '#0f172a',
      textLight: '#334155',
      textDark: '#cbd5e1'
    },
    minScore: 75,
    maxScore: 149,
    meaning: 'Reliable engineer or researcher delivering substantive features, fixes, and tests.',
    description: 'Cumulative standing tier for 75–149 weighted contribution points',
    criteriaSummary: '75–149 weighted points (contributorRankingService)',
    eligibilityRules: [
      'Weighted score of at least 75 from verified, non-spam activity.',
      'Review quality and doc caps apply equally to every contributor.'
    ],
    howToEarn: 'Combine feature/bugfix PRs with tests and constructive reviews to reach 75+ points.',
    distinctionNote: 'Rank reflects cumulative weighted points and is independent of milestone badges.'
  },
  RANK_CORE_STEWARD: {
    id: 'RANK_CORE_STEWARD',
    assetId: 'rank-core-steward',
    tier: CONTRIBUTOR_TIERS.CORE_STEWARD,
    name: 'Core Steward',
    badgeType: 'rank',
    category: 'RANK',
    categoryLabel: 'Contributor Rank',
    rankOrder: 4,
    shape: 'crest-shield',
    icon: 'Award',
    palette: {
      enamelStart: '#d97706',
      enamelEnd: '#92400e',
      accent: '#fef3c7',
      stroke: '#451a03',
      textLight: '#92400e',
      textDark: '#fcd34d'
    },
    minScore: 150,
    maxScore: 299,
    meaning: 'Trusted reviewer and steward guiding quality across Civic Help Setu modules.',
    description: 'Cumulative standing tier for 150–299 weighted contribution points',
    criteriaSummary: '150–299 weighted points (contributorRankingService)',
    eligibilityRules: [
      'Weighted score of at least 150 from verified contributions and reviews.',
      'Scores are explainable down to itemized signal counts.'
    ],
    howToEarn: 'Sustained delivery of reviewed features, fixes, tests, and code reviews to reach 150+ points.',
    distinctionNote: 'Rank reflects cumulative weighted points and is independent of milestone badges.'
  },
  RANK_FELLOW: {
    id: 'RANK_FELLOW',
    assetId: 'rank-fellow',
    tier: CONTRIBUTOR_TIERS.FELLOW,
    name: 'Civic Fellow',
    badgeType: 'rank',
    category: 'RANK',
    categoryLabel: 'Contributor Rank',
    rankOrder: 5,
    shape: 'crest-crown',
    icon: 'Crown',
    palette: {
      enamelStart: '#2563eb',
      enamelEnd: '#1d4ed8',
      accent: '#fef08a',
      stroke: '#1e3a8a',
      textLight: '#1d4ed8',
      textDark: '#93c5fd'
    },
    minScore: 300,
    maxScore: null,
    meaning: 'Long-term pillar supporting repository quality, mentorship, and open civic infrastructure.',
    description: 'Cumulative standing tier for 300+ weighted contribution points',
    criteriaSummary: '300+ weighted points (contributorRankingService)',
    eligibilityRules: [
      'Weighted score of 300 or higher computed transparently from public project activity.',
      'Zero reliance on popularity metrics or arbitrary maintainer votes.'
    ],
    howToEarn: 'Deliver long-term impact across features, bug fixes, tests, reviews, and docs to reach 300+ points.',
    distinctionNote: 'Rank reflects cumulative weighted points and is independent of milestone badges.'
  }
});

/**
 * Returns the full documented badge catalogue with milestones and ranks strictly partitioned.
 */
export function getAllBadgeCatalogue() {
  return {
    schemaVersion: BADGE_SCHEMA_VERSION,
    milestones: Object.values(BADGE_DEFINITIONS),
    ranks: Object.values(RANK_BADGE_DEFINITIONS)
  };
}

/**
 * Resolves a badge definition by ID from either milestone or rank definitions.
 * @param {string} badgeId
 * @returns {Object|null}
 */
export function getBadgeDefinition(badgeId) {
  if (!badgeId) return null;
  return BADGE_DEFINITIONS[badgeId] || RANK_BADGE_DEFINITIONS[badgeId] || null;
}

/**
 * Returns the rank badge definition for a given contributor tier identifier.
 * @param {string} tier
 * @returns {Object}
 */
export function getRankBadgeForTier(tier) {
  const match = Object.values(RANK_BADGE_DEFINITIONS).find((rank) => rank.tier === tier);
  return match || RANK_BADGE_DEFINITIONS.RANK_INITIATE;
}

/**
 * Computes deterministic evidence fingerprint from verification metadata.
 * @param {Object} evidence
 * @returns {string} Hexadecimal hash digest
 */
export function generateEvidenceDigest(evidence = {}) {
  const serialized = JSON.stringify({
    pr: evidence.prNumber ?? null,
    commit: evidence.commitSha ?? null,
    author: evidence.author ?? null,
    timestamp: evidence.timestamp ?? null
  });

  let hash = 0;
  for (let i = 0; i < serialized.length; i++) {
    hash = ((hash << 5) - hash) + serialized.charCodeAt(i);
    hash |= 0;
  }
  return `dig_${Math.abs(hash).toString(16).padStart(8, '0')}`;
}

/**
 * Normalizes a GitHub username consistently for deduplication.
 * @param {string} username
 * @returns {string}
 */
export function normalizeUsername(username = '') {
  if (typeof username !== 'string') return '';
  return username.trim();
}

function getUserKey(username = '') {
  return normalizeUsername(username).toLowerCase();
}

/**
 * Validates and restricts qualifying contribution URLs to safe HTTPS GitHub links.
 * Rejects javascript:, data:, http:, and unrelated external origins.
 * @param {string} url
 * @param {string} [allowedBaseUrl]
 * @returns {string|null}
 */
export function validateContributionUrl(url, allowedBaseUrl = DEFAULT_REPO_URL) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.hostname !== 'github.com') return null;

    if (allowedBaseUrl) {
      const base = new URL(allowedBaseUrl);
      const basePath = base.pathname.replace(/\/+$/, '');
      if (basePath && !parsed.pathname.startsWith(`${basePath}/`) && parsed.pathname !== basePath) {
        return null;
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a verified public URL for a pull request or commit on the target repo.
 * @param {Object} ref
 * @param {string} [repoUrl]
 * @returns {string|null}
 */
export function buildContributionLink({ url, prNumber, commitSha } = {}, repoUrl = DEFAULT_REPO_URL) {
  const validated = validateContributionUrl(url, repoUrl);
  if (validated) return validated;

  const base = repoUrl.replace(/\/+$/, '');
  if (Number.isInteger(Number(prNumber)) && Number(prNumber) > 0) {
    return validateContributionUrl(`${base}/pull/${Number(prNumber)}`, repoUrl);
  }
  if (typeof commitSha === 'string' && /^[a-f0-9]{7,40}$/i.test(commitSha.trim())) {
    return validateContributionUrl(`${base}/commit/${commitSha.trim()}`, repoUrl);
  }
  return null;
}

/**
 * Removes private, personal, or sensitive keys before storing, exporting, or displaying evidence.
 * @param {Object} evidence
 * @param {string} [repoUrl]
 * @returns {Object}
 */
export function sanitizeEvidence(evidence = {}, repoUrl = DEFAULT_REPO_URL) {
  if (!evidence || typeof evidence !== 'object') return {};

  const prNumber = Number.isInteger(Number(evidence.prNumber)) && Number(evidence.prNumber) > 0
    ? Number(evidence.prNumber)
    : undefined;
  const commitSha = typeof evidence.commitSha === 'string' && evidence.commitSha.trim()
    ? evidence.commitSha.trim()
    : undefined;

  const qualifyingLinks = [];
  if (Array.isArray(evidence.qualifyingLinks)) {
    for (const item of evidence.qualifyingLinks) {
      if (typeof item === 'string') {
        const safeUrl = validateContributionUrl(item, repoUrl);
        if (safeUrl) qualifyingLinks.push({ label: 'Verified contribution', url: safeUrl });
      } else if (item && typeof item === 'object') {
        const safeUrl = buildContributionLink(item, repoUrl);
        if (safeUrl) {
          qualifyingLinks.push({
            label: typeof item.label === 'string' && item.label.trim()
              ? item.label.trim()
              : (item.prNumber ? `PR #${item.prNumber}` : 'Verified contribution'),
            url: safeUrl
          });
        }
      }
    }
  } else {
    const fallbackUrl = buildContributionLink({ url: evidence.url, prNumber, commitSha }, repoUrl);
    if (fallbackUrl) {
      qualifyingLinks.push({
        label: prNumber ? `PR #${prNumber}` : (commitSha ? `Commit ${commitSha.slice(0, 7)}` : 'Verified contribution'),
        url: fallbackUrl
      });
    }
  }

  // Deduplicate qualifying links by URL
  const seenUrls = new Set();
  const dedupedLinks = qualifyingLinks.filter((entry) => {
    if (seenUrls.has(entry.url)) return false;
    seenUrls.add(entry.url);
    return true;
  });

  const clean = {
    ...(prNumber !== undefined ? { prNumber } : {}),
    ...(commitSha !== undefined ? { commitSha } : {}),
    qualifyingLinks: dedupedLinks
  };

  // Explicitly ensure no private/sensitive fields ever leak in even if future fields are added
  for (const key of PRIVATE_OR_SENSITIVE_KEYS) {
    if (key in clean) delete clean[key];
  }

  return clean;
}

/**
 * Formats an ISO or millisecond earning timestamp safely for display.
 * @param {number|string|null|undefined} timestamp
 * @returns {string}
 */
export function formatEarnedDate(timestamp) {
  if (timestamp === null || timestamp === undefined || timestamp === '') return 'Date unavailable';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

function toTimestampMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function getIsoWeekKey(timestampMs) {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return null;
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function getMonthKey(timestampMs) {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return null;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function normalizeTags(event = {}) {
  const raw = Array.isArray(event.tags)
    ? event.tags
    : (Array.isArray(event.labels) ? event.labels : []);
  return raw
    .filter((tag) => typeof tag === 'string')
    .map((tag) => tag.trim().toLowerCase());
}

function hasAnyTag(tags, candidates) {
  return tags.some((tag) => candidates.includes(tag));
}

function isTrivialReview(event = {}) {
  if (event.isConstructive === false) return true;
  if (typeof event.commentBody === 'string' && TRIVIAL_REVIEW_PATTERNS.some((re) => re.test(event.commentBody))) {
    return true;
  }
  return false;
}

/**
 * Validates whether an activity summary satisfies milestone badge awarding criteria.
 * @param {string} badgeId Target milestone badge identifier
 * @param {Object} activity Submission activity record
 * @returns {Object} Award qualification verdict with explanation and progress
 */
export function evaluateBadgeCriteria(badgeId, activity = {}) {
  const badgeDef = BADGE_DEFINITIONS[badgeId];
  if (!badgeDef) {
    return {
      qualified: false,
      reason: `Unknown badge identifier: ${badgeId}`,
      explanation: 'Only defined achievement milestone badges can be evaluated.'
    };
  }

  const {
    mergedPRCount = 0,
    docsEditedCount = 0,
    hasAccessibilityTag = false,
    accessibilityPRCount = 0,
    hasCivicResearchTag = false,
    civicResearchPRCount = 0,
    mergedBugfixPRs = 0,
    bugfixPRCount = 0,
    mergedFeaturePRs = 0,
    featurePRCount = 0,
    hasSecurityTag = false,
    securityPRCount = 0,
    testsAuthored = 0,
    publicReviewsConducted = 0,
    activeWeeks = 0,
    activeMonths = 0
  } = activity;

  const totalA11y = Number(accessibilityPRCount) + (hasAccessibilityTag && Number(accessibilityPRCount) === 0 ? 1 : 0);
  const totalResearch = Number(civicResearchPRCount) + (hasCivicResearchTag && Number(civicResearchPRCount) === 0 ? 1 : 0);
  const totalBugfix = Math.max(Number(mergedBugfixPRs) || 0, Number(bugfixPRCount) || 0);
  const totalFeature = Math.max(Number(mergedFeaturePRs) || 0, Number(featurePRCount) || 0);
  const totalSecurity = Number(securityPRCount) + (hasSecurityTag && Number(securityPRCount) === 0 ? 1 : 0);
  const totalDocs = Number(docsEditedCount) || 0;
  const totalTests = Number(testsAuthored) || 0;
  const totalReviews = Number(publicReviewsConducted) || 0;
  const totalMerged = Number(mergedPRCount) || 0;
  const totalWeeks = Number(activeWeeks) || 0;
  const totalMonths = Number(activeMonths) || 0;

  switch (badgeId) {
    case 'FIRST_MERGED_PR':
      return totalMerged >= 1
        ? {
            qualified: true,
            reason: 'Contributor has at least 1 merged pull request',
            explanation: `Earned after landing ${totalMerged} verified merged pull request${totalMerged === 1 ? '' : 's'}.`,
            progress: { current: Math.min(totalMerged, 1), target: 1 }
          }
        : {
            qualified: false,
            reason: 'Requires at least 1 merged pull request',
            explanation: 'Land your first reviewed pull request into main to unlock this badge.',
            progress: { current: 0, target: 1 }
          };

    case 'DOC_STEWARD':
      return totalDocs >= 3
        ? {
            qualified: true,
            reason: 'Authored/edited 3 or more documentation assets',
            explanation: `Earned for improving ${totalDocs} public documentation files or user guides.`,
            progress: { current: Math.min(totalDocs, 3), target: 3 }
          }
        : {
            qualified: false,
            reason: `Requires 3 documentation assets; found ${totalDocs}`,
            explanation: `Update ${3 - totalDocs} more documentation file${3 - totalDocs === 1 ? '' : 's'} in merged PRs.`,
            progress: { current: totalDocs, target: 3 }
          };

    case 'ACCESSIBILITY_ADVOCATE':
      return totalA11y >= 1
        ? {
            qualified: true,
            reason: 'Completed verified accessibility/WCAG improvement',
            explanation: `Earned for ${totalA11y} merged accessibility/a11y contribution${totalA11y === 1 ? '' : 's'}.`,
            progress: { current: 1, target: 1 }
          }
        : {
            qualified: false,
            reason: 'Requires PR tagged with accessibility or a11y labels',
            explanation: 'Land a merged pull request labeled accessibility or a11y.',
            progress: { current: 0, target: 1 }
          };

    case 'CIVIC_RESEARCHER':
      return totalResearch >= 1
        ? {
            qualified: true,
            reason: 'Completed verified civic research or public data contribution',
            explanation: `Earned for ${totalResearch} verified civic research or data contribution${totalResearch === 1 ? '' : 's'}.`,
            progress: { current: 1, target: 1 }
          }
        : {
            qualified: false,
            reason: 'Requires PR tagged with civic-research, civic-data, or research labels',
            explanation: 'Contribute a merged guide or dataset tagged civic-research, civic-data, or research.',
            progress: { current: 0, target: 1 }
          };

    case 'BUG_SQUASHER':
      return totalBugfix >= 2
        ? {
            qualified: true,
            reason: 'Resolved 2 or more verified bugs via merged pull requests',
            explanation: `Earned for resolving ${totalBugfix} verified bugfix pull requests.`,
            progress: { current: 2, target: 2 }
          }
        : {
            qualified: false,
            reason: `Requires at least 2 merged bugfix PRs; found ${totalBugfix}`,
            explanation: `Merge ${2 - totalBugfix} more PR${2 - totalBugfix === 1 ? '' : 's'} labeled bug, bugfix, or fix.`,
            progress: { current: totalBugfix, target: 2 }
          };

    case 'FEATURE_BUILDER':
      return totalFeature >= 2
        ? {
            qualified: true,
            reason: 'Delivered 2 or more verified feature pull requests',
            explanation: `Earned for shipping ${totalFeature} verified feature pull requests.`,
            progress: { current: 2, target: 2 }
          }
        : {
            qualified: false,
            reason: `Requires at least 2 merged feature PRs; found ${totalFeature}`,
            explanation: `Merge ${2 - totalFeature} more PR${2 - totalFeature === 1 ? '' : 's'} labeled feature or enhancement.`,
            progress: { current: totalFeature, target: 2 }
          };

    case 'TEST_GUARDIAN':
      return totalTests >= 5
        ? {
            qualified: true,
            reason: 'Contributed 5 or more comprehensive test cases',
            explanation: `Earned for authoring ${totalTests} verified automated test cases.`,
            progress: { current: 5, target: 5 }
          }
        : {
            qualified: false,
            reason: `Requires at least 5 test cases; found ${totalTests}`,
            explanation: `Add ${5 - totalTests} more verified test case${5 - totalTests === 1 ? '' : 's'} in merged PRs.`,
            progress: { current: totalTests, target: 5 }
          };

    case 'SECURITY_SENTINEL':
      return totalSecurity >= 1
        ? {
            qualified: true,
            reason: 'Landed verified security defense or hardening patch',
            explanation: `Earned for ${totalSecurity} merged security hardening patch${totalSecurity === 1 ? '' : 'es'}.`,
            progress: { current: 1, target: 1 }
          }
        : {
            qualified: false,
            reason: 'Requires PR tagged with security hardening labels',
            explanation: 'Land a merged PR tagged security or hardening.',
            progress: { current: 0, target: 1 }
          };

    case 'REVIEW_ALLY':
      return totalReviews >= 3
        ? {
            qualified: true,
            reason: 'Completed 3 or more constructive public code reviews',
            explanation: `Earned for ${totalReviews} constructive public code reviews (private reviews excluded).`,
            progress: { current: 3, target: 3 }
          }
        : {
            qualified: false,
            reason: `Requires at least 3 constructive public reviews; found ${totalReviews}`,
            explanation: `Complete ${3 - totalReviews} more constructive public pull request review${3 - totalReviews === 1 ? '' : 's'}.`,
            progress: { current: totalReviews, target: 3 }
          };

    case 'SUSTAINED_STEWARD':
      if (totalWeeks >= 4 || totalMonths >= 2) {
        const span = totalMonths >= 2
          ? `${totalMonths} distinct months`
          : `${totalWeeks} distinct weeks`;
        return {
          qualified: true,
          reason: `Sustained verified contributions across ${span}`,
          explanation: `Earned for steady public contributions spanning ${span}.`,
          progress: {
            current: totalMonths >= 2 ? 2 : Math.min(totalWeeks, 4),
            target: totalMonths >= 2 ? 2 : 4
          }
        };
      }
      return {
        qualified: false,
        reason: `Requires 4 active weeks or 2 active months; found ${totalWeeks} weeks, ${totalMonths} months`,
        explanation: 'Contribute verified activity across 4 distinct weeks or 2 distinct calendar months.',
        progress: { current: totalWeeks, target: 4 }
      };

    default:
      return {
        qualified: false,
        reason: 'Unsupported rule criteria',
        explanation: 'No evaluation rule is registered for this badge.'
      };
  }
}

/**
 * Evaluates a contributor's rank badge independently from milestone badges.
 * Delegates scoring strictly to contributorRankingService.js so rank rules never drift.
 * @param {Object|number} signalsOrScore
 * @returns {Object}
 */
export function evaluateRankBadge(signalsOrScore = {}) {
  if (typeof signalsOrScore === 'number') {
    const safeScore = Math.max(0, Number.isFinite(signalsOrScore) ? signalsOrScore : 0);
    const tier = resolveContributorTier(safeScore);
    const rankBadge = getRankBadgeForTier(tier);
    return {
      badgeType: 'rank',
      badgeId: rankBadge.id,
      tier,
      name: rankBadge.name,
      totalScore: safeScore,
      isBot: false,
      explanation: `Rank ${rankBadge.name} reflects ${safeScore} cumulative weighted points.`,
      definition: rankBadge
    };
  }

  const scored = calculateContributorScore(signalsOrScore);
  if (scored.isBot) {
    return {
      badgeType: 'rank',
      badgeId: null,
      tier: null,
      name: null,
      totalScore: 0,
      isBot: true,
      explanation: scored.rationale,
      definition: null
    };
  }

  const rankBadge = getRankBadgeForTier(scored.tier);
  return {
    badgeType: 'rank',
    badgeId: rankBadge.id,
    tier: scored.tier,
    name: rankBadge.name,
    totalScore: scored.totalScore,
    isBot: false,
    breakdown: scored.breakdown,
    explanation: `Rank ${rankBadge.name} (${scored.totalScore} pts) from verified code, reviews, documentation, tests, and triage.`,
    definition: rankBadge
  };
}

/**
 * Reproducibly evaluates all milestone badges AND rank standing from raw verified project events.
 * Order-independent: replaying identical events in any order yields identical awards and digests.
 * Strictly excludes bots, private reviews, reverted/revoked/invalid/draft/spam events, and duplicates.
 *
 * @param {string} username Contributor GitHub handle
 * @param {Array<Object>} rawEvents Verified project activity events
 * @param {Object} [options]
 * @returns {Object} Deterministic evaluation snapshot
 */
export function evaluateContributorBadges(username, rawEvents = [], options = {}) {
  const cleanUser = normalizeUsername(username);
  const repoUrl = options.repoUrl || DEFAULT_REPO_URL;

  if (!cleanUser || isBotAccount(cleanUser)) {
    return {
      username: cleanUser,
      isBot: true,
      summary: null,
      milestones: [],
      rank: evaluateRankBadge({ username: cleanUser || 'bot' }),
      excludedEvents: [],
      deduplicatedCount: 0
    };
  }

  const userKey = getUserKey(cleanUser);
  const events = Array.isArray(rawEvents) ? rawEvents : [];

  // Pass 1: Identify any reverted or revoked PRs / event IDs regardless of input order
  const revokedPrs = new Set();
  const revokedEventIds = new Set();
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    const status = String(ev.status || '').trim().toLowerCase();
    if (REVOKED_STATUSES.has(status)) {
      if (ev.prNumber !== undefined && ev.prNumber !== null) revokedPrs.add(Number(ev.prNumber));
      if (ev.eventId) revokedEventIds.add(String(ev.eventId));
    }
  }

  // Pass 2: Normalize, filter, and deduplicate valid events for this contributor
  const seenKeys = new Set();
  const seenPrKeys = new Set();
  const validEvents = [];
  const excludedEvents = [];
  let deduplicatedCount = 0;

  for (const ev of events) {
    if (!ev || typeof ev !== 'object') {
      excludedEvents.push({ reason: 'malformed_event' });
      continue;
    }

    const evUser = normalizeUsername(ev.username || cleanUser);
    if (getUserKey(evUser) !== userKey) continue;

    if (ev.isPrivate === true || String(ev.visibility || '').toLowerCase() === 'private') {
      excludedEvents.push({ eventId: ev.eventId || null, reason: 'private_activity_excluded' });
      continue;
    }

    const status = String(ev.status || 'merged').trim().toLowerCase();
    if (REVOKED_STATUSES.has(status)) {
      excludedEvents.push({
        eventId: ev.eventId || null,
        prNumber: ev.prNumber ?? null,
        reason: 'reverted_or_revoked'
      });
      continue;
    }

    if (INVALID_STATUSES.has(status) || !VALID_MERGED_STATUSES.has(status)) {
      excludedEvents.push({
        eventId: ev.eventId || null,
        prNumber: ev.prNumber ?? null,
        reason: `invalid_status_${status || 'unknown'}`
      });
      continue;
    }

    const prNum = Number.isInteger(Number(ev.prNumber)) && Number(ev.prNumber) > 0
      ? Number(ev.prNumber)
      : null;

    if ((prNum && revokedPrs.has(prNum)) || (ev.eventId && revokedEventIds.has(String(ev.eventId)))) {
      excludedEvents.push({
        eventId: ev.eventId || null,
        prNumber: prNum,
        reason: 'qualifying_pr_reverted'
      });
      continue;
    }

    const type = String(ev.type || 'merged_pr').trim().toLowerCase();
    if (type === 'code_review' && isTrivialReview(ev)) {
      excludedEvents.push({
        eventId: ev.eventId || null,
        prNumber: prNum,
        reason: 'non_constructive_review'
      });
      continue;
    }

    const ts = toTimestampMs(ev.timestamp);
    const prKey = prNum && type !== 'code_review' ? `pr:${type}:${prNum}` : null;
    const dedupeKey = ev.eventId
      ? `id:${ev.eventId}`
      : (prKey || `sig:${type}:${prNum || ''}:${ev.commitSha || ''}:${ts}`);

    if (seenKeys.has(dedupeKey) || (prKey && seenPrKeys.has(prKey))) {
      deduplicatedCount += 1;
      continue;
    }
    seenKeys.add(dedupeKey);
    if (prKey) seenPrKeys.add(prKey);

    validEvents.push({
      dedupeKey,
      eventId: ev.eventId || null,
      type,
      prNumber: prNum,
      commitSha: typeof ev.commitSha === 'string' ? ev.commitSha.trim() : null,
      url: buildContributionLink(ev, repoUrl),
      timestamp: ts,
      tags: normalizeTags(ev),
      docsEditedCount: Number(ev.docsEditedCount) || 0,
      testsAuthored: Number(ev.testsAuthored) || 0
    });
  }

  // Deterministic ordering by timestamp then key
  validEvents.sort((a, b) => (a.timestamp - b.timestamp) || a.dedupeKey.localeCompare(b.dedupeKey));

  // Pass 3: Aggregate objective signals and track qualifying evidence per badge
  const summary = {
    mergedPRCount: 0,
    docsEditedCount: 0,
    accessibilityPRCount: 0,
    civicResearchPRCount: 0,
    mergedBugfixPRs: 0,
    mergedFeaturePRs: 0,
    securityPRCount: 0,
    testsAuthored: 0,
    publicReviewsConducted: 0,
    issuesTriaged: 0,
    activeWeeks: 0,
    activeMonths: 0
  };

  const activeWeekSet = new Set();
  const activeMonthSet = new Set();
  const evidenceByBadge = new Map();

  const pushEvidence = (badgeId, ev) => {
    const list = evidenceByBadge.get(badgeId) || [];
    list.push(ev);
    evidenceByBadge.set(badgeId, list);
  };

  for (const ev of validEvents) {
    if (ev.timestamp > 0) {
      const weekKey = getIsoWeekKey(ev.timestamp);
      const monthKey = getMonthKey(ev.timestamp);
      if (weekKey) activeWeekSet.add(weekKey);
      if (monthKey) activeMonthSet.add(monthKey);
      pushEvidence('SUSTAINED_STEWARD', ev);
    }

    if (ev.type === 'code_review') {
      summary.publicReviewsConducted += 1;
      pushEvidence('REVIEW_ALLY', ev);
      continue;
    }

    if (ev.type === 'issue_triage') {
      summary.issuesTriaged += 1;
      continue;
    }

    if (ev.type === 'doc_update') {
      const docCount = ev.docsEditedCount > 0 ? ev.docsEditedCount : 1;
      summary.docsEditedCount += docCount;
      pushEvidence('DOC_STEWARD', ev);
      continue;
    }

    if (ev.type === 'test_suite') {
      const testCount = ev.testsAuthored > 0 ? ev.testsAuthored : 1;
      summary.testsAuthored += testCount;
      pushEvidence('TEST_GUARDIAN', ev);
      continue;
    }

    // merged_pr (default)
    summary.mergedPRCount += 1;
    pushEvidence('FIRST_MERGED_PR', ev);

    if (ev.docsEditedCount > 0 || hasAnyTag(ev.tags, ['docs', 'documentation'])) {
      summary.docsEditedCount += ev.docsEditedCount > 0 ? ev.docsEditedCount : 1;
      pushEvidence('DOC_STEWARD', ev);
    }

    if (hasAnyTag(ev.tags, ['accessibility', 'a11y'])) {
      summary.accessibilityPRCount += 1;
      pushEvidence('ACCESSIBILITY_ADVOCATE', ev);
    }

    if (hasAnyTag(ev.tags, ['civic-research', 'civic-data', 'research'])) {
      summary.civicResearchPRCount += 1;
      pushEvidence('CIVIC_RESEARCHER', ev);
    }

    if (hasAnyTag(ev.tags, ['bug', 'bugfix', 'fix'])) {
      summary.mergedBugfixPRs += 1;
      pushEvidence('BUG_SQUASHER', ev);
    }

    if (hasAnyTag(ev.tags, ['feature', 'enhancement'])) {
      summary.mergedFeaturePRs += 1;
      pushEvidence('FEATURE_BUILDER', ev);
    }

    if (hasAnyTag(ev.tags, ['security', 'hardening'])) {
      summary.securityPRCount += 1;
      pushEvidence('SECURITY_SENTINEL', ev);
    }

    if (ev.testsAuthored > 0 || hasAnyTag(ev.tags, ['test', 'testing', 'qa'])) {
      summary.testsAuthored += ev.testsAuthored > 0 ? ev.testsAuthored : 1;
      pushEvidence('TEST_GUARDIAN', ev);
    }
  }

  summary.activeWeeks = activeWeekSet.size;
  summary.activeMonths = activeMonthSet.size;

  // Evaluate milestone badges in stable catalogue order
  const milestones = [];
  for (const def of Object.values(BADGE_DEFINITIONS)) {
    const verdict = evaluateBadgeCriteria(def.id, summary);
    if (!verdict.qualified) continue;

    const supporting = evidenceByBadge.get(def.id) || [];
    const anchor = supporting[0] || validEvents[0] || {};
    const qualifyingLinks = supporting
      .map((item) => ({
        label: item.prNumber ? `PR #${item.prNumber}` : (item.commitSha ? `Commit ${item.commitSha.slice(0, 7)}` : 'Verified contribution'),
        prNumber: item.prNumber,
        commitSha: item.commitSha,
        url: item.url
      }))
      .filter((item) => Boolean(item.url));

    const cleanEvidence = sanitizeEvidence({
      prNumber: anchor.prNumber,
      commitSha: anchor.commitSha,
      qualifyingLinks
    }, repoUrl);

    milestones.push({
      badgeId: def.id,
      badgeType: 'milestone',
      badgeName: def.name,
      category: def.category,
      username: cleanUser,
      status: 'earned',
      awardedAt: anchor.timestamp || 0,
      explanation: verdict.explanation,
      reason: verdict.reason,
      evidence: {
        ...cleanEvidence,
        digest: generateEvidenceDigest({
          prNumber: cleanEvidence.prNumber,
          commitSha: cleanEvidence.commitSha,
          author: cleanUser,
          timestamp: anchor.timestamp || 0
        })
      }
    });
  }

  // Evaluate rank badge independently using contributorRankingService
  const rank = evaluateRankBadge({
    username: cleanUser,
    mergedFeaturePRs: summary.mergedFeaturePRs,
    mergedBugfixPRs: summary.mergedBugfixPRs,
    mergedDocPRs: summary.docsEditedCount,
    reviewsConducted: summary.publicReviewsConducted,
    testsAdded: summary.testsAuthored,
    issuesTriaged: summary.issuesTriaged
  });

  return {
    username: cleanUser,
    isBot: false,
    summary,
    milestones,
    rank,
    excludedEvents,
    deduplicatedCount
  };
}

/**
 * Generates a structured, privacy-safe correction/appeal request payload when
 * a contributor believes a badge is missing or awarded in error.
 */
export function createCorrectionRequestPayload({
  username,
  badgeId,
  issueType = 'missing_badge',
  reason = '',
  prNumbers = [],
  repoUrl = DEFAULT_REPO_URL
} = {}) {
  const cleanUser = normalizeUsername(username);
  const safePrs = Array.isArray(prNumbers)
    ? Array.from(new Set(prNumbers.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0)))
    : [];
  const base = repoUrl.replace(/\/+$/, '');
  const title = issueType === 'incorrect_award'
    ? `[Badge Correction] Review award ${badgeId || 'badge'} for @${cleanUser || 'contributor'}`
    : `[Badge Correction] Missing ${badgeId || 'badge'} for @${cleanUser || 'contributor'}`;

  const bodyLines = [
    '### Contributor Badge Correction Request',
    `- **GitHub Handle:** ${cleanUser ? `@${cleanUser}` : 'Provide handle'}`,
    `- **Badge ID:** ${badgeId || 'Specify badge ID'}`,
    `- **Request Type:** ${issueType === 'incorrect_award' ? 'Incorrect or outdated award' : 'Missing earned badge'}`,
    `- **Qualifying PRs:** ${safePrs.length > 0 ? safePrs.map((n) => `#${n}`).join(', ') : 'None provided yet'}`,
    `- **Notes:** ${String(reason || '').trim() || 'Please share public PR links only (do not post personal data or private reviews).'}`,
    '',
    '_Note: Do not include emails, phone numbers, addresses, or private review contents._'
  ];

  const issueUrl = `${base}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

  return {
    username: cleanUser,
    badgeId: badgeId || null,
    issueType: issueType === 'incorrect_award' ? 'incorrect_award' : 'missing_badge',
    prNumbers: safePrs,
    title,
    issueUrl: validateContributionUrl(issueUrl, repoUrl) || `${base}/issues/new`
  };
}

export class ContributorBadgeLedger {
  constructor(options = {}) {
    this.repoUrl = options.repoUrl || DEFAULT_REPO_URL;
    this.ledger = new Map(); // normalizedKey -> Array<BadgeGrant>
    this.ranks = new Map(); // normalizedKey -> RankEvaluation
    this.auditLog = new Map(); // normalizedKey -> Array<AuditEntry>
  }

  _appendAudit(userKey, entry) {
    const log = this.auditLog.get(userKey) || [];
    log.push(entry);
    this.auditLog.set(userKey, log);
  }

  /**
   * Awards an evidence-backed milestone badge to a contributor (idempotent).
   * @param {string} username Contributor GitHub handle
   * @param {string} badgeId Milestone badge definition ID
   * @param {Object} evidence Supporting proof metadata (sanitized before storage)
   * @returns {Object} Awarded badge record
   */
  awardBadge(username, badgeId, evidence = {}) {
    if (!BADGE_DEFINITIONS[badgeId]) {
      throw new Error(`Invalid badge ID: ${badgeId}`);
    }

    const cleanUser = normalizeUsername(username);
    if (!cleanUser) {
      throw new Error('Contributor username is required');
    }
    if (isBotAccount(cleanUser)) {
      throw new Error(`Automated bot accounts cannot receive badges: ${cleanUser}`);
    }

    const userKey = getUserKey(cleanUser);
    const userBadges = this.ledger.get(userKey) || [];

    // Prevent duplicate awarding of active singular lifetime badges
    const existingActive = userBadges.find((b) => b.badgeId === badgeId && !b.revoked);
    if (existingActive) {
      return existingActive;
    }

    const awardedAt = evidence.timestamp || Date.now();
    const sanitized = sanitizeEvidence(evidence, this.repoUrl);
    const def = BADGE_DEFINITIONS[badgeId];

    const record = {
      badgeId,
      badgeType: 'milestone',
      badgeName: def.name,
      category: def.category,
      username: cleanUser,
      status: 'earned',
      awardedAt,
      revoked: false,
      explanation: evidence.explanation || def.description,
      evidence: {
        ...sanitized,
        digest: generateEvidenceDigest({
          prNumber: sanitized.prNumber,
          commitSha: sanitized.commitSha,
          author: cleanUser,
          timestamp: awardedAt
        })
      }
    };

    userBadges.push(record);
    this.ledger.set(userKey, userBadges);
    this._appendAudit(userKey, {
      action: 'AWARDED',
      badgeId,
      timestamp: awardedAt,
      digest: record.evidence.digest
    });
    return record;
  }

  /**
   * Revokes an earned badge by recording an immutable tombstone without erasing audit history.
   * @param {string} username
   * @param {string} badgeId
   * @param {Object} details
   * @returns {Object|null}
   */
  revokeBadge(username, badgeId, details = {}) {
    const userKey = getUserKey(username);
    const userBadges = this.ledger.get(userKey) || [];
    const target = userBadges.find((b) => b.badgeId === badgeId && !b.revoked);
    if (!target) return null;

    const revokedAt = details.revokedAt || Date.now();
    target.revoked = true;
    target.status = 'revoked';
    target.tombstone = {
      reason: String(details.reason || 'Qualifying contribution was reverted or invalidated').trim(),
      revokedAt,
      revertedPrNumber: details.revertedPrNumber ? Number(details.revertedPrNumber) : null
    };

    this._appendAudit(userKey, {
      action: 'REVOKED',
      badgeId,
      timestamp: revokedAt,
      reason: target.tombstone.reason,
      revertedPrNumber: target.tombstone.revertedPrNumber
    });

    return target;
  }

  /**
   * Reconciles a contributor's milestones and rank deterministically from verified activity events.
   * Revokes previously earned milestone badges that no longer qualify after reverts/invalidations.
   * @param {string} username
   * @param {Array<Object>} events
   * @param {Object} [options]
   * @returns {Object}
   */
  reconcileFromActivity(username, events = [], options = {}) {
    const evaluation = evaluateContributorBadges(username, events, {
      repoUrl: options.repoUrl || this.repoUrl
    });
    const userKey = getUserKey(username);

    if (evaluation.isBot) {
      return evaluation;
    }

    const qualifiedIds = new Set(evaluation.milestones.map((m) => m.badgeId));

    // Tombstone previously active badges that no longer qualify
    const current = this.ledger.get(userKey) || [];
    for (const grant of current) {
      if (!grant.revoked && !qualifiedIds.has(grant.badgeId)) {
        this.revokeBadge(evaluation.username, grant.badgeId, {
          reason: 'Qualifying activity no longer meets badge criteria after reconciliation',
          revokedAt: options.reconciledAt || Date.now(),
          revertedPrNumber: grant.evidence?.prNumber || null
        });
      }
    }

    // Award newly qualified milestones (idempotent if already active)
    for (const milestone of evaluation.milestones) {
      this.awardBadge(evaluation.username, milestone.badgeId, {
        prNumber: milestone.evidence.prNumber,
        commitSha: milestone.evidence.commitSha,
        qualifyingLinks: milestone.evidence.qualifyingLinks,
        timestamp: milestone.awardedAt,
        explanation: milestone.explanation
      });
    }

    // Store rank evaluation separately from milestones
    this.ranks.set(userKey, evaluation.rank);

    return evaluation;
  }

  /**
   * Returns milestone badges for a contributor (active only by default).
   * @param {string} username
   * @param {Object} [options]
   * @returns {Array<Object>}
   */
  getBadgesForUser(username, options = {}) {
    const userBadges = this.ledger.get(getUserKey(username)) || [];
    if (options.includeRevoked) return [...userBadges];
    return userBadges.filter((b) => !b.revoked);
  }

  getMilestonesForUser(username, options = {}) {
    return this.getBadgesForUser(username, options);
  }

  getRankForUser(username) {
    return this.ranks.get(getUserKey(username)) || null;
  }

  getAuditLog(username) {
    return [...(this.auditLog.get(getUserKey(username)) || [])];
  }

  /**
   * Exports a privacy-safe portable JSON record separating milestones, tombstones, and rank.
   * @param {string} username
   * @returns {Object}
   */
  exportPortableRecord(username) {
    const cleanUser = normalizeUsername(username);
    const allBadges = this.getBadgesForUser(cleanUser, { includeRevoked: true });
    return {
      schemaVersion: BADGE_SCHEMA_VERSION,
      repository: this.repoUrl,
      username: cleanUser,
      milestones: allBadges.filter((b) => !b.revoked),
      revokedMilestones: allBadges.filter((b) => b.revoked),
      rank: this.getRankForUser(cleanUser),
      auditLog: this.getAuditLog(cleanUser)
    };
  }
}
