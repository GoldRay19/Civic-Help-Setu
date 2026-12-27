/**
 * Rank-Based Contributor Certificates & Verification Service (#6556)
 *
 * Builds directly on top of Civic Help Setu's existing multi-signal ranking engine
 * (`contributorRankingService.js`) and badge catalogue (`contributorBadgeService.js`).
 *
 * Key guarantees:
 * - Transparent rank thresholds (explicitly documented as pending maintainer finalization)
 * - Eligibility calculated from verified merged PRs and approved participation signals,
 *   never raw commit count alone
 * - Privacy-first defaults: public GitHub username only; never infers or publishes legal
 *   names, email addresses, or private activity
 * - Auditable lifecycle: preview-before-publish, duplicate prevention, correction via
 *   immutable re-issuance (SUPERSEDED -> replacement ID), and tombstone revocation
 * - Manual review / dispute pathway for contested contribution records
 * - Clear non-accreditation notice on every certificate and verification response
 */

import {
  calculateContributorScore,
  isBotAccount,
  SCORING_WEIGHTS,
  CONTRIBUTOR_TIERS
} from './contributorRankingService.js';
import { BADGE_DEFINITIONS } from './contributorBadgeService.js';
import { REPO_OWNER, REPO_NAME } from './githubContributorsService.js';

export const PROJECT_NAME = 'Civic Help Setu';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const CERTIFICATE_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_CYCLE_ID = 'NSOC26';

export const NON_ACCREDITATION_NOTICE =
  'This certificate recognizes verified open-source contributions to Civic Help Setu. It is a community project recognition and is not a government-accredited qualification, academic degree, or employment certification.';

export const CERTIFICATE_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  VALID: 'VALID',
  REVOKED: 'REVOKED',
  SUPERSEDED: 'SUPERSEDED'
});

export const DISPLAY_PREFERENCES = Object.freeze({
  GITHUB_USERNAME: 'github_username',
  CUSTOM_NAME: 'custom_name',
  LEGAL_NAME: 'legal_name'
});

export const DISPUTE_STATUS = Object.freeze({
  OPEN: 'OPEN',
  UNDER_REVIEW: 'UNDER_REVIEW',
  RESOLVED: 'RESOLVED',
  DISMISSED: 'DISMISSED'
});

/**
 * Transparent certificate tier definitions mapped to contributorRankingService scores.
 * Note: Thresholds and names are transparent defaults pending final maintainer sign-off.
 */
export const CERTIFICATE_TIERS = Object.freeze([
  Object.freeze({
    id: 'outstanding-contributor',
    label: 'Outstanding Contributor',
    shortLabel: 'Outstanding',
    minScore: 300,
    maxScore: null,
    minMergedPRs: 6,
    minQualifyingSignals: 1,
    rankingTier: CONTRIBUTOR_TIERS.FELLOW,
    accentHex: '#7c3aed',
    badgeTextHex: '#4c1d95',
    badgeBgHex: '#ede9fe',
    description: 'Sustained, high-impact contributions shaping architecture, quality, and community mentorship.',
    recognitionTemplate: 'for sustained, high-impact open-source contributions that significantly strengthened Civic Help Setu.',
    finalizedStatus: 'pending_maintainer_finalization'
  }),
  Object.freeze({
    id: 'core-contributor',
    label: 'Core Contributor',
    shortLabel: 'Core',
    minScore: 150,
    maxScore: 299,
    minMergedPRs: 4,
    minQualifyingSignals: 1,
    rankingTier: CONTRIBUTOR_TIERS.CORE_STEWARD,
    accentHex: '#0369a1',
    badgeTextHex: '#0c4a6e',
    badgeBgHex: '#e0f2fe',
    description: 'Consistent delivery of verified features, reviews, tests, and stewardship across modules.',
    recognitionTemplate: 'for consistent, verified engineering, review, and stewardship contributions to Civic Help Setu.',
    finalizedStatus: 'pending_maintainer_finalization'
  }),
  Object.freeze({
    id: 'active-contributor',
    label: 'Active Contributor',
    shortLabel: 'Active',
    minScore: 75,
    maxScore: 149,
    minMergedPRs: 2,
    minQualifyingSignals: 1,
    rankingTier: CONTRIBUTOR_TIERS.BUILDER,
    accentHex: '#047857',
    badgeTextHex: '#064e3b',
    badgeBgHex: '#d1fae5',
    description: 'Multiple verified merged pull requests paired with testing, documentation, or review activity.',
    recognitionTemplate: 'for active, verified pull requests and quality improvements contributed to Civic Help Setu.',
    finalizedStatus: 'pending_maintainer_finalization'
  }),
  Object.freeze({
    id: 'contributor',
    label: 'Contributor',
    shortLabel: 'Contributor',
    minScore: 1,
    maxScore: 74,
    minMergedPRs: 1,
    minQualifyingSignals: 1,
    rankingTier: `${CONTRIBUTOR_TIERS.INITIATE} / ${CONTRIBUTOR_TIERS.APPRENTICE}`,
    accentHex: '#b45309',
    badgeTextHex: '#78350f',
    badgeBgHex: '#fef3c7',
    description: 'First verified merged pull request or maintainer-approved participation signal.',
    recognitionTemplate: 'for verified open-source contributions helping improve Civic Help Setu for the public good.',
    finalizedStatus: 'pending_maintainer_finalization'
  })
]);

