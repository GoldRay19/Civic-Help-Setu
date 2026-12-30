/**
 * @file verificationEngine.js
 * @description Pure, deterministic verification, lifecycle evaluation, duplicate
 * detection, conflicting-authority detection, suspicious-report creation, and
 * low-bandwidth plain-text brief generation for Issue #8031.
 */

import {
  ALERT_LIFECYCLE_STATES,
  AUTHORITY_TIER_RANK,
  DEFAULT_STALE_WINDOW_DAYS,
  NEAR_DUPLICATE_THRESHOLD,
  SOURCE_AVAILABILITY,
  VERIFICATION_VERDICTS,
  analyzeNoticeUrl,
  isValidCalendarDate,
  parseZonedIsoTimestamp,
  validateDatasetIntegrity,
  validateSuspiciousReportDraft,
  validateVerifySubmission,
} from './schema.js';
import {
  computeFingerprint,
  detectSensitiveRedactions,
  extractUrlsFromText,
  redactUserText,
  safeOfficialSourceUrl,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'that',
  'this',
  'with',
  'from',
  'into',
  'your',
  'have',
  'will',
  'are',
  'was',
  'were',
  'been',
  'being',
  'sample',
  'illustrative',
  'notice',
  'alert',
  'please',
  'here',
]);

const FORWARD_PREFIX_RE =
  /^(?:(?:forwarded(?:\s+many\s+times)?|fwd|urgent(?:\s+share)?|breaking|share\s+immediately|must\s+share|important)\s*[:!-]*\s*)+/i;

const URL_RISK_ORDER = Object.freeze({
  forged: 4,
  suspicious: 3,
  unverified_gov: 2,
  official: 1,
  none: 0,
});

const MS_PER_DAY = 86400000;

/**
 * Strips markup, embedded URLs, common forwarding headers, punctuation, and
 * redundant whitespace for deterministic matching and duplicate detection.
 */
