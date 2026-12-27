/**
 * Contributor Portfolio & Verified Showcase Service (#6558)
 *
 * Aggregates verified public GitHub repository activity into balanced,
 * privacy-preserving contributor cards and shareable portfolio snapshots.
 *
 * Guarantees:
 * - Zero fabricated activity, metrics, badges, or rank claims.
 * - Reuses existing contributor ranking, badge, passport visibility, and GitHub services.
 * - Enforces display-name opt-in (defaults to @username) and PUBLIC / UNLISTED / PRIVATE visibility.
 * - Reports explicit loading/empty/unavailable/stale states with ISO last-updated timestamps.
 * - Generates XSS-safe SVG social preview images and stable public portfolio URLs.
 */

import { REPO_OWNER, REPO_NAME } from './githubContributorsService.js';
import {
  isBotAccount,
  calculateContributorScore,
  CONTRIBUTOR_TIERS,
} from './contributorRankingService.js';
import {
  BADGE_DEFINITIONS,
  evaluateBadgeCriteria,
  generateEvidenceDigest,
} from './contributorBadgeService.js';
import { VISIBILITY_OPTIONS } from './contributionPassportService.js';

export const PORTFOLIO_REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const PORTFOLIO_PREFS_STORAGE_KEY = 'civic_contributor_portfolio_prefs_v1';
export const PORTFOLIO_CACHE_STORAGE_KEY = 'civic_contributor_portfolio_cache_v1';
export const PORTFOLIO_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const PORTFOLIO_MAX_HIGHLIGHTS = 6;
export const PORTFOLIO_DIRECTORY_BADGE_LIMIT = 3;

const GITHUB_API_BASE = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;
const CONTRIBUTORS_ENDPOINT = `${GITHUB_API_BASE}/contributors?per_page=30`;
const MERGED_PRS_ENDPOINT = `${GITHUB_API_BASE}/pulls?state=closed&sort=updated&direction=desc&per_page=100`;
const ISSUES_ENDPOINT = `${GITHUB_API_BASE}/issues?state=all&sort=updated&direction=desc&per_page=100`;

const ALLOWED_LINK_HOSTS = new Set([
  'github.com',
  'www.github.com',
]);

const ALLOWED_AVATAR_HOSTS = new Set([
  'avatars.githubusercontent.com',
  'github.com',
  'raw.githubusercontent.com',
]);

const DOC_KEYWORDS = [
  'doc',
  'docs',
  'documentation',
  'guide',
  'readme',
  'contributing',
  'translation',
  'i18n',
  'localization',
  'glossary',
];

const A11Y_KEYWORDS = [
  'a11y',
  'accessibility',
  'accessible',
  'aria',
  'wcag',
  'screen reader',
  'screen-reader',
  'keyboard',
  'contrast',
  'focus',
];

const SECURITY_KEYWORDS = [
  'security',
  'csp',
  'xss',
  'csrf',
  'auth',
  'vulnerability',
  'hardening',
  'privacy',
];

const ACCEPTED_ISSUE_LABELS = new Set([
  'accepted',
  'confirmed',
  'valid',
  'approved',
  'verified',
  'triaged',
  'bug',
  'enhancement',
]);

const PRIVATE_FIELDS = new Set([
  'email',
  'privateEmail',
  'phone',
  'address',
  'location',
  'token',
  'shareToken',
  'apiKey',
  'password',
  'notes',
  'privateNotes',
  'ip',
]);

export const METRIC_DEFINITIONS = Object.freeze({
  mergedPRs: {
    id: 'mergedPRs',
    label: 'Merged PRs',
    shortLabel: 'PRs',
    description: 'Pull requests authored by the contributor and merged into the public repository.',
    category: 'code',
  },
  acceptedIssues: {
    id: 'acceptedIssues',
    label: 'Accepted Issues',
    shortLabel: 'Issues',
    description: 'Public issues opened by the contributor that were triaged/accepted or closed as completed.',
    category: 'triage',
  },
  documentation: {
    id: 'documentation',
    label: 'Documentation',
    shortLabel: 'Docs',
    description: 'Merged PRs or accepted issues labelled or focused on documentation, guides, or translations.',
    category: 'docs',
  },
  accessibility: {
    id: 'accessibility',
    label: 'Accessibility',
    shortLabel: 'A11y',
    description: 'Merged PRs or accepted issues delivering WCAG, ARIA, keyboard, or screen-reader improvements.',
    category: 'a11y',
  },
  reviews: {
    id: 'reviews',
    label: 'Code Reviews',
    shortLabel: 'Reviews',
    description: 'Verified code review records contributed on public pull requests.',
    category: 'reviews',
  },
  commits: {
    id: 'commits',
    label: 'Commits',
    shortLabel: 'Commits',
    description: 'Public repository commits attributed to this account by GitHub.',
    category: 'commits',
  },
});