export const CERTIFICATE_ID_REGEX = /^CHS-CERT-\d{4}-[A-F0-9]{8}$/;

/**
 * Checks whether a string conforms to the Civic Help Setu certificate ID format.
 * @param {string} id
 * @returns {boolean}
 */
export function isValidCertificateIdFormat(id) {
  return typeof id === 'string' && CERTIFICATE_ID_REGEX.test(id.trim().toUpperCase());
}

/**
 * Normalizes a GitHub username without leading '@'.
 * @param {string} username
 * @returns {string}
 */
export function normalizeGithubUsername(username) {
  if (typeof username !== 'string') return '';
  return username.trim().replace(/^@+/, '');
}

/**
 * Looks up a certificate tier by id.
 * @param {string} tierId
 * @returns {Object|null}
 */
export function getCertificateTierById(tierId) {
  return CERTIFICATE_TIERS.find((tier) => tier.id === tierId) || null;
}

/**
 * Pure-JS SHA-256 implementation returning lowercase hex digest.
 * Browser- and Node-safe with zero external dependencies.
 * @param {string} message
 * @returns {string}
 */
export function sha256Hex(message) {
  const bytes = new TextEncoder().encode(String(message ?? ''));
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const ror = (value, bits) => (value >>> bits) | (value << (32 - bits));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0; let b = h1; let c = h2; let d = h3;
    let e = h4; let f = h5; let g = h6; let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g; g = f; f = e;
      e = (d + temp1) >>> 0;
      d = c; c = b; b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Generates a unique certificate ID of shape `CHS-CERT-YYYY-XXXXXXXX`.
 * Uses Web Crypto CSPRNG when available; retries on collision against `existingIds`.
 *
 * @param {Object} [options]
 * @param {number} [options.year]
 * @param {Set<string>} [options.existingIds]
 * @param {() => string} [options.randomHexGenerator] Optional deterministic override for tests
 * @returns {string}
 */
export function generateCertificateId({
  year = new Date().getUTCFullYear(),
  existingIds = new Set(),
  randomHexGenerator = null
} = {}) {
  const safeYear = Number.isInteger(year) && year >= 2020 && year <= 2100
    ? year
    : new Date().getUTCFullYear();

  const makeSegment = () => {
    if (typeof randomHexGenerator === 'function') {
      return String(randomHexGenerator()).replace(/[^a-fA-F0-9]/g, '').toUpperCase().slice(0, 8).padEnd(8, '0');
    }
    if (globalThis.crypto?.getRandomValues) {
      const bytes = new Uint8Array(4);
      globalThis.crypto.getRandomValues(bytes);
      return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    return sha256Hex(`${Date.now()}-${Math.random()}`).slice(0, 8).toUpperCase();
  };

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = `CHS-CERT-${safeYear}-${makeSegment()}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique certificate ID after multiple attempts.');
}

/**
 * Computes a deterministic integrity digest over immutable certificate fields.
 * @param {Object} cert
 * @returns {string}
 */
export function computeCertificateDigest(cert) {
  const canonical = JSON.stringify({
    schemaVersion: CERTIFICATE_SCHEMA_VERSION,
    certificateId: cert.certificateId,
    githubUsername: cert.githubUsername,
    displayName: cert.displayName,
    tierId: cert.tierId,
    score: cert.score,
    issueDate: cert.issueDate,
    cycleId: cert.cycleId,
    projectName: cert.projectName,
    supersedes: cert.supersedes || null
  });
  return `sha256:${sha256Hex(canonical)}`;
}

/**
 * Sanitizes recipient display name according to privacy-first consent rules.
 * - Defaults to `@<githubUsername>`.
 * - Never infers or publishes email addresses or private activity.
 * - Publishes a custom/legal name only when explicitly opted in with consent.
 *
 * @param {Object} input
 * @param {string} input.githubUsername
 * @param {string} [input.preferredDisplayName]
 * @param {string} [input.displayPreference]
 * @param {boolean} [input.consentToPublishName]
 * @returns {{ displayName: string, displaySource: string, legalNamePublished: boolean, githubUsername: string }}
 */
export function resolveDisplayName(input = {}) {
  const githubUsername = normalizeGithubUsername(input.githubUsername || input.username || '');
  const defaultHandle = githubUsername ? `@${githubUsername}` : '@unknown';
  const preference = input.displayPreference || DISPLAY_PREFERENCES.GITHUB_USERNAME;
  const consent = Boolean(input.consentToPublishName);
  const candidate = typeof input.preferredDisplayName === 'string'
    ? input.preferredDisplayName.trim().slice(0, 80)
    : '';

  // Reject anything that looks like an email address as a public display name
  const looksLikeEmail = /@.*\./.test(candidate);

  if (
    consent &&
    candidate.length > 0 &&
    !looksLikeEmail &&
    (preference === DISPLAY_PREFERENCES.CUSTOM_NAME || preference === DISPLAY_PREFERENCES.LEGAL_NAME)
  ) {
    return {
      githubUsername,
      displayName: candidate,
      displaySource: preference,
      legalNamePublished: preference === DISPLAY_PREFERENCES.LEGAL_NAME
    };
  }

  return {
    githubUsername,
    displayName: defaultHandle,
    displaySource: DISPLAY_PREFERENCES.GITHUB_USERNAME,
    legalNamePublished: false
  };
}

/**
 * Evaluates a contributor's certificate eligibility from verified merged contributions
 * and approved participation signals — never raw commit count alone.
 *
 * @param {Object} signals
 * @returns {Object} Detailed, explainable eligibility assessment
 */
export function resolveCertificateEligibility(signals = {}) {
  const githubUsername = normalizeGithubUsername(signals.githubUsername || signals.username || '');
  const rawCommits = Math.max(0, Number(signals.rawCommits) || 0);
  const approvedParticipationSignals = Math.max(0, Number(signals.approvedParticipationSignals) || 0);
  const mergedFeaturePRs = Math.max(0, Number(signals.mergedFeaturePRs) || 0);
  const mergedBugfixPRs = Math.max(0, Number(signals.mergedBugfixPRs) || 0);
  const mergedDocPRs = Math.max(0, Number(signals.mergedDocPRs) || 0);
  const reviewsConducted = Math.max(0, Number(signals.reviewsConducted) || 0);
  const testsAdded = Math.max(0, Number(signals.testsAdded) || 0);
  const issuesTriaged = Math.max(0, Number(signals.issuesTriaged) || 0);
  const spamOrInvalidPRs = Math.max(0, Number(signals.spamOrInvalidPRs) || 0);

  if (!githubUsername) {
    return {
      githubUsername: '',
      eligible: false,
      excludedAsBot: false,
      tier: null,
      score: 0,
      rankingTier: null,
      qualifyingMergedPRs: 0,
      approvedParticipationSignals,
      rawCommitsIgnored: rawCommits,
      breakdown: {},
      reason: 'A public GitHub username is required for eligibility evaluation.',
      nextTier: CERTIFICATE_TIERS[CERTIFICATE_TIERS.length - 1]
    };
  }

  if (isBotAccount(githubUsername)) {
    return {
      githubUsername,
      eligible: false,
      excludedAsBot: true,
      tier: null,
      score: 0,
      rankingTier: null,
      qualifyingMergedPRs: 0,
      approvedParticipationSignals: 0,
      rawCommitsIgnored: rawCommits,
      breakdown: {},
      reason: 'Automated accounts and bots are excluded from contributor certificates.',
      nextTier: null
    };
  }

  const scored = calculateContributorScore({
    username: githubUsername,
    mergedFeaturePRs,
    mergedBugfixPRs,
    mergedDocPRs,
    reviewsConducted,
    testsAdded,
    issuesTriaged,
    spamOrInvalidPRs
  });

  const qualifyingMergedPRs = mergedFeaturePRs + mergedBugfixPRs + mergedDocPRs;
  const hasVerifiedWork = qualifyingMergedPRs >= 1 || approvedParticipationSignals >= 1;

  if (!hasVerifiedWork) {
    const rawNote = rawCommits > 0
      ? ` Raw commit count (${rawCommits}) alone does not qualify for a certificate.`
      : '';
    return {
      githubUsername,
      eligible: false,
      excludedAsBot: false,
      tier: null,
      score: scored.totalScore,
      rankingTier: scored.tier,
      qualifyingMergedPRs,
      approvedParticipationSignals,
      rawCommitsIgnored: rawCommits,
      breakdown: scored.breakdown,
      reason: `Requires at least 1 verified merged pull request or 1 maintainer-approved participation signal.${rawNote}`,
      nextTier: CERTIFICATE_TIERS[CERTIFICATE_TIERS.length - 1]
    };
  }

  if (scored.totalScore < 1) {
    return {
      githubUsername,
      eligible: false,
      excludedAsBot: false,
      tier: null,
      score: scored.totalScore,
      rankingTier: scored.tier,
      qualifyingMergedPRs,
      approvedParticipationSignals,
      rawCommitsIgnored: rawCommits,
      breakdown: scored.breakdown,
      reason: 'Score after applying anti-spam penalties is below the minimum certificate threshold (1 pt).',
      nextTier: CERTIFICATE_TIERS[CERTIFICATE_TIERS.length - 1]
    };
  }

  // Tiers ordered highest -> lowest; match highest where BOTH score AND merged PR (or approved signal for base tier) pass.
  let matchedTier = null;
  for (const tier of CERTIFICATE_TIERS) {
    const meetsScore = scored.totalScore >= tier.minScore;
    const meetsContributionGate = tier.id === 'contributor'
      ? (qualifyingMergedPRs >= tier.minMergedPRs || approvedParticipationSignals >= tier.minQualifyingSignals)
      : qualifyingMergedPRs >= tier.minMergedPRs;

    if (meetsScore && meetsContributionGate) {
      matchedTier = tier;
      break;
    }
  }

  const matchedIndex = matchedTier ? CERTIFICATE_TIERS.findIndex((t) => t.id === matchedTier.id) : -1;
  const nextTier = matchedIndex > 0 ? CERTIFICATE_TIERS[matchedIndex - 1] : null;

  let reason = `Qualified for ${matchedTier.label} with ${scored.totalScore} pts and ${qualifyingMergedPRs} verified merged PR(s)`;
  if (approvedParticipationSignals > 0) {
    reason += ` plus ${approvedParticipationSignals} approved participation signal(s)`;
  }
  reason += '.';

  if (nextTier && scored.totalScore >= nextTier.minScore && qualifyingMergedPRs < nextTier.minMergedPRs) {
    reason += ` Note: Score meets ${nextTier.label} (${nextTier.minScore}+ pts), but ${nextTier.minMergedPRs} merged PRs are required for that tier (currently ${qualifyingMergedPRs}).`;
  }

  return {
    githubUsername,
    eligible: true,
    excludedAsBot: false,
    tier: matchedTier,
    score: scored.totalScore,
    rankingTier: scored.tier,
    qualifyingMergedPRs,
    approvedParticipationSignals,
    rawCommitsIgnored: rawCommits,
    breakdown: scored.breakdown,
    reason,
    nextTier
  };
}

/**
 * Strips any private/internal fields and returns strictly approved public certificate information.
 * @param {Object} cert
 * @returns {Object}
 */
export function sanitizePublicCertificate(cert) {
  const tier = getCertificateTierById(cert.tierId);
  const badgeLabels = Array.isArray(cert.verifiedBadges)
    ? cert.verifiedBadges
      .map((badgeId) => (BADGE_DEFINITIONS[badgeId] ? BADGE_DEFINITIONS[badgeId].name : null))
      .filter(Boolean)
    : [];

  return {
    schemaVersion: cert.schemaVersion || CERTIFICATE_SCHEMA_VERSION,
    certificateId: cert.certificateId,
    status: cert.status,
    projectName: cert.projectName || PROJECT_NAME,
    repositoryUrl: cert.repositoryUrl || REPO_URL,
    cycleId: cert.cycleId || DEFAULT_CYCLE_ID,
    githubUsername: cert.githubUsername,
    githubProfileUrl: `https://github.com/${encodeURIComponent(cert.githubUsername)}`,
    displayName: cert.displayName,
    displaySource: cert.displaySource || DISPLAY_PREFERENCES.GITHUB_USERNAME,
    legalNamePublished: Boolean(cert.legalNamePublished),
    tierId: cert.tierId,
    rankLabel: cert.rankLabel || tier?.label || 'Contributor',
    rankingTier: cert.rankingTier || tier?.rankingTier || null,
    score: cert.score,
    qualifyingMergedPRs: cert.qualifyingMergedPRs,
    approvedParticipationSignals: cert.approvedParticipationSignals || 0,
    issueDate: cert.issueDate,
    recognitionStatement: cert.recognitionStatement,
    verifiedBadges: badgeLabels,
    digest: cert.digest,
    supersedes: cert.supersedes || null,
    supersededBy: cert.supersededBy || null,
    correctionNote: cert.correctionNote || null,
    revokedAt: cert.status === CERTIFICATE_STATUS.REVOKED ? cert.revokedAt : null,
    revocationReason: cert.status === CERTIFICATE_STATUS.REVOKED ? cert.revocationReason : null,
    nonAccreditationNotice: NON_ACCREDITATION_NOTICE
  };
}

/**
 * Builds a non-published DRAFT certificate preview so maintainers and contributors
 * can review privacy settings, rank, and typography before publishing.
 *
 * @param {Object} signals
 * @param {Object} [options]
 * @returns {{ eligible: boolean, eligibility: Object, preview: Object|null }}
 */
export function createCertificatePreview(signals = {}, options = {}) {
  const eligibility = resolveCertificateEligibility(signals);
  if (!eligibility.eligible) {
    return { eligible: false, eligibility, preview: null };
  }

  const display = resolveDisplayName({
    githubUsername: eligibility.githubUsername,
    preferredDisplayName: options.preferredDisplayName,
    displayPreference: options.displayPreference,
    consentToPublishName: options.consentToPublishName
  });

  const issueDate = options.issueDate || new Date().toISOString().slice(0, 10);
  const year = parseInt(issueDate.slice(0, 4), 10) || new Date().getUTCFullYear();
  const cycleId = options.cycleId || DEFAULT_CYCLE_ID;
  const previewId = `CHS-CERT-${year}-PREVIEW0`;
  const recognitionStatement = options.recognitionStatement
    ? String(options.recognitionStatement).trim().slice(0, 260)
    : `Awarded to ${display.displayName} ${eligibility.tier.recognitionTemplate}`;

  const previewRecord = {
    schemaVersion: CERTIFICATE_SCHEMA_VERSION,
    certificateId: previewId,
    status: CERTIFICATE_STATUS.DRAFT,
    projectName: PROJECT_NAME,
    repositoryUrl: REPO_URL,
    cycleId,
    githubUsername: display.githubUsername,
    displayName: display.displayName,
    displaySource: display.displaySource,
    legalNamePublished: display.legalNamePublished,
    tierId: eligibility.tier.id,
    rankLabel: eligibility.tier.label,
    rankingTier: eligibility.rankingTier,
    score: eligibility.score,
    qualifyingMergedPRs: eligibility.qualifyingMergedPRs,
    approvedParticipationSignals: eligibility.approvedParticipationSignals,
    issueDate,
    recognitionStatement,
    verifiedBadges: Array.isArray(options.verifiedBadges) ? options.verifiedBadges : [],
    supersedes: null,
    supersededBy: null,
    correctionNote: null,
    revokedAt: null,
    revocationReason: null
  };

  previewRecord.digest = computeCertificateDigest(previewRecord);

  return {
    eligible: true,
    eligibility,
    preview: sanitizePublicCertificate(previewRecord)
  };
}

/**
 * Auditable in-memory certificate registry supporting issuance, duplicate checks,
 * immutable correction/re-issuance, revocation tombstones, verification, and disputes.
 */
export class ContributorCertificateRegistry {
  constructor(initialCertificates = [], initialDisputes = []) {
    this.certificates = new Map();
    this.auditLogs = new Map();
    this.disputes = new Map();

    for (const cert of initialCertificates) {
      if (cert && cert.certificateId) {
        this.certificates.set(cert.certificateId.toUpperCase(), {
          ...cert,
          certificateId: cert.certificateId.toUpperCase()
        });
        this.auditLogs.set(
          cert.certificateId.toUpperCase(),
          Array.isArray(cert.auditLog) ? [...cert.auditLog] : []
        );
      }
    }

    for (const dispute of initialDisputes) {
      if (dispute && dispute.disputeId) {
        this.disputes.set(dispute.disputeId, { ...dispute });
      }
    }
  }

  _appendAudit(certificateId, entry) {
    const key = certificateId.toUpperCase();
    const log = this.auditLogs.get(key) || [];
    log.push({
      ...entry,
      timestamp: entry.timestamp || new Date().toISOString()
    });
    this.auditLogs.set(key, log);
  }

  /**
   * Checks if an active (VALID) certificate already exists for the contributor in the given cycle.
   * @param {string} githubUsername
   * @param {string} cycleId
   * @returns {Object|null}
   */
  findActiveCertificate(githubUsername, cycleId = DEFAULT_CYCLE_ID) {
    const normalized = normalizeGithubUsername(githubUsername).toLowerCase();
    for (const cert of this.certificates.values()) {
      if (
        cert.githubUsername.toLowerCase() === normalized &&
        cert.cycleId === cycleId &&
        cert.status === CERTIFICATE_STATUS.VALID
      ) {
        return sanitizePublicCertificate(cert);
      }
    }
    return null;
  }

  /**
   * Issues a new verifiable certificate. Prevents duplicate active issuance for
   * the same contributor and cycle unless re-issuing through `reissueCertificate`.
   *
   * @param {Object} signals
   * @param {Object} [options]
   * @returns {Object} Public sanitized certificate record
   */
  issueCertificate(signals = {}, options = {}) {
    const eligibility = resolveCertificateEligibility(signals);
    if (!eligibility.eligible) {
      throw new Error(`Cannot issue certificate: ${eligibility.reason}`);
    }

    const cycleId = options.cycleId || DEFAULT_CYCLE_ID;
    const existingActive = this.findActiveCertificate(eligibility.githubUsername, cycleId);
    if (existingActive && !options._allowSupersedeFlow) {
      throw new Error(
        `Duplicate issuance prevented: @${eligibility.githubUsername} already holds valid certificate ${existingActive.certificateId} for cycle ${cycleId}. Use reissueCertificate() to issue a correction.`
      );
    }

    const display = resolveDisplayName({
      githubUsername: eligibility.githubUsername,
      preferredDisplayName: options.preferredDisplayName,
      displayPreference: options.displayPreference,
      consentToPublishName: options.consentToPublishName
    });

    const issueDate = options.issueDate || new Date().toISOString().slice(0, 10);
    const issueYear = parseInt(issueDate.slice(0, 4), 10) || new Date().getUTCFullYear();
    const existingIds = new Set(this.certificates.keys());
    const certificateId = generateCertificateId({
      year: issueYear,
      existingIds,
      randomHexGenerator: options.randomHexGenerator
    });

    const recognitionStatement = options.recognitionStatement
      ? String(options.recognitionStatement).trim().slice(0, 260)
      : `Awarded to ${display.displayName} ${eligibility.tier.recognitionTemplate}`;

    const record = {
      schemaVersion: CERTIFICATE_SCHEMA_VERSION,
      certificateId,
      status: CERTIFICATE_STATUS.VALID,
      projectName: PROJECT_NAME,
      repositoryUrl: REPO_URL,
      cycleId,
      githubUsername: display.githubUsername,
      displayName: display.displayName,
      displaySource: display.displaySource,
      legalNamePublished: display.legalNamePublished,
      tierId: eligibility.tier.id,
      rankLabel: eligibility.tier.label,
      rankingTier: eligibility.rankingTier,
      score: eligibility.score,
      qualifyingMergedPRs: eligibility.qualifyingMergedPRs,
      approvedParticipationSignals: eligibility.approvedParticipationSignals,
      issueDate,
      recognitionStatement,
      verifiedBadges: Array.isArray(options.verifiedBadges) ? [...options.verifiedBadges] : [],
      supersedes: options.supersedes || null,
      supersededBy: null,
      correctionNote: options.correctionNote || null,
      revokedAt: null,
      revocationReason: null,
      issuedBy: options.actor || 'maintainer-review'
    };

    record.digest = computeCertificateDigest(record);
    this.certificates.set(certificateId, record);
    this._appendAudit(certificateId, {
      action: options.supersedes ? 'REISSUED' : 'ISSUED',
      actor: options.actor || 'maintainer-review',
      note: options.correctionNote || `Issued ${record.rankLabel} certificate (${record.score} pts).`,
      timestamp: options.timestamp
    });

    return sanitizePublicCertificate(record);
  }

  /**
   * Corrects and re-issues an already-issued certificate WITHOUT silently mutating it.
   * Marks the original certificate `SUPERSEDED`, preserves its immutable fields and digest,
   * and links it to a newly generated unique certificate ID.
   *
   * @param {string} originalCertificateId
   * @param {Object} updatedSignals
   * @param {Object} [options]
   * @returns {{ original: Object, replacement: Object }}
   */
  reissueCertificate(originalCertificateId, updatedSignals = null, options = {}) {
    const key = String(originalCertificateId || '').trim().toUpperCase();
    const original = this.certificates.get(key);
    if (!original) {
      throw new Error(`Certificate not found: ${originalCertificateId}`);
    }
    if (original.status === CERTIFICATE_STATUS.REVOKED) {
      throw new Error(`Cannot re-issue revoked certificate ${key}. Issue a fresh certificate after resolving the revocation.`);
    }
    if (original.status === CERTIFICATE_STATUS.SUPERSEDED) {
      throw new Error(`Certificate ${key} was already superseded by ${original.supersededBy}.`);
    }

    const reason = String(options.reason || '').trim();
    if (!reason) {
      throw new Error('A correction reason is required to re-issue a certificate.');
    }

    const signalsToUse = updatedSignals || {
      githubUsername: original.githubUsername,
      mergedFeaturePRs: original.qualifyingMergedPRs
    };

    const replacement = this.issueCertificate(
      { ...signalsToUse, githubUsername: original.githubUsername },
      {
        cycleId: original.cycleId,
        preferredDisplayName: options.preferredDisplayName ?? (original.displaySource !== DISPLAY_PREFERENCES.GITHUB_USERNAME ? original.displayName : ''),
        displayPreference: options.displayPreference ?? original.displaySource,
        consentToPublishName: options.consentToPublishName ?? (original.displaySource !== DISPLAY_PREFERENCES.GITHUB_USERNAME),
        issueDate: options.issueDate,
        verifiedBadges: options.verifiedBadges ?? original.verifiedBadges,
        supersedes: key,
        correctionNote: reason,
        actor: options.actor || 'maintainer-review',
        timestamp: options.timestamp,
        randomHexGenerator: options.randomHexGenerator,
        _allowSupersedeFlow: true
      }
    );

    // Mark original SUPERSEDED without altering any original recognition/tier/digest fields
    const updatedOriginal = {
      ...original,
      status: CERTIFICATE_STATUS.SUPERSEDED,
      supersededBy: replacement.certificateId,
      correctionNote: reason
    };
    this.certificates.set(key, updatedOriginal);
    this._appendAudit(key, {
      action: 'SUPERSEDED',
      actor: options.actor || 'maintainer-review',
      note: `Superseded by ${replacement.certificateId}. Reason: ${reason}`,
      timestamp: options.timestamp
    });

    return {
      original: sanitizePublicCertificate(updatedOriginal),
      replacement
    };
  }

  /**
   * Revokes an issued certificate with an auditable tombstone reason and timestamp.
   * Never deletes or silently edits the original record.
   *
   * @param {string} certificateId
   * @param {Object} meta
   * @returns {Object} Revoked public certificate summary
   */
  revokeCertificate(certificateId, meta = {}) {
    const key = String(certificateId || '').trim().toUpperCase();
    const record = this.certificates.get(key);
    if (!record) {
      throw new Error(`Certificate not found: ${certificateId}`);
    }
    if (record.status === CERTIFICATE_STATUS.REVOKED) {
      throw new Error(`Certificate ${key} is already revoked.`);
    }

    const reason = String(meta.reason || '').trim();
    if (!reason) {
      throw new Error('A public revocation reason is required for audit transparency.');
    }

    const revokedAt = meta.timestamp || new Date().toISOString();
    const updated = {
      ...record,
      status: CERTIFICATE_STATUS.REVOKED,
      revokedAt,
      revocationReason: reason
    };

    this.certificates.set(key, updated);
    this._appendAudit(key, {
      action: 'REVOKED',
      actor: meta.actor || 'maintainer-review',
      note: `Revoked. Reason: ${reason}`,
      timestamp: revokedAt
    });

    return sanitizePublicCertificate(updated);
  }

  /**
   * Verifies a certificate ID and strictly distinguishes VALID, REVOKED, SUPERSEDED, and UNKNOWN.
   * Returns only approved public fields.
   *
   * @param {string} certificateId
   * @returns {{ verificationStatus: 'VALID'|'REVOKED'|'SUPERSEDED'|'UNKNOWN', certificate: Object|null, message: string, auditSummary: Array }}
   */
  verifyCertificate(certificateId) {
    const raw = String(certificateId || '').trim().toUpperCase();
    if (!raw || !isValidCertificateIdFormat(raw)) {
      return {
        verificationStatus: 'UNKNOWN',
        certificate: null,
        message: 'No certificate found. Check the certificate ID format (CHS-CERT-YYYY-XXXXXXXX) and try again.',
        auditSummary: []
      };
    }

    const record = this.certificates.get(raw);
    if (!record) {
      return {
        verificationStatus: 'UNKNOWN',
        certificate: null,
        message: `Certificate ID ${raw} was not found in the Civic Help Setu certificate registry.`,
        auditSummary: []
      };
    }

    const publicCert = sanitizePublicCertificate(record);
    const auditSummary = (this.auditLogs.get(raw) || []).map((entry) => ({
      action: entry.action,
      timestamp: entry.timestamp,
      note: entry.note
    }));

    if (record.status === CERTIFICATE_STATUS.REVOKED) {
      return {
        verificationStatus: 'REVOKED',
        certificate: publicCert,
        message: `This certificate was revoked on ${String(record.revokedAt || '').slice(0, 10) || 'an earlier date'} and is no longer valid.`,
        auditSummary
      };
    }

    if (record.status === CERTIFICATE_STATUS.SUPERSEDED) {
      return {
        verificationStatus: 'SUPERSEDED',
        certificate: publicCert,
        message: `This certificate was corrected and superseded by ${record.supersededBy}. Please verify the replacement certificate.`,
        auditSummary
      };
    }

    return {
      verificationStatus: 'VALID',
      certificate: publicCert,
      message: `Verified valid ${publicCert.rankLabel} certificate issued by Civic Help Setu.`,
      auditSummary
    };
  }

  /**
   * Lists all public certificates (optionally filtered by status).
   * @param {{ status?: string }} [filter]
   * @returns {Object[]}
   */
  listPublicCertificates(filter = {}) {
    const results = [];
    for (const record of this.certificates.values()) {
      if (filter.status && record.status !== filter.status) continue;
      results.push(sanitizePublicCertificate(record));
    }
    return results.sort((a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''));
  }

  /**
   * Submits a manual review request for a disputed contribution record or rank.
   * @param {Object} request
   * @returns {Object}
   */
  submitDispute(request = {}) {
    const githubUsername = normalizeGithubUsername(request.githubUsername || '');
    const reason = String(request.reason || '').trim();
    if (!githubUsername) {
      throw new Error('GitHub username is required to submit a contribution dispute.');
    }
    if (reason.length < 15) {
      throw new Error('Please describe the disputed contribution record in at least 15 characters.');
    }

    const safeEvidenceLinks = (Array.isArray(request.evidenceLinks) ? request.evidenceLinks : [])
      .map((url) => String(url || '').trim())
      .filter((url) => {
        try {
          const parsed = new URL(url);
          return parsed.protocol === 'https:' && parsed.hostname === 'github.com';
        } catch {
          return false;
        }
      })
      .slice(0, 5);

    const disputeId = `DSP-${sha256Hex(`${githubUsername}-${Date.now()}-${reason}`).slice(0, 8).toUpperCase()}`;
    const dispute = {
      disputeId,
      certificateId: request.certificateId ? String(request.certificateId).trim().toUpperCase() : null,
      githubUsername,
      reason: reason.slice(0, 1000),
      evidenceLinks: safeEvidenceLinks,
      status: DISPUTE_STATUS.OPEN,
      submittedAt: request.submittedAt || new Date().toISOString(),
      reviewedAt: null,
      resolutionNote: null
    };

    this.disputes.set(disputeId, dispute);
    return { ...dispute };
  }

  /**
   * Updates the status of a manual review dispute with an auditable resolution note.
   * @param {string} disputeId
   * @param {Object} update
   * @returns {Object}
   */
  updateDisputeStatus(disputeId, update = {}) {
    const dispute = this.disputes.get(disputeId);
    if (!dispute) {
      throw new Error(`Dispute not found: ${disputeId}`);
    }
    if (!Object.values(DISPUTE_STATUS).includes(update.status)) {
      throw new Error(`Invalid dispute status: ${update.status}`);
    }
    const updated = {
      ...dispute,
      status: update.status,
      reviewedAt: update.timestamp || new Date().toISOString(),
      resolutionNote: update.resolutionNote ? String(update.resolutionNote).trim().slice(0, 500) : dispute.resolutionNote
    };
    this.disputes.set(disputeId, updated);
    return { ...updated };
  }

  listDisputes() {
    return Array.from(this.disputes.values());
  }

  /**
   * Evaluates a full list of contributor records (e.g., from paginated GitHub sync)
   * without skipping anyone, flagging duplicates and bot exclusions clearly.
   *
   * @param {Array<Object>} contributorRecords
   * @param {{ cycleId?: string }} [options]
   * @returns {Object}
   */
  batchEvaluateContributors(contributorRecords = [], options = {}) {
    const cycleId = options.cycleId || DEFAULT_CYCLE_ID;
    const seen = new Set();
    const eligible = [];
    const ineligible = [];
    const botsExcluded = [];
    const duplicatesSkipped = [];

    for (const record of contributorRecords) {
      const normalized = normalizeGithubUsername(record?.githubUsername || record?.username || '');
      const key = normalized.toLowerCase();
      if (key && seen.has(key)) {
        duplicatesSkipped.push(normalized);
        continue;
      }
      if (key) seen.add(key);

      const assessment = resolveCertificateEligibility(record);
      if (assessment.excludedAsBot) {
        botsExcluded.push(assessment);
      } else if (assessment.eligible) {
        const existingActive = this.findActiveCertificate(assessment.githubUsername, cycleId);
        eligible.push({
          ...assessment,
          alreadyIssuedCertificateId: existingActive?.certificateId || null
        });
      } else {
        ineligible.push(assessment);
      }
    }

    return {
      totalProcessed: eligible.length + ineligible.length + botsExcluded.length,
      eligible,
      ineligible,
      botsExcluded,
      duplicatesSkipped
    };
  }

  /**
   * Exports a sanitized JSON snapshot suitable for public static hosting/verification.
   * Never includes emails, private notes, or internal disputes.
   */
  exportPublicLedger() {
    return {
      schemaVersion: CERTIFICATE_SCHEMA_VERSION,
      projectName: PROJECT_NAME,
      repositoryUrl: REPO_URL,
      generatedAt: new Date().toISOString(),
      nonAccreditationNotice: NON_ACCREDITATION_NOTICE,
      tiers: CERTIFICATE_TIERS,
      scoringWeights: SCORING_WEIGHTS,
      certificates: this.listPublicCertificates()
    };
  }
}

export { SCORING_WEIGHTS, CONTRIBUTOR_TIERS };