export function normalizeForComparison(value = '') {
  let text = sanitizePlainText(String(value ?? ''), { max: 4000, multiline: false });
  text = text.replace(FORWARD_PREFIX_RE, '');
  text = text.replace(/(?:https?|javascript|data|vbscript):[^\s]+/gi, ' ');
  text = text.toLowerCase();
  text = text.replace(/[^a-z0-9\s]+/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

/**
 * Tokenizes normalized text while retaining digits (such as revision numbers).
 */
export function tokenizeText(value = '') {
  const normalized = normalizeForComparison(value);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((tok) => tok.length > 1 || /^\d+$/.test(tok))
    .filter((tok) => !STOP_WORDS.has(tok));
}

function buildBigrams(tokens = []) {
  if (tokens.length < 2) return new Set(tokens);
  const set = new Set();
  for (let i = 0; i < tokens.length - 1; i += 1) {
    set.add(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return set;
}

/**
 * Computes deterministic similarity in [0, 1] using Jaccard overlap on tokens
 * combined with Dice overlap on token bigrams (and containment boost for short
 * headline queries matching a longer official notice).
 */
export function computeTextSimilarity(a = '', b = '') {
  const normA = normalizeForComparison(a);
  const normB = normalizeForComparison(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokensA = tokenizeText(normA);
  const tokensB = tokenizeText(normB);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let shared = 0;
  for (const tok of setA) {
    if (setB.has(tok)) shared += 1;
  }

  const unionSize = setA.size + setB.size - shared;
  const jaccard = unionSize > 0 ? shared / unionSize : 0;

  const biA = buildBigrams(tokensA);
  const biB = buildBigrams(tokensB);
  let biShared = 0;
  for (const bg of biA) {
    if (biB.has(bg)) biShared += 1;
  }
  const diceBigram = biA.size + biB.size > 0 ? (2 * biShared) / (biA.size + biB.size) : 0;

  return Math.min(1, Number((0.65 * jaccard + 0.35 * diceBigram).toFixed(4)));
}

function computeQueryContainment(queryText = '', targetText = '') {
  const qTokens = new Set(tokenizeText(queryText));
  const tTokens = new Set(tokenizeText(targetText));
  if (qTokens.size < 2 || tTokens.size === 0) return 0;
  let shared = 0;
  for (const tok of qTokens) {
    if (tTokens.has(tok)) shared += 1;
  }
  return shared / qTokens.size;
}

/**
 * Formats a timezone-qualified ISO timestamp into both IST and UTC strings so
 * midnight boundary decisions are transparent.
 */
export function formatTimestampWithOffset(isoValue) {
  const parsed = parseZonedIsoTimestamp(isoValue);
  if (!parsed.valid) {
    return {
      raw: isoValue ? String(isoValue) : 'Not published',
      ist: 'Unverified / missing timezone',
      utc: 'Unverified / missing timezone',
      valid: false,
    };
  }
  const date = new Date(parsed.ms);
  const istFormatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return {
    raw: String(isoValue),
    ist: `${istFormatter.format(date)} IST`,
    utc: parsed.isoNormalized.replace('T', ' ').replace(/\.\d+Z$/, ' UTC'),
    valid: true,
  };
}

/**
 * Evaluates calendar-day staleness against the reference date (YYYY-MM-DD).
 */
export function evaluateStaleness(lastVerifiedDate, referenceDateStr, staleWindowDays = DEFAULT_STALE_WINDOW_DAYS) {
  if (!isValidCalendarDate(lastVerifiedDate) || !isValidCalendarDate(referenceDateStr)) {
    return { isStale: true, ageDays: null };
  }
  const [vy, vm, vd] = lastVerifiedDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDateStr.split('-').map(Number);
  const verifiedMs = Date.UTC(vy, vm - 1, vd);
  const refMs = Date.UTC(ry, rm - 1, rd);
  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  return {
    isStale: ageDays > staleWindowDays,
    ageDays,
  };
}

function getLatestRevisionId(alert, alertMap) {
  const visited = new Set([alert.id]);
  let current = alert;
  let cycleDetected = false;
  let missingTargetId = null;

  while (current?.supersededById) {
    const nextId = current.supersededById;
    if (visited.has(nextId)) {
      cycleDetected = true;
      break;
    }
    const next = alertMap.get(nextId);
    if (!next) {
      missingTargetId = nextId;
      break;
    }
    visited.add(nextId);
    current = next;
  }

  return {
    latestRevisionId: current?.id || alert.id,
    chainLength: visited.size,
    cycleDetected,
    missingTargetId,
  };
}

/**
 * Classifies one alert record strictly against the reference timestamp.
 */
export function evaluateAlertLifecycle(alert, source, alertMap, referenceTimeIso, staleWindowDays = DEFAULT_STALE_WINDOW_DAYS) {
  const refParsed = parseZonedIsoTimestamp(referenceTimeIso);
  const refMs = refParsed.valid ? refParsed.ms : Date.now();
  const refDateStr = (refParsed.valid ? refParsed.isoNormalized : new Date(refMs).toISOString()).slice(0, 10);

  const flags = [];
  const safeUrl = safeOfficialSourceUrl(alert.sourceUrl);
  if (!safeUrl) flags.push('invalid_source_url');

  const sourceUnavailable =
    source?.availability === SOURCE_AVAILABILITY.UNAVAILABLE ||
    alert.sourceAvailability === SOURCE_AVAILABILITY.UNAVAILABLE;
  if (sourceUnavailable) flags.push('source_unavailable');

  const lastVerifiedDate = alert.lastVerifiedDate || source?.lastVerifiedDate || '';
  const { isStale, ageDays } = evaluateStaleness(lastVerifiedDate, refDateStr, staleWindowDays);
  if (isStale) flags.push('stale_verification');

  const issueParsed = parseZonedIsoTimestamp(alert.issueTime);
  if (!issueParsed.valid) flags.push('issue_time_ambiguous');
  else if (issueParsed.ms > refMs) flags.push('future_effective');

  const expiryProvided = alert.expiryTime !== null && alert.expiryTime !== undefined && alert.expiryTime !== '';
  const expiryParsed = expiryProvided ? parseZonedIsoTimestamp(alert.expiryTime) : null;
  if (!expiryProvided) {
    flags.push('missing_expiry_data');
  } else if (!expiryParsed.valid) {
    flags.push('timezone_ambiguous');
  }

  const hasSourceCondition = Boolean(String(alert.sourceCondition || '').trim());
  if (!hasSourceCondition) {
    flags.push('missing_source_condition');
  }

  const withdrawnParsed = alert.withdrawnAt ? parseZonedIsoTimestamp(alert.withdrawnAt) : null;
  const revInfo = getLatestRevisionId(alert, alertMap);
  if (revInfo.cycleDetected) flags.push('supersession_cycle');
  if (revInfo.missingTargetId) flags.push('missing_superseding_notice');

  let lifecycleState = ALERT_LIFECYCLE_STATES.ACTIVE;
  let autoExpiryBlocked = false;

  if (withdrawnParsed?.valid && withdrawnParsed.ms <= refMs) {
    lifecycleState = ALERT_LIFECYCLE_STATES.WITHDRAWN;
  } else if (alert.supersededById && !revInfo.cycleDetected && !revInfo.missingTargetId) {
    lifecycleState = ALERT_LIFECYCLE_STATES.SUPERSEDED;
  } else if (revInfo.cycleDetected || revInfo.missingTargetId) {
    lifecycleState = ALERT_LIFECYCLE_STATES.UNVERIFIED;
  } else if (expiryProvided && !expiryParsed.valid) {
    lifecycleState = ALERT_LIFECYCLE_STATES.UNVERIFIED;
    autoExpiryBlocked = true;
  } else if (expiryParsed?.valid && expiryParsed.ms <= refMs) {
    if (hasSourceCondition) {
      lifecycleState = ALERT_LIFECYCLE_STATES.EXPIRED;
    } else {
      // Never auto-expire without an explicit official source condition.
      lifecycleState = ALERT_LIFECYCLE_STATES.UNVERIFIED;
      autoExpiryBlocked = true;
    }
  } else if (sourceUnavailable && isStale) {
    lifecycleState = ALERT_LIFECYCLE_STATES.UNVERIFIED;
  }

  return {
    ...alert,
    safeSourceUrl: safeUrl,
    sourceOwner: source?.owner || alert.issuingAuthority,
    sourceShortName: source?.shortName || alert.issuingAuthority,
    sourceLastVerifiedDate: lastVerifiedDate,
    lifecycleState,
    flags: Array.from(new Set(flags)),
    autoExpiryBlocked,
    isStale,
    sourceUnavailable,
    ageDays,
    issueTimeFormatted: formatTimestampWithOffset(alert.issueTime),
    expiryTimeFormatted: expiryProvided ? formatTimestampWithOffset(alert.expiryTime) : null,
    withdrawnAtFormatted: alert.withdrawnAt ? formatTimestampWithOffset(alert.withdrawnAt) : null,
    latestRevisionId: revInfo.latestRevisionId,
    revisionChainLength: revInfo.chainLength,
    normalizedKey: normalizeForComparison(`${alert.title} ${alert.summary}`),
    duplicateOfIds: [],
    conflictIds: [],
  };
}

/**
 * Detects exact and near-duplicate records in a list using normalized text
 * comparison and token Jaccard + bigram Dice similarity.
 *
 * Accepts an optional `areLinked(a, b)` predicate to exclude legitimate
 * revision pairs (`supersedesId` / `supersededById`) from duplicate flags.
 */
export function detectDuplicateGroups(
  items = [],
  {
    textSelector = (item) => `${item.title || ''} ${item.summary || ''}`,
    scopeSelector = (item) => item.jurisdictionCode || item.jurisdiction || '',
    idSelector = (item) => item.id,
    areLinked = () => false,
    threshold = NEAR_DUPLICATE_THRESHOLD,
  } = {}
) {
  const pairDetails = [];
  const parent = new Map();
  const itemById = new Map();

  for (const item of items) {
    const id = idSelector(item);
    parent.set(id, id);
    itemById.set(id, item);
  }

  const find = (id) => {
    let curr = id;
    while (parent.get(curr) !== curr) {
      curr = parent.get(curr);
    }
    return curr;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      if (areLinked(a, b)) continue;

      const scopeA = normalizeForComparison(scopeSelector(a));
      const scopeB = normalizeForComparison(scopeSelector(b));
      if (scopeA && scopeB && scopeA !== scopeB) continue;

      const textA = textSelector(a);
      const textB = textSelector(b);
      const normA = normalizeForComparison(textA);
      const normB = normalizeForComparison(textB);
      if (!normA || !normB) continue;

      if (normA === normB) {
        pairDetails.push({
          aId: idSelector(a),
          bId: idSelector(b),
          matchType: 'exact_duplicate',
          similarity: 1,
        });
        union(idSelector(a), idSelector(b));
      } else {
        const similarity = computeTextSimilarity(textA, textB);
        if (similarity >= threshold) {
          pairDetails.push({
            aId: idSelector(a),
            bId: idSelector(b),
            matchType: 'near_duplicate',
            similarity,
          });
          union(idSelector(a), idSelector(b));
        }
      }
    }
  }

  const groupMap = new Map();
  for (const pair of pairDetails) {
    const root = find(pair.aId);
    if (!groupMap.has(root)) groupMap.set(root, new Set());
    groupMap.get(root).add(pair.aId);
    groupMap.get(root).add(pair.bId);
  }

  const groups = [];
  const duplicateIds = new Set();
  for (const [rootId, memberSet] of groupMap.entries()) {
    const memberIds = Array.from(memberSet);
    if (memberIds.length > 1) {
      groups.push({
        groupId: `dup-${computeFingerprint(memberIds.sort().join('|'))}`,
        primaryId: rootId,
        memberIds,
      });
      for (const id of memberIds) duplicateIds.add(id);
    }
  }

  return { groups, duplicateIds, pairDetails };
}

/**
 * Detects conflicting active official statements covering the same jurisdiction
 * and hazard type with differing severity or recommended action instructions.
 * Never suppresses a conflict or fabricates certainty on tier/recency tension.
 */
export function detectAuthorityConflicts(evaluatedAlerts = []) {
  const activeAlerts = evaluatedAlerts.filter(
    (a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.ACTIVE
  );
  const buckets = new Map();

  for (const alert of activeAlerts) {
    const key = `${normalizeForComparison(alert.jurisdictionCode || alert.jurisdiction)}::${normalizeForComparison(alert.hazardType)}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(alert);
  }

  const conflicts = [];
  for (const [bucketKey, group] of buckets.entries()) {
    if (group.length < 2) continue;
    const distinctSources = new Set(group.map((a) => a.sourceId || a.issuingAuthority));
    const distinctActions = new Set(group.map((a) => `${a.severity}|${a.actionCode || a.recommendedAction}`));
    if (distinctSources.size < 2 || distinctActions.size < 2) continue;

    const byTier = [...group].sort((a, b) => {
      const rankDiff = (AUTHORITY_TIER_RANK[b.authorityTier] || 0) - (AUTHORITY_TIER_RANK[a.authorityTier] || 0);
      if (rankDiff !== 0) return rankDiff;
      return parseZonedIsoTimestamp(b.issueTime).ms - parseZonedIsoTimestamp(a.issueTime).ms;
    });

    const byRecency = [...group].sort(
      (a, b) => (parseZonedIsoTimestamp(b.issueTime).ms || 0) - (parseZonedIsoTimestamp(a.issueTime).ms || 0)
    );

    const highestTierAlert = byTier[0];
    const newestAlert = byRecency[0];
    const topRank = AUTHORITY_TIER_RANK[highestTierAlert.authorityTier] || 0;
    const sameTopTierCount = byTier.filter(
      (a) => (AUTHORITY_TIER_RANK[a.authorityTier] || 0) === topRank
    ).length;

    const tierRecencyTension = highestTierAlert.id !== newestAlert.id;
    const equalTierConflict = sameTopTierCount > 1;

    let resolutionNote =
      'Multiple active official notices differ for this jurisdiction and hazard. Do not assume one cancels the other without checking both issuing portals.';
    if (tierRecencyTension) {
      resolutionNote =
        `Uncertain conflict: ${highestTierAlert.sourceShortName} (${highestTierAlert.authorityTier}) holds higher tier, while ${newestAlert.sourceShortName} (${newestAlert.authorityTier}) was issued more recently. Check both official portals and local district instructions directly.`;
    } else if (equalTierConflict) {
      resolutionNote =
        'Uncertain conflict: equal-tier authorities disagree on severity or guidance. Confirm directly with the issuing authorities before acting.';
    }

    conflicts.push({
      id: `conflict-${computeFingerprint(bucketKey)}`,
      jurisdictionCode: group[0].jurisdictionCode,
      jurisdictionLabel: group[0].jurisdiction,
      hazardType: group[0].hazardType,
      alertIds: group.map((a) => a.id),
      alerts: byRecency,
      highestTierAlertId: highestTierAlert.id,
      newestAlertId: newestAlert.id,
      tierRecencyTension,
      equalTierConflict,
      resolutionNote,
    });
  }

  return conflicts;
}

/**
 * Evaluates the entire source + alert catalog at a given reference timestamp.
 */
export function evaluateAlertDataset(
  sources = [],
  alerts = [],
  { referenceTime = new Date().toISOString(), staleWindowDays = DEFAULT_STALE_WINDOW_DAYS } = {}
) {
  const integrity = validateDatasetIntegrity(sources, alerts);
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const rawAlertMap = new Map(alerts.map((a) => [a.id, a]));

  const refParsed = parseZonedIsoTimestamp(referenceTime);
  const refDateStr = (refParsed.valid ? refParsed.isoNormalized : new Date().toISOString()).slice(0, 10);

  const evaluatedSources = sources.map((source) => {
    const staleness = evaluateStaleness(source.lastVerifiedDate, refDateStr, staleWindowDays);
    return {
      ...source,
      safeUrl: safeOfficialSourceUrl(source.url),
      isStale: staleness.isStale,
      ageDays: staleness.ageDays,
    };
  });

  const evaluatedAlerts = alerts.map((alert) =>
    evaluateAlertLifecycle(alert, sourceMap.get(alert.sourceId), rawAlertMap, referenceTime, staleWindowDays)
  );

  const areRevisionLinked = (a, b) =>
    a.supersedesId === b.id ||
    b.supersedesId === a.id ||
    a.supersededById === b.id ||
    b.supersededById === a.id;

  const duplicateResult = detectDuplicateGroups(evaluatedAlerts, {
    areLinked: areRevisionLinked,
  });

  for (const pair of duplicateResult.pairDetails) {
    const a = evaluatedAlerts.find((item) => item.id === pair.aId);
    const b = evaluatedAlerts.find((item) => item.id === pair.bId);
    if (a && !a.duplicateOfIds.includes(b.id)) a.duplicateOfIds.push(b.id);
    if (b && !b.duplicateOfIds.includes(a.id)) b.duplicateOfIds.push(a.id);
  }

  const conflicts = detectAuthorityConflicts(evaluatedAlerts);
  for (const conflict of conflicts) {
    for (const alertId of conflict.alertIds) {
      const target = evaluatedAlerts.find((item) => item.id === alertId);
      if (target && !target.conflictIds.includes(conflict.id)) {
        target.conflictIds.push(conflict.id);
      }
    }
  }

  const summary = {
    totalAlerts: evaluatedAlerts.length,
    activeCount: evaluatedAlerts.filter((a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.ACTIVE).length,
    expiredCount: evaluatedAlerts.filter((a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.EXPIRED).length,
    withdrawnCount: evaluatedAlerts.filter((a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.WITHDRAWN).length,
    supersededCount: evaluatedAlerts.filter((a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.SUPERSEDED).length,
    unverifiedCount: evaluatedAlerts.filter((a) => a.lifecycleState === ALERT_LIFECYCLE_STATES.UNVERIFIED).length,
    staleAlertsCount: evaluatedAlerts.filter((a) => a.isStale).length,
    staleSourcesCount: evaluatedSources.filter((s) => s.isStale).length,
    unavailableSourcesCount: evaluatedSources.filter(
      (s) => s.availability === SOURCE_AVAILABILITY.UNAVAILABLE
    ).length,
    duplicateGroupsCount: duplicateResult.groups.length,
    conflictsCount: conflicts.length,
  };

  return {
    referenceTime,
    referenceDate: refDateStr,
    staleWindowDays,
    integrity,
    sources: evaluatedSources,
    alerts: evaluatedAlerts,
    duplicateGroups: duplicateResult.groups,
    conflicts,
    summary,
  };
}

function scoreAlertMatch(submission, alert) {
  const queryText = `${submission.noticeText || ''}`.trim();
  const alertText = `${alert.title} ${alert.summary} ${alert.recommendedAction || ''} ${alert.hazardType || ''}`;

  const textSim = queryText ? computeTextSimilarity(queryText, alertText) : 0;
  const titleSim = queryText ? computeTextSimilarity(queryText, alert.title) : 0;
  const containment = queryText ? computeQueryContainment(queryText, alertText) : 0;
  const rawTextScore = Math.max(textSim, titleSim, containment * 0.85);

  const claimLower = (submission.claimedAuthority || '').toLowerCase().trim();
  const authorityMatch =
    Boolean(claimLower) &&
    (alert.issuingAuthority.toLowerCase().includes(claimLower) ||
      alert.sourceShortName.toLowerCase().includes(claimLower) ||
      claimLower.includes(alert.sourceShortName.toLowerCase()));

  const jurLower = (submission.jurisdiction || '').toLowerCase().trim();
  const jurisdictionMatch =
    Boolean(jurLower) &&
    (alert.jurisdictionCode.toLowerCase() === jurLower ||
      alert.jurisdiction.toLowerCase().includes(jurLower));

  // Require meaningful text similarity so unrelated notices don't match purely on agency/state.
  const qualifiedText = rawTextScore >= 0.34;
  let score = qualifiedText ? rawTextScore : rawTextScore * 0.4;
  if (qualifiedText && authorityMatch) score += 0.14;
  if (qualifiedText && jurisdictionMatch) score += 0.08;

  return {
    alert,
    score: Math.min(1, Number(score.toFixed(4))),
    rawTextScore: Number(rawTextScore.toFixed(4)),
    qualifiedText,
    authorityMatch,
    jurisdictionMatch,
  };
}

/**
 * Verifies a circulating emergency notice against official alert records.
 * Enforces safety-first precedence:
 *   1. Screenshot-only submissions are NEVER authenticated.
 *   2. Forged / suspicious URLs override any text similarity.
 *   3. No-match explains uncertainty without declaring an emergency false.
 *   4. Withdrawn, revised/superseded, expired, stale/unavailable, and conflicting
 *      alerts surface full metadata and revision/uncertainty details.
 */
export function verifyCirculatingNotice(submission = {}, datasetEval, suspiciousReports = []) {
  const validation = validateVerifySubmission(submission);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
    };
  }

  const rawText = String(submission.noticeText || '');
  const rawUrl = String(submission.sourceUrl || '').trim();
  const claimedAuthority = sanitizePlainText(submission.claimedAuthority || '', { max: 160, multiline: false });
  const jurisdiction = sanitizePlainText(submission.jurisdiction || '', { max: 120, multiline: false });
  const channel = submission.channel || 'whatsapp_forward';
  const screenshotOnly = Boolean(submission.screenshotOnly) || channel === 'screenshot_only';

  const redactionCheck = detectSensitiveRedactions(rawText, { max: 2000, multiline: true });
  const sources = datasetEval?.sources || [];
  const alerts = datasetEval?.alerts || [];
  const conflicts = datasetEval?.conflicts || [];
  const alertMap = new Map(alerts.map((a) => [a.id, a]));

  // Inspect explicit URL field plus any links embedded inside the pasted message.
  const embeddedUrls = extractUrlsFromText(rawText);
  const allUrls = [];
  if (rawUrl) allUrls.push(rawUrl);
  for (const u of embeddedUrls) {
    if (!allUrls.some((existing) => existing.toLowerCase() === u.toLowerCase())) {
      allUrls.push(u);
    }
  }

  const urlAnalyses = allUrls.map((u) => analyzeNoticeUrl(u, sources, claimedAuthority));
  urlAnalyses.sort((a, b) => (URL_RISK_ORDER[b.status] || 0) - (URL_RISK_ORDER[a.status] || 0));
  const primaryUrlAnalysis =
    urlAnalyses[0] || analyzeNoticeUrl('', sources, claimedAuthority);

  // Match against official alerts.
  const rankedMatches = alerts
    .map((alert) => scoreAlertMatch({ noticeText: redactionCheck.redacted, claimedAuthority, jurisdiction }, alert))
    .filter((m) => m.qualifiedText)
    .sort((a, b) => b.score - a.score);

  const bestMatchObj = rankedMatches[0] || null;
  const bestMatch = bestMatchObj?.alert || null;
  const latestRevision = bestMatch ? alertMap.get(bestMatch.latestRevisionId) || bestMatch : null;
  const matchingConflicts = bestMatch
    ? conflicts.filter((c) => c.alertIds.includes(bestMatch.id))
    : [];

  // Cross-check against existing local suspicious reports for duplicate awareness.
  const similarSuspiciousReports = redactionCheck.redacted
    ? suspiciousReports
        .map((rpt) => ({
          report: rpt,
          similarity: computeTextSimilarity(redactionCheck.redacted, rpt.summary || ''),
        }))
        .filter((entry) => entry.similarity >= 0.48)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 3)
    : [];

  let verdict = VERIFICATION_VERDICTS.UNVERIFIED_NO_MATCH;
  let headline = 'No matching official alert found in this local registry';
  let explanation =
    'This notice did not closely match any record in the local snapshot. That does NOT prove a real emergency is false or safe — always check the official authority portal directly.';
  let authenticated = false;
  let uncertaintyLevel = 'high';
  let nextSteps = [
    'Open the relevant official Government of India portal directly (do not follow forwarded links).',
    'If the message uses urgent or threatening language, do not forward it until verified.',
    'You can log a non-sensitive suspicious report locally so duplicate forwards are tracked.',
  ];

  if (screenshotOnly) {
    verdict = VERIFICATION_VERDICTS.CANNOT_AUTHENTICATE_SCREENSHOT;
    headline = 'Cannot authenticate from a forwarded screenshot alone';
    explanation =
      'Screenshots can be cropped, edited, or taken from old or different-district alerts. Even when text or a portal address looks official, Civic Help Setu never marks a screenshot-only notice as authentic.';
    authenticated = false;
    uncertaintyLevel = 'high';
    nextSteps = [
      'Open the issuing authority portal directly by typing or selecting the verified link in Official Sources.',
      'Check the publication date, timezone, affected district/jurisdiction, and expiry or withdrawal notice.',
      bestMatch
        ? `Possible related registry entry (unconfirmed via screenshot): "${bestMatch.title}". Verify directly at ${bestMatch.safeSourceUrl}.`
        : 'Do not forward the screenshot until confirmed directly on an official source.',
    ];
  } else if (primaryUrlAnalysis.status === 'forged' || primaryUrlAnalysis.status === 'suspicious') {
    verdict = VERIFICATION_VERDICTS.FORGED_OR_UNTRUSTED_LINK;
    headline =
      primaryUrlAnalysis.status === 'forged'
        ? 'High risk: forged or unsafe link detected'
        : 'Caution: untrusted or suspicious link detected';
    explanation = primaryUrlAnalysis.explanation;
    authenticated = false;
    uncertaintyLevel = 'high';
    nextSteps = [
      'Do NOT click the link, enter personal details, share OTPs, or send money.',
      'Check the issuing authority directly using its verified portal link in Official Sources.',
      'Log a redacted suspicious-message report locally to help flag repeated forwards.',
    ];
  } else if (bestMatch) {
    if (bestMatch.lifecycleState === ALERT_LIFECYCLE_STATES.WITHDRAWN) {
      verdict = VERIFICATION_VERDICTS.WITHDRAWN_NOTICE;
      headline = 'Official alert was withdrawn';
      explanation = `This notice matches "${bestMatch.title}", which was officially withdrawn on ${bestMatch.withdrawnAtFormatted?.ist || bestMatch.withdrawnAt}. Reason: ${bestMatch.withdrawalReason || 'See official portal.'}`;
      authenticated = false;
      uncertaintyLevel = 'medium';
      nextSteps = [
        'Do not share this withdrawn notice as an active warning.',
        `Confirm any follow-up guidance directly on ${bestMatch.safeSourceUrl}.`,
      ];
    } else if (bestMatch.lifecycleState === ALERT_LIFECYCLE_STATES.SUPERSEDED) {
      verdict = VERIFICATION_VERDICTS.REVISED_OR_SUPERSEDED;
      headline = 'Outdated version — alert has been revised';
      explanation = `This notice matches an earlier revision (v${bestMatch.revisionNumber}) that was replaced by "${latestRevision.title}" (v${latestRevision.revisionNumber}).`;
      authenticated = false;
      uncertaintyLevel = 'medium';
      nextSteps = [
        `Read the latest revision (v${latestRevision.revisionNumber}) in Alert Board or Revision History.`,
        `Check ${latestRevision.safeSourceUrl} for any newer changes since ${latestRevision.lastVerifiedDate}.`,
      ];
    } else if (bestMatch.lifecycleState === ALERT_LIFECYCLE_STATES.EXPIRED) {
      verdict = VERIFICATION_VERDICTS.EXPIRED_WARNING;
      headline = 'Warning has expired — do not share as active';
      explanation = `This notice matches "${bestMatch.title}", whose stated validity ended at ${bestMatch.expiryTimeFormatted?.ist || bestMatch.expiryTime} (${bestMatch.expiryTimeFormatted?.utc || ''}).`;
      authenticated = false;
      uncertaintyLevel = 'medium';
      nextSteps = [
        'Avoid recirculating expired warnings because they can cause confusion.',
        `Verify whether any new advisory replaced it on ${bestMatch.safeSourceUrl}.`,
      ];
    } else if (
      bestMatch.lifecycleState === ALERT_LIFECYCLE_STATES.UNVERIFIED ||
      bestMatch.isStale ||
      bestMatch.sourceUnavailable
    ) {
      verdict = VERIFICATION_VERDICTS.STALE_OR_UNAVAILABLE_SOURCE;
      headline = 'Unverified — stale data, ambiguous timing, or unavailable source';
      explanation = `A related record exists ("${bestMatch.title}"), but its current live status cannot be confirmed because of: ${bestMatch.flags.join(', ').replace(/_/g, ' ')}.`;
      authenticated = false;
      uncertaintyLevel = 'high';
      nextSteps = [
        `Check ${bestMatch.safeSourceUrl} directly once reachable.`,
        'Treat the notice as unconfirmed rather than assuming it is active or expired.',
      ];
    } else if (matchingConflicts.length > 0) {
      const conflict = matchingConflicts[0];
      verdict = VERIFICATION_VERDICTS.CONFLICTING_AUTHORITY;
      headline = 'Conflicting official authority statements detected';
      explanation = conflict.resolutionNote;
      authenticated = false;
      uncertaintyLevel = 'high';
      nextSteps = [
        'Review every conflicting official notice side-by-side below.',
        'Follow official portals for both authorities and check local district announcements directly.',
      ];
    } else {
      verdict = VERIFICATION_VERDICTS.MATCHES_OFFICIAL;
      headline =
        bestMatch.dataKind === 'illustrative_demo'
          ? 'Matches illustrative demo alert record (not a live feed)'
          : 'Matches active official alert record';
      explanation = `Matched "${bestMatch.title}" issued by ${bestMatch.issuingAuthority} for ${bestMatch.jurisdiction} (last verified ${bestMatch.lastVerifiedDate}).`;
      authenticated = bestMatch.dataKind === 'official_reference';
      uncertaintyLevel = bestMatch.dataKind === 'illustrative_demo' ? 'medium' : 'low';
      nextSteps = [
        `Always confirm live conditions and updates directly on ${bestMatch.safeSourceUrl}.`,
        'Check expiry time and jurisdiction before forwarding to others.',
      ];
    }
  }

  return {
    ok: true,
    checkedAt: datasetEval?.referenceTime || new Date().toISOString(),
    verdict,
    headline,
    explanation,
    authenticated,
    uncertaintyLevel,
    screenshotOnly,
    redactionApplied: redactionCheck.changed,
    redactionCount: redactionCheck.redactionCount,
    redactedQuery: redactionCheck.redacted,
    urlAnalysis: primaryUrlAnalysis,
    allUrlAnalyses: urlAnalyses,
    matchedAlert: bestMatch,
    matchConfidence: bestMatchObj ? bestMatchObj.score : 0,
    latestRevision: latestRevision && latestRevision.id !== bestMatch?.id ? latestRevision : null,
    conflicts: matchingConflicts,
    similarSuspiciousReports,
    nextSteps,
  };
}

/**
 * Validates, redacts, checks URL risks, links duplicates, and stores a new
 * suspicious-message report in the returned array (pure/immutable).
 */
export function createSuspiciousReport(rawDraft, existingReports = [], officialSources = []) {
  const validation = validateSuspiciousReportDraft(rawDraft);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const { normalized } = validation;
  const summaryCheck = detectSensitiveRedactions(normalized.summary, { max: 1000, multiline: true });
  const authorityCheck = detectSensitiveRedactions(normalized.claimedAuthority, { max: 160, multiline: false });
  const jurCheck = detectSensitiveRedactions(normalized.jurisdiction, { max: 120, multiline: false });

  const urlInfo = analyzeNoticeUrl(normalized.suspiciousUrl, officialSources, authorityCheck.redacted);
  const embeddedUrls = extractUrlsFromText(normalized.summary);
  const effectiveUrlInfo =
    urlInfo.status !== 'none'
      ? urlInfo
      : embeddedUrls.length > 0
        ? analyzeNoticeUrl(embeddedUrls[0], officialSources, authorityCheck.redacted)
        : urlInfo;

  const redactedCount =
    summaryCheck.redactionCount + authorityCheck.redactionCount + jurCheck.redactionCount;
  const normalizedKey = normalizeForComparison(summaryCheck.redacted);
  const fingerprint = computeFingerprint(
    `${normalizedKey}|${normalizeForComparison(jurCheck.redacted)}|${effectiveUrlInfo.host || ''}`
  );

  // Detect duplicate against existing reports (exact normalized key or near-duplicate similarity).
  let matchedRoot = null;
  let matchKind = null;
  for (const existing of existingReports) {
    const existingNorm = existing.normalizedKey || normalizeForComparison(existing.summary);
    if (existingNorm === normalizedKey && normalizedKey.length > 0) {
      matchedRoot = existing.duplicateOfId || existing.id;
      matchKind = 'exact_duplicate';
      break;
    }
    const sim = computeTextSimilarity(summaryCheck.redacted, existing.summary || '');
    if (sim >= NEAR_DUPLICATE_THRESHOLD) {
      matchedRoot = existing.duplicateOfId || existing.id;
      matchKind = 'near_duplicate';
      break;
    }
  }

  const id = `rpt-${fingerprint}-${existingReports.length + 1}`;
  const newReport = {
    id,
    summary: summaryCheck.redacted,
    claimedAuthority: authorityCheck.redacted || 'Not specified',
    jurisdiction: jurCheck.redacted,
    channel: normalized.channel,
    observedDate: normalized.observedDate,
    reasons: normalized.reasons,
    defangedUrl: effectiveUrlInfo.defangedUrl || '',
    urlRiskStatus: effectiveUrlInfo.status,
    redactedCount,
    duplicateOfId: matchedRoot,
    duplicateCount: 1,
    normalizedKey,
    fingerprint,
    dataKind: 'local_user_report',
    storageScope: 'NOT_PUBLISHED_LOCAL_ONLY',
  };

  const nextReports = existingReports.map((existing) =>
    matchedRoot && existing.id === matchedRoot
      ? { ...existing, duplicateCount: (existing.duplicateCount || 1) + 1 }
      : existing
  );

  return {
    ok: true,
    report: newReport,
    reports: [newReport, ...nextReports],
    duplicateDetected: Boolean(matchedRoot),
    duplicateOfId: matchedRoot,
    duplicateMatchKind: matchKind,
    redactionApplied: summaryCheck.changed || authorityCheck.changed || jurCheck.changed,
    redactionCount: redactedCount,
  };
}

/**
 * Generates a concise, low-bandwidth plain-text verification brief safe for
 * printing or offline sharing (risky links defanged, personal data redacted).
 */
export function buildVerificationBriefText(result, referenceTime = '') {
  if (!result || !result.ok) return '';
  const lines = [
    'Civic Help Setu — Emergency Alert Verification Brief',
    'NOT AN OFFICIAL GOVERNMENT ALERT FEED',
    `Checked at: ${referenceTime || result.checkedAt}`,
    `Verdict: ${result.headline} [${result.verdict}]`,
    `Uncertainty: ${result.uncertaintyLevel}`,
    `Summary: ${result.explanation}`,
  ];

  if (result.screenshotOnly) {
    lines.push('Screenshot safeguard: Forwarded screenshots are never authenticated on their own.');
  }

  if (result.urlAnalysis && result.urlAnalysis.status !== 'none') {
    lines.push(
      `Inspected link (defanged, do not click blindly): ${result.urlAnalysis.defangedUrl} (${result.urlAnalysis.status})`
    );
  }

  if (result.matchedAlert) {
    const a = result.matchedAlert;
    lines.push(`Matched record: ${a.title} [${a.dataKind}]`);
    lines.push(`Authority: ${a.issuingAuthority} (${a.authorityTier})`);
    lines.push(`Jurisdiction: ${a.jurisdiction}`);
    lines.push(`Official URL: ${a.safeSourceUrl}`);
    lines.push(`Last verified: ${a.lastVerifiedDate}`);
    if (a.issueTimeFormatted?.valid) lines.push(`Issued: ${a.issueTimeFormatted.ist} (${a.issueTimeFormatted.utc})`);
    if (a.expiryTimeFormatted?.valid) lines.push(`Expiry: ${a.expiryTimeFormatted.ist} (${a.expiryTimeFormatted.utc})`);
  }

  if (result.latestRevision) {
    lines.push(
      `Latest revision: ${result.latestRevision.title} [${result.latestRevision.id}] (v${result.latestRevision.revisionNumber}) — ${result.latestRevision.safeSourceUrl}`
    );
  }

  if (result.conflicts?.length > 0) {
    lines.push(`Conflicts detected: ${result.conflicts.length} (verify all listed official authorities directly).`);
  }

  if (result.redactedQuery) {
    lines.push(`Checked excerpt (redacted): ${redactUserText(result.redactedQuery, { max: 300, multiline: false })}`);
  }

  lines.push('Next steps:');
  for (const step of result.nextSteps || []) {
    lines.push(`- ${step}`);
  }

  return lines.join('\n');
}