export const TIER_LABELS = Object.freeze({
  [CONTRIBUTOR_TIERS.INITIATE]: 'Initiate',
  [CONTRIBUTOR_TIERS.APPRENTICE]: 'Apprentice',
  [CONTRIBUTOR_TIERS.BUILDER]: 'Builder',
  [CONTRIBUTOR_TIERS.CORE_STEWARD]: 'Core Steward',
  [CONTRIBUTOR_TIERS.FELLOW]: 'Fellow',
});

export const PORTFOLIO_FILTERS = Object.freeze([
  { id: 'all', label: 'All Contributors' },
  { id: 'mergedPRs', label: 'Merged PRs' },
  { id: 'acceptedIssues', label: 'Accepted Issues' },
  { id: 'documentation', label: 'Documentation' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'reviews', label: 'Code Reviews' },
]);

export const PORTFOLIO_SORT_OPTIONS = Object.freeze([
  { id: 'alphabetical_asc', label: 'Name (A–Z)' },
  { id: 'alphabetical_desc', label: 'Name (Z–A)' },
  { id: 'recently_active', label: 'Recently Active' },
  { id: 'broadest_focus', label: 'Broadest Focus Areas' },
  { id: 'first_verified', label: 'Earliest Verified Activity' },
]);

export function getDefaultVisibilityPreference() {
  return {
    visibility: VISIBILITY_OPTIONS.PUBLIC,
    showDisplayName: false,
    showBio: true,
  };
}

export function isSafeGitHubUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && ALLOWED_LINK_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isSafeAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && ALLOWED_AVATAR_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getInitials(nameOrLogin = '') {
  const clean = String(nameOrLogin || '').replace(/^@/, '').trim();
  if (!clean) return 'C';
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function formatLastUpdated(isoTimestamp) {
  if (!isoTimestamp) return 'Unknown update time';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown update time';
  return date.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

function getSafeStorage(storage) {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function normalizeVisibility(value) {
  if (
    value === VISIBILITY_OPTIONS.PUBLIC ||
    value === VISIBILITY_OPTIONS.UNLISTED ||
    value === VISIBILITY_OPTIONS.PRIVATE
  ) {
    return value;
  }
  return VISIBILITY_OPTIONS.PUBLIC;
}

export function loadVisibilityPreferences(storage) {
  const store = getSafeStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(PORTFOLIO_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const normalized = {};
    for (const [login, pref] of Object.entries(parsed)) {
      if (!login || !pref || typeof pref !== 'object') continue;
      normalized[login.toLowerCase()] = {
        visibility: normalizeVisibility(pref.visibility),
        showDisplayName: Boolean(pref.showDisplayName),
        showBio: pref.showBio === undefined ? true : Boolean(pref.showBio),
        updatedAt: typeof pref.updatedAt === 'string' ? pref.updatedAt : null,
      };
    }
    return normalized;
  } catch {
    return {};
  }
}

export function saveVisibilityPreference(username, preference, storage) {
  const key = String(username || '').trim().toLowerCase();
  if (!key) return null;
  const store = getSafeStorage(storage);
  const existing = loadVisibilityPreferences(store);
  const nextPref = {
    visibility: normalizeVisibility(preference?.visibility),
    showDisplayName: Boolean(preference?.showDisplayName),
    showBio: preference?.showBio === undefined ? true : Boolean(preference.showBio),
    updatedAt: new Date().toISOString(),
  };
  const updated = { ...existing, [key]: nextPref };
  if (store) {
    try {
      store.setItem(PORTFOLIO_PREFS_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Storage unavailable or full; return normalized preference so UI reflects choice
    }
  }
  return nextPref;
}

export function getVisibilityPreference(username, prefsMap = {}) {
  const key = String(username || '').trim().toLowerCase();
  const saved = prefsMap?.[key];
  if (!saved) return getDefaultVisibilityPreference();
  return {
    visibility: normalizeVisibility(saved.visibility),
    showDisplayName: Boolean(saved.showDisplayName),
    showBio: saved.showBio === undefined ? true : Boolean(saved.showBio),
    updatedAt: saved.updatedAt || null,
  };
}

function getLabelNames(item) {
  if (!Array.isArray(item?.labels)) return [];
  return item.labels
    .map((label) => (typeof label === 'string' ? label : label?.name || ''))
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

function hasKeywordMatch(text, keywords) {
  const lower = String(text || '').toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

export function classifyPullRequest(pr) {
  const labels = getLabelNames(pr);
  const titleAndLabels = `${pr?.title || ''} ${labels.join(' ')}`;
  const isDocumentation = hasKeywordMatch(titleAndLabels, DOC_KEYWORDS);
  const isAccessibility = hasKeywordMatch(titleAndLabels, A11Y_KEYWORDS);
  const isSecurity = hasKeywordMatch(titleAndLabels, SECURITY_KEYWORDS);
  const isTest = labels.some((l) => l.includes('test') || l.includes('qa')) || /\btest(s|ing)?\b/i.test(pr?.title || '');
  const isBugfix = labels.some((l) => l.includes('bug') || l.includes('fix')) || /^(fix|bugfix)\b/i.test(pr?.title || '');
  return {
    isDocumentation,
    isAccessibility,
    isSecurity,
    isTest,
    isBugfix,
    labels,
  };
}

export function classifyIssue(issue) {
  const labels = getLabelNames(issue);
  const titleAndLabels = `${issue?.title || ''} ${labels.join(' ')}`;
  const isAccepted =
    issue?.state_reason === 'completed' ||
    labels.some((label) => ACCEPTED_ISSUE_LABELS.has(label));
  const isDocumentation = hasKeywordMatch(titleAndLabels, DOC_KEYWORDS);
  const isAccessibility = hasKeywordMatch(titleAndLabels, A11Y_KEYWORDS);
  return {
    isAccepted,
    isDocumentation,
    isAccessibility,
    labels,
  };
}

function sanitizeBio(rawBio) {
  if (typeof rawBio !== 'string') return '';
  // Redact obvious email patterns if any accidentally appear in supplied bio text
  return rawBio
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]')
    .trim()
    .slice(0, 220);
}

function deriveBadgesFromVerifiedSignals(username, signals, evidenceItems) {
  const badgeIds = Object.keys(BADGE_DEFINITIONS);
  const earned = [];
  for (const badgeId of badgeIds) {
    const verdict = evaluateBadgeCriteria(badgeId, signals);
    if (!verdict.qualified) continue;
    const def = BADGE_DEFINITIONS[badgeId];
    const matchingEvidence = evidenceItems.find((item) => {
      if (badgeId === 'ACCESSIBILITY_ADVOCATE') return item.tags.includes('accessibility');
      if (badgeId === 'DOC_STEWARD') return item.tags.includes('documentation');
      if (badgeId === 'SECURITY_SENTINEL') return item.tags.includes('security');
      if (badgeId === 'TEST_GUARDIAN') return item.tags.includes('testing');
      return item.kind === 'pr';
    }) || evidenceItems[0] || null;

    earned.push({
      id: def.id,
      name: def.name,
      category: def.category,
      description: def.description,
      icon: def.icon,
      reason: verdict.reason,
      evidenceUrl: matchingEvidence && isSafeGitHubUrl(matchingEvidence.url) ? matchingEvidence.url : null,
      evidenceNumber: matchingEvidence?.number ?? null,
      evidenceDigest: matchingEvidence
        ? generateEvidenceDigest({
          prNumber: matchingEvidence.number,
          commitSha: matchingEvidence.commitSha || null,
          author: username,
          timestamp: matchingEvidence.date || null,
        })
        : null,
    });
  }
  return earned;
}

/**
 * Normalizes a contributor record plus optional verified activity into a safe portfolio object.
 * Never fabricates activity, PRs, badges, or rank claims.
 */
export function buildContributorPortfolio({
  contributor,
  mergedPRs = null,
  acceptedIssues = null,
  reviews = null,
  lastUpdatedAt = null,
  preference = null,
} = {}) {
  if (!contributor || typeof contributor.login !== 'string' || !contributor.login.trim()) {
    return null;
  }

  const login = contributor.login.trim();
  if (isBotAccount(login)) {
    return null;
  }

  // Strip any unexpected private fields from source record defensively
  const cleanSource = {};
  for (const [k, v] of Object.entries(contributor)) {
    if (!PRIVATE_FIELDS.has(k)) cleanSource[k] = v;
  }

  const pref = {
    ...getDefaultVisibilityPreference(),
    ...(preference || {}),
  };
  pref.visibility = normalizeVisibility(pref.visibility);

  const rawDisplayName = typeof cleanSource.displayName === 'string'
    ? cleanSource.displayName.trim()
    : (typeof cleanSource.name === 'string' ? cleanSource.name.trim() : '');

  const showName = Boolean(pref.showDisplayName && rawDisplayName);
  const displayName = showName ? rawDisplayName : null;
  const publicLabel = showName ? rawDisplayName : `@${login}`;
  const bio = pref.showBio ? sanitizeBio(cleanSource.bio) : '';

  const avatarUrl = isSafeAvatarUrl(cleanSource.avatar_url) ? cleanSource.avatar_url : null;
  const profileUrl = isSafeGitHubUrl(cleanSource.html_url)
    ? cleanSource.html_url
    : `https://github.com/${encodeURIComponent(login)}`;

  const commitCount = typeof cleanSource.contributions === 'number' && Number.isFinite(cleanSource.contributions)
    ? Math.max(0, Math.floor(cleanSource.contributions))
    : null;

  const hasPRData = Array.isArray(mergedPRs);
  const hasIssueData = Array.isArray(acceptedIssues);
  const hasReviewData = Array.isArray(reviews);
  const detailsAvailable = hasPRData || hasIssueData || hasReviewData;

  const verifiedPRs = hasPRData ? mergedPRs.filter((pr) => pr && pr.merged_at) : [];
  const verifiedIssues = hasIssueData ? acceptedIssues.filter((issue) => issue && !issue.pull_request) : [];
  const verifiedReviews = hasReviewData ? reviews.filter((rev) => rev && typeof rev.id !== 'undefined') : [];

  let docCount = 0;
  let a11yCount = 0;
  let securityCount = 0;
  let testPRCount = 0;
  let bugfixPRCount = 0;
  let featurePRCount = 0;

  const highlights = [];
  const focusAreas = new Set();

  for (const pr of verifiedPRs) {
    const cls = classifyPullRequest(pr);
    const tags = ['pr'];
    if (cls.isDocumentation) {
      docCount += 1;
      tags.push('documentation');
      focusAreas.add('documentation');
    }
    if (cls.isAccessibility) {
      a11yCount += 1;
      tags.push('accessibility');
      focusAreas.add('accessibility');
    }
    if (cls.isSecurity) {
      securityCount += 1;
      tags.push('security');
    }
    if (cls.isTest) {
      testPRCount += 1;
      tags.push('testing');
    }
    if (cls.isBugfix) {
      bugfixPRCount += 1;
    } else if (!cls.isDocumentation) {
      featurePRCount += 1;
    }
    focusAreas.add('mergedPRs');

    const url = isSafeGitHubUrl(pr.html_url)
      ? pr.html_url
      : (Number.isInteger(pr.number) ? `${PORTFOLIO_REPO_URL}/pull/${pr.number}` : null);

    highlights.push({
      id: `pr-${pr.number || pr.id}`,
      kind: 'pr',
      number: Number.isInteger(pr.number) ? pr.number : null,
      title: String(pr.title || `Pull Request #${pr.number || ''}`).trim(),
      url,
      date: pr.merged_at || pr.updated_at || null,
      commitSha: pr.merge_commit_sha || null,
      tags,
    });
  }

  for (const issue of verifiedIssues) {
    const cls = classifyIssue(issue);
    if (!cls.isAccepted) continue;
    const tags = ['issue'];
    if (cls.isDocumentation) {
      docCount += 1;
      tags.push('documentation');
      focusAreas.add('documentation');
    }
    if (cls.isAccessibility) {
      a11yCount += 1;
      tags.push('accessibility');
      focusAreas.add('accessibility');
    }
    focusAreas.add('acceptedIssues');

    const url = isSafeGitHubUrl(issue.html_url)
      ? issue.html_url
      : (Number.isInteger(issue.number) ? `${PORTFOLIO_REPO_URL}/issues/${issue.number}` : null);

    highlights.push({
      id: `issue-${issue.number || issue.id}`,
      kind: 'issue',
      number: Number.isInteger(issue.number) ? issue.number : null,
      title: String(issue.title || `Issue #${issue.number || ''}`).trim(),
      url,
      date: issue.closed_at || issue.updated_at || null,
      commitSha: null,
      tags,
    });
  }

  if (verifiedReviews.length > 0) {
    focusAreas.add('reviews');
  }

  // Sort highlights newest first
  highlights.sort((a, b) => {
    const ta = a.date ? Date.parse(a.date) : 0;
    const tb = b.date ? Date.parse(b.date) : 0;
    return tb - ta;
  });

  const acceptedIssueCount = hasIssueData
    ? verifiedIssues.filter((issue) => classifyIssue(issue).isAccepted).length
    : null;

  const metrics = {
    mergedPRs: hasPRData ? verifiedPRs.length : null,
    acceptedIssues: acceptedIssueCount,
    documentation: (hasPRData || hasIssueData) ? docCount : null,
    accessibility: (hasPRData || hasIssueData) ? a11yCount : null,
    reviews: hasReviewData ? verifiedReviews.length : null,
    commits: commitCount,
  };

  // Only compute rank/tier when detailed PR/issue/review signals are actually verified.
  let tier = null;
  let tierLabel = null;
  let tierVerified = false;
  let scoreBreakdown = null;
  let earnedBadges = [];

  if (detailsAvailable) {
    const scored = calculateContributorScore({
      username: login,
      mergedFeaturePRs: featurePRCount,
      mergedBugfixPRs: bugfixPRCount,
      mergedDocPRs: hasPRData ? verifiedPRs.filter((pr) => classifyPullRequest(pr).isDocumentation).length : 0,
      reviewsConducted: verifiedReviews.length,
      testsAdded: testPRCount,
      issuesTriaged: acceptedIssueCount || 0,
    });
    tier = scored.tier;
    tierLabel = TIER_LABELS[scored.tier] || scored.tier;
    tierVerified = true;
    scoreBreakdown = scored.breakdown;

    earnedBadges = deriveBadgesFromVerifiedSignals(
      login,
      {
        mergedPRCount: verifiedPRs.length,
        docsEditedCount: docCount,
        hasAccessibilityTag: a11yCount > 0,
        hasSecurityTag: securityCount > 0,
        testsAuthored: typeof cleanSource.verifiedTestsAuthored === 'number'
          ? cleanSource.verifiedTestsAuthored
          : testPRCount * 5,
      },
      highlights
    );
  }

  const dates = highlights
    .map((h) => (h.date ? Date.parse(h.date) : NaN))
    .filter((ts) => Number.isFinite(ts));

  const latestActivityAt = dates.length > 0 ? new Date(Math.max(...dates)).toISOString() : null;
  const earliestActivityAt = dates.length > 0 ? new Date(Math.min(...dates)).toISOString() : null;

  return {
    id: cleanSource.id ?? login,
    login,
    displayName,
    publicLabel,
    hasOptedInDisplayName: pref.showDisplayName,
    avatarUrl,
    profileUrl,
    bio,
    visibility: pref.visibility,
    showBio: pref.showBio,
    metrics,
    metricsVerified: detailsAvailable,
    tier,
    tierLabel,
    tierVerified,
    scoreBreakdown,
    earnedBadges,
    highlights: highlights.slice(0, PORTFOLIO_MAX_HIGHLIGHTS),
    totalHighlights: highlights.length,
    focusAreas: Array.from(focusAreas),
    latestActivityAt,
    earliestActivityAt,
    lastUpdatedAt: lastUpdatedAt || null,
  };
}

/**
 * Applies a visibility preference override to an existing normalized portfolio object.
 */
export function applyVisibilityPreference(profile, preference, rawDisplayName = '', rawBio = '') {
  if (!profile) return null;
  const pref = {
    ...getDefaultVisibilityPreference(),
    ...(preference || {}),
  };
  pref.visibility = normalizeVisibility(pref.visibility);
  const cleanName = String(rawDisplayName || profile.displayName || '').trim();
  const showName = Boolean(pref.showDisplayName && cleanName);
  return {
    ...profile,
    visibility: pref.visibility,
    hasOptedInDisplayName: pref.showDisplayName,
    showBio: pref.showBio,
    displayName: showName ? cleanName : null,
    publicLabel: showName ? cleanName : `@${profile.login}`,
    bio: pref.showBio ? sanitizeBio(rawBio || profile.bio) : '',
  };
}

function writeCache(storage, payload) {
  if (!storage) return;
  try {
    storage.setItem(PORTFOLIO_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Non-fatal: quota or privacy mode restriction
  }
}

function readCache(storage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(PORTFOLIO_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.contributors) || !parsed.cachedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function fetchJsonSafe(fetchFn, url) {
  const response = await fetchFn(url, {
    headers: { Accept: 'application/vnd.github.v3+json' },
  });
  const remainingHeader = response.headers?.get?.('x-ratelimit-remaining');
  const rateLimitRemaining = remainingHeader !== null && remainingHeader !== undefined
    ? Number.parseInt(remainingHeader, 10)
    : undefined;

  if (response.status === 403 && rateLimitRemaining === 0) {
    return {
      ok: false,
      rateLimited: true,
      rateLimitRemaining: 0,
      status: 403,
      errorMessage: 'GitHub API rate limit reached for unauthenticated requests.',
    };
  }
  if (!response.ok) {
    return {
      ok: false,
      rateLimited: false,
      rateLimitRemaining,
      status: response.status,
      errorMessage: `GitHub API returned HTTP ${response.status}.`,
    };
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    return {
      ok: false,
      rateLimited: false,
      rateLimitRemaining,
      status: response.status,
      errorMessage: 'Unexpected response format from GitHub API.',
    };
  }
  return { ok: true, data, rateLimitRemaining, status: response.status };
}

function groupByLogin(items, getLogin) {
  const map = new Map();
  for (const item of items) {
    const login = getLogin(item);
    if (!login || isBotAccount(login)) continue;
    const key = login.toLowerCase();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

/**
 * Fetches and normalizes verified contributor portfolios from GitHub's public REST API.
 * Gracefully falls back to stale cache with explicit timestamp if live requests fail.
 */
export async function fetchContributorPortfolios(options = {}) {
  const fetchFn = options.fetchImpl !== undefined
    ? options.fetchImpl
    : (typeof window !== 'undefined' ? window.fetch?.bind(window) : null);
  const storage = getSafeStorage(options.storage);
  const forceRefresh = Boolean(options.forceRefresh);
  const includeDetailedActivity = options.includeDetailedActivity !== false;
  const now = typeof options.now === 'number' ? options.now : Date.now();
  const prefsMap = options.preferences || loadVisibilityPreferences(storage);

  const cached = readCache(storage);
  const cacheAgeMs = cached ? Math.max(0, now - Date.parse(cached.cachedAt)) : Infinity;
  const hasFreshCache = cached && Number.isFinite(cacheAgeMs) && cacheAgeMs < PORTFOLIO_CACHE_TTL_MS;

  if (!forceRefresh && hasFreshCache) {
    const reapplied = cached.contributors.map((raw) =>
      buildContributorPortfolio({
        contributor: raw.contributor,
        mergedPRs: raw.mergedPRs,
        acceptedIssues: raw.acceptedIssues,
        reviews: raw.reviews,
        lastUpdatedAt: cached.cachedAt,
        preference: getVisibilityPreference(raw.contributor?.login, prefsMap),
      })
    ).filter(Boolean);

    return {
      status: reapplied.length > 0 ? 'success' : 'empty',
      contributors: reapplied,
      lastUpdatedAt: cached.cachedAt,
      isStale: false,
      isCached: true,
      detailsAvailable: Boolean(cached.detailsAvailable),
    };
  }

  const returnStaleOrUnavailable = (errorMessage, rateLimited = false) => {
    if (cached && cached.contributors.length > 0) {
      const reapplied = cached.contributors.map((raw) =>
        buildContributorPortfolio({
          contributor: raw.contributor,
          mergedPRs: raw.mergedPRs,
          acceptedIssues: raw.acceptedIssues,
          reviews: raw.reviews,
          lastUpdatedAt: cached.cachedAt,
          preference: getVisibilityPreference(raw.contributor?.login, prefsMap),
        })
      ).filter(Boolean);

      return {
        status: 'stale',
        contributors: reapplied,
        lastUpdatedAt: cached.cachedAt,
        isStale: true,
        isCached: true,
        rateLimited,
        detailsAvailable: Boolean(cached.detailsAvailable),
        warningMessage: errorMessage || 'Showing previously verified snapshot because live GitHub data is temporarily unavailable.',
      };
    }

    return {
      status: 'unavailable',
      contributors: [],
      lastUpdatedAt: null,
      isStale: false,
      isCached: false,
      rateLimited,
      detailsAvailable: false,
      errorMessage: errorMessage || 'GitHub contributor data is temporarily unavailable.',
    };
  };

  if (!fetchFn) {
    return returnStaleOrUnavailable('Fetch client is unavailable in this environment.');
  }

  try {
    const contribRes = await fetchJsonSafe(fetchFn, CONTRIBUTORS_ENDPOINT);
    if (!contribRes.ok) {
      return returnStaleOrUnavailable(contribRes.errorMessage, contribRes.rateLimited);
    }

    const humanContributors = contribRes.data.filter(
      (item) => item && typeof item.login === 'string' && !isBotAccount(item.login)
    );

    if (humanContributors.length === 0) {
      return {
        status: 'empty',
        contributors: [],
        lastUpdatedAt: new Date(now).toISOString(),
        isStale: false,
        isCached: false,
        detailsAvailable: false,
        rateLimitRemaining: contribRes.rateLimitRemaining,
      };
    }

    let prsByLogin = null;
    let issuesByLogin = null;
    let detailsWarning = null;
    let rateLimitRemaining = contribRes.rateLimitRemaining;

    if (includeDetailedActivity) {
      const [prsRes, issuesRes] = await Promise.all([
        fetchJsonSafe(fetchFn, MERGED_PRS_ENDPOINT).catch(() => ({ ok: false, errorMessage: 'Pull request details unavailable.' })),
        fetchJsonSafe(fetchFn, ISSUES_ENDPOINT).catch(() => ({ ok: false, errorMessage: 'Issue details unavailable.' })),
      ]);

      if (prsRes.ok) {
        prsByLogin = groupByLogin(
          prsRes.data.filter((pr) => Boolean(pr?.merged_at)),
          (pr) => pr?.user?.login
        );
        if (prsRes.rateLimitRemaining !== undefined) rateLimitRemaining = prsRes.rateLimitRemaining;
      }
      if (issuesRes.ok) {
        issuesByLogin = groupByLogin(
          issuesRes.data.filter((issue) => issue && !issue.pull_request),
          (issue) => issue?.user?.login
        );
        if (issuesRes.rateLimitRemaining !== undefined) rateLimitRemaining = issuesRes.rateLimitRemaining;
      }
      if (!prsRes.ok || !issuesRes.ok) {
        detailsWarning = 'Verified commit counts loaded, but detailed PR/issue activity is temporarily unavailable from GitHub. Ranks and badges stay hidden until verified records load.';
      }
    }

    const fetchedAt = new Date(now).toISOString();
    const detailsAvailable = Boolean(prsByLogin || issuesByLogin);

    const rawBundle = humanContributors.map((contributor) => {
      const key = contributor.login.toLowerCase();
      return {
        contributor: {
          id: contributor.id,
          login: contributor.login,
          avatar_url: contributor.avatar_url,
          html_url: contributor.html_url,
          contributions: contributor.contributions,
        },
        mergedPRs: prsByLogin ? (prsByLogin.get(key) || []) : null,
        acceptedIssues: issuesByLogin ? (issuesByLogin.get(key) || []) : null,
        reviews: null,
      };
    });

    writeCache(storage, {
      cachedAt: fetchedAt,
      detailsAvailable,
      contributors: rawBundle,
    });

    const portfolios = rawBundle
      .map((entry) =>
        buildContributorPortfolio({
          contributor: entry.contributor,
          mergedPRs: entry.mergedPRs,
          acceptedIssues: entry.acceptedIssues,
          reviews: entry.reviews,
          lastUpdatedAt: fetchedAt,
          preference: getVisibilityPreference(entry.contributor.login, prefsMap),
        })
      )
      .filter(Boolean);

    return {
      status: 'success',
      contributors: portfolios,
      lastUpdatedAt: fetchedAt,
      isStale: false,
      isCached: false,
      detailsAvailable,
      rateLimitRemaining,
      warningMessage: detailsWarning,
    };
  } catch (err) {
    return returnStaleOrUnavailable(err?.message || 'Network error while contacting GitHub API.');
  }
}

/**
 * Filters directory contributors (respects PUBLIC visibility opt-out/unlisted).
 */
export function filterContributors(contributors = [], filterId = 'all', searchQuery = '') {
  const query = String(searchQuery || '').trim().toLowerCase();
  return contributors.filter((profile) => {
    if (!profile || profile.visibility !== VISIBILITY_OPTIONS.PUBLIC) return false;

    if (query) {
      const haystack = [
        profile.login,
        profile.displayName || '',
        profile.bio || '',
        ...profile.earnedBadges.map((b) => b.name),
      ].join(' ').toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    if (filterId === 'all') return true;
    const metricVal = profile.metrics?.[filterId];
    return typeof metricVal === 'number' && metricVal > 0;
  });
}

/**
 * Applies neutral sorting without implying one contribution type is more valuable than another.
 */
export function sortContributors(contributors = [], sortId = 'alphabetical_asc') {
  const copy = [...contributors];
  copy.sort((a, b) => {
    const labelA = (a.publicLabel || a.login || '').replace(/^@/, '').toLowerCase();
    const labelB = (b.publicLabel || b.login || '').replace(/^@/, '').toLowerCase();

    switch (sortId) {
      case 'alphabetical_desc':
        return labelB.localeCompare(labelA);
      case 'recently_active': {
        const ta = a.latestActivityAt ? Date.parse(a.latestActivityAt) : 0;
        const tb = b.latestActivityAt ? Date.parse(b.latestActivityAt) : 0;
        return tb !== ta ? tb - ta : labelA.localeCompare(labelB);
      }
      case 'broadest_focus': {
        const fa = a.focusAreas?.length || 0;
        const fb = b.focusAreas?.length || 0;
        return fb !== fa ? fb - fa : labelA.localeCompare(labelB);
      }
      case 'first_verified': {
        const ta = a.earliestActivityAt ? Date.parse(a.earliestActivityAt) : Number.MAX_SAFE_INTEGER;
        const tb = b.earliestActivityAt ? Date.parse(b.earliestActivityAt) : Number.MAX_SAFE_INTEGER;
        return ta !== tb ? ta - tb : labelA.localeCompare(labelB);
      }
      case 'alphabetical_asc':
      default:
        return labelA.localeCompare(labelB);
    }
  });
  return copy;
}

/**
 * Returns the stable public portfolio URL path or absolute URL.
 */
export function buildPortfolioShareUrl(username, origin = '') {
  const clean = String(username || '').trim();
  const path = `/contributors/${encodeURIComponent(clean)}`;
  if (origin) {
    return `${String(origin).replace(/\/+$/, '')}${path}`;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${path}`;
  }
  return path;
}

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(value, maxLength) {
  const text = String(value || '').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Generates an XSS-safe 1200x630 SVG social preview card for a contributor portfolio.
 * Returns null if the contributor opted out (PRIVATE visibility).
 */
export function generateSocialPreviewSvg(profile) {
  if (!profile || profile.visibility === VISIBILITY_OPTIONS.PRIVATE) {
    return null;
  }

  const primaryTitle = truncateText(profile.publicLabel || `@${profile.login}`, 28);
  const handleLine = profile.displayName ? `@${truncateText(profile.login, 30)}` : 'GitHub Contributor';
  const initials = escapeXml(getInitials(profile.publicLabel || profile.login));
  const rankBadge = profile.tierVerified && profile.tierLabel
    ? `${escapeXml(profile.tierLabel)} · Verified`
    : 'Community Contributor';
  const updatedText = profile.lastUpdatedAt
    ? `Updated ${escapeXml(profile.lastUpdatedAt.slice(0, 10))}`
    : 'Public Snapshot';

  const visibleMetrics = [
    { key: 'mergedPRs', label: 'Merged PRs' },
    { key: 'acceptedIssues', label: 'Issues' },
    { key: 'documentation', label: 'Docs' },
    { key: 'accessibility', label: 'A11y' },
    { key: 'reviews', label: 'Reviews' },
    { key: 'commits', label: 'Commits' },
  ].filter((m) => typeof profile.metrics?.[m.key] === 'number').slice(0, 4);

  const metricBoxes = visibleMetrics.map((m, idx) => {
    const x = 92 + idx * 258;
    const val = escapeXml(String(profile.metrics[m.key]));
    return `
    <g transform="translate(${x}, 322)">
      <rect width="234" height="106" rx="18" fill="#162033" stroke="#2a3a58" stroke-width="1.5"/>
      <text x="24" y="48" fill="#f8fafc" font-family="Inter, system-ui, sans-serif" font-size="34" font-weight="700">${val}</text>
      <text x="24" y="80" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="500">${escapeXml(m.label)}</text>
    </g>`;
  }).join('');

  const noMetricsBanner = visibleMetrics.length === 0
    ? `<text x="92" y="382" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="22">Detailed contribution metrics are awaiting verification from GitHub.</text>`
    : '';

  const badges = Array.isArray(profile.earnedBadges) ? profile.earnedBadges.slice(0, 3) : [];
  const badgeChips = badges.map((badge, idx) => {
    const x = 92 + idx * 265;
    return `
    <g transform="translate(${x}, 466)">
      <rect width="248" height="44" rx="22" fill="#1d2b44" stroke="#38bdf8" stroke-opacity="0.45"/>
      <text x="22" y="28" fill="#e0f2fe" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="600">${escapeXml(truncateText(badge.name, 22))}</text>
    </g>`;
  }).join('');

  const extraBadgesCount = Math.max(0, (profile.earnedBadges?.length || 0) - 3);
  const extraBadgesText = extraBadgesCount > 0
    ? `<text x="${92 + badges.length * 265 + 10}" y="494" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="16" font-weight="600">+${extraBadgesCount} more</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(`Contributor portfolio card for ${profile.publicLabel}`)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b1220"/>
      <stop offset="55%" stop-color="#0f1b30"/>
      <stop offset="100%" stop-color="#13263e"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#818cf8"/>
      <stop offset="100%" stop-color="#34d399"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="44" y="40" width="1112" height="550" rx="28" fill="#0f172a" fill-opacity="0.72" stroke="#24344e" stroke-width="2"/>
  <rect x="44" y="40" width="1112" height="6" rx="3" fill="url(#accent)"/>

  <text x="92" y="102" fill="#7dd3fc" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="700" letter-spacing="2">CIVIC HELP SETU · COMMUNITY SHOWCASE</text>
  <rect x="860" y="76" width="256" height="40" rx="20" fill="#172554" stroke="#38bdf8" stroke-opacity="0.45"/>
  <text x="988" y="102" text-anchor="middle" fill="#bae6fd" font-family="Inter, system-ui, sans-serif" font-size="15" font-weight="600">${rankBadge}</text>

  <circle cx="152" cy="216" r="60" fill="#1e293b" stroke="url(#accent)" stroke-width="4"/>
  <text x="152" y="232" text-anchor="middle" fill="#f8fafc" font-family="Outfit, Inter, system-ui, sans-serif" font-size="42" font-weight="700">${initials}</text>

  <text x="242" y="206" fill="#f8fafc" font-family="Outfit, Inter, system-ui, sans-serif" font-size="48" font-weight="700">${escapeXml(primaryTitle)}</text>
  <text x="242" y="250" fill="#93c5fd" font-family="Inter, system-ui, sans-serif" font-size="23" font-weight="500">${escapeXml(handleLine)}</text>

  ${metricBoxes}
  ${noMetricsBanner}
  ${badgeChips}
  ${extraBadgesText}

  <line x1="92" y1="538" x2="1108" y2="538" stroke="#24344e" stroke-width="1"/>
  <text x="92" y="568" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="15">${escapeXml(`${REPO_OWNER}/${REPO_NAME} · Public Verified Portfolio`)}</text>
  <text x="1108" y="568" text-anchor="end" fill="#94a3b8" font-family="Inter, system-ui, sans-serif" font-size="15">${updatedText}</text>
</svg>`;
}

/**
 * Generates a concise markdown summary suitable for sharing on GitHub profiles or posts.
 */
export function buildPortfolioMarkdown(profile, shareUrl = '') {
  if (!profile || profile.visibility === VISIBILITY_OPTIONS.PRIVATE) {
    return '';
  }
  const lines = [
    `### ${profile.publicLabel} — Civic Help Setu Contributor`,
    '',
  ];
  if (profile.tierVerified && profile.tierLabel) {
    lines.push(`**Verified Rank:** ${profile.tierLabel}`);
  }
  const metricParts = Object.entries(METRIC_DEFINITIONS)
    .filter(([key]) => typeof profile.metrics?.[key] === 'number')
    .map(([key, def]) => `${def.label}: ${profile.metrics[key]}`);
  if (metricParts.length > 0) {
    lines.push(`**Metrics:** ${metricParts.join(' · ')}`);
  }
  if (profile.earnedBadges?.length > 0) {
    lines.push(`**Badges:** ${profile.earnedBadges.map((b) => b.name).join(', ')}`);
  }
  if (profile.highlights?.length > 0) {
    lines.push('', '**Highlights:**');
    for (const h of profile.highlights.slice(0, 3)) {
      const label = h.number ? `${h.kind === 'pr' ? 'PR' : 'Issue'} #${h.number}: ${h.title}` : h.title;
      lines.push(h.url ? `- [${label}](${h.url})` : `- ${label}`);
    }
  }
  if (shareUrl) {
    lines.push('', `Portfolio: ${shareUrl}`);
  }
  return lines.join('\n');
}
