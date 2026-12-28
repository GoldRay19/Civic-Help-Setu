/**
 * Advisory grievance SLA-risk simulator.
 *
 * The authoritative due date comes only from a verified, published SLA policy.
 * Prediction scores never change that deadline, create penalties, deny benefits,
 * or automatically escalate a case. Inputs are minimised operational aggregates.
 */

export const SLA_MODEL_VERSION = 'grievance-sla-risk-v1.0.0';
export const SLA_POLICY_VERSION = 'sla-policy-schema-2026.12';
export const SLA_REVIEW_STATUSES = Object.freeze(['pending', 'in-review', 'corrected', 'appealed', 'closed']);
export const SLA_NOTIFICATION_STATES = Object.freeze(['queued', 'retrying', 'sent', 'failed', 'cancelled']);
export const SLA_MAX_BATCH = 3000;
export const SLA_RETENTION_DAYS = 30;

export const SLA_SERVICE_TYPES = Object.freeze([
  { value: 'certificate', label: 'Certificate / record request' },
  { value: 'welfare-scheme', label: 'Welfare scheme service' },
  { value: 'utility', label: 'Utility / civic maintenance' },
  { value: 'licence-permit', label: 'Licence / permit service' },
  { value: 'grievance', label: 'General grievance' },
  { value: 'other', label: 'Other public service' },
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = (value) => Number.isFinite(Number(value));

export function parseSlaDate(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function validateSlaPolicy(input = {}) {
  const errors = [];
  const policyId = String(input.policyId || '').trim();
  const authority = String(input.authority || '').trim();
  const jurisdiction = String(input.jurisdiction || '').trim();
  const serviceType = String(input.serviceType || '').trim();
  const url = String(input.url || '').trim();
  const publishedAt = parseSlaDate(input.publishedAt);
  const effectiveFrom = parseSlaDate(input.effectiveFrom);
  const effectiveTo = input.effectiveTo ? parseSlaDate(input.effectiveTo) : null;
  const slaBusinessDays = Number(input.slaBusinessDays);
  const checkedAt = parseSlaDate(input.checkedAt);
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(policyId)) errors.push('Policy ID must be a non-identifying 2–64 character code.');
  if (!authority || authority.length > 160) errors.push('Publishing authority is required.');
  if (!jurisdiction || jurisdiction.length > 120) errors.push('Jurisdiction is required.');
  if (!SLA_SERVICE_TYPES.some((item) => item.value === serviceType)) errors.push('Choose a supported public-service category.');
  if (!/^https:\/\//i.test(url)) errors.push('Policy source must be an official HTTPS URL.');
  if (publishedAt == null || effectiveFrom == null || checkedAt == null) errors.push('Publication, effective and checked dates are required.');
  if (!Number.isInteger(slaBusinessDays) || slaBusinessDays < 0 || slaBusinessDays > 3650) errors.push('Published SLA duration must be a whole number of business days from 0 to 3,650.');
  if (effectiveTo != null && effectiveFrom != null && effectiveTo < effectiveFrom) errors.push('Policy end date cannot precede its effective start.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      policyId,
      authority,
      jurisdiction,
      serviceType,
      url,
      publishedAt,
      effectiveFrom,
      effectiveTo,
      checkedAt,
      slaBusinessDays,
      version: String(input.version || 'unversioned'),
      calendar: input.calendar === 'calendar-days' ? 'calendar-days' : 'business-days',
      verified: input.verified === true,
      notes: String(input.notes || '').slice(0, 300),
    },
  };
}

export function isPolicyEffective(policy, at = Date.now()) {
  if (!policy || !Number.isFinite(policy.effectiveFrom)) return false;
  return policy.effectiveFrom <= at && (!policy.effectiveTo || policy.effectiveTo >= at);
}

export function addBusinessDays(startTimestamp, businessDays, holidays = []) {
  const start = parseSlaDate(startTimestamp);
  if (start == null || !Number.isInteger(businessDays) || businessDays < 0) return null;
  const holidaySet = new Set(holidays.map((value) => new Date(value).toISOString().slice(0, 10)));
  const date = new Date(start);
  let remaining = businessDays;
  let safety = 0;
  while (remaining > 0 && safety < 5000) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    const key = date.toISOString().slice(0, 10);
    if (day !== 0 && day !== 6 && !holidaySet.has(key)) remaining -= 1;
    safety += 1;
  }
  return remaining === 0 ? date.getTime() : null;
}

export function calculateOfficialDeadline({ receivedAt, policy, holidays = [], now = Date.now() }) {
  const received = parseSlaDate(receivedAt);
  if (received == null || !policy || !Number.isInteger(policy.slaBusinessDays)) {
    return { status: 'unknown', dueAt: null, reason: 'A valid receipt timestamp and verified published SLA policy are required.' };
  }
  if (policy.verified !== true) return { status: 'unknown', dueAt: null, reason: 'The policy source has not been independently confirmed as an official, current SLA notice.' };
  if (!Number.isFinite(policy.checkedAt) || now - policy.checkedAt > 90 * 86400000) return { status: 'unknown', dueAt: null, reason: 'The official policy source has not been checked within the last 90 days.' };
  if (!isPolicyEffective(policy, received)) {
    return { status: 'unknown', dueAt: null, reason: 'The selected policy is not verified as effective on the receipt date.' };
  }
  const dueAt = policy.calendar === 'calendar-days'
    ? received + policy.slaBusinessDays * 86400000
    : addBusinessDays(received, policy.slaBusinessDays, holidays);
  if (dueAt == null) return { status: 'unknown', dueAt: null, reason: 'The official deadline could not be calculated from the supplied policy.' };
  return {
    status: 'verified-policy-deadline',
    dueAt,
    policyId: policy.policyId,
    policyVersion: policy.version,
    explanation: 'Deadline is calculated from the selected published SLA policy. The predictive risk model cannot modify it.',
  };
}

export function classifyOfficialSla(deadline, now = Date.now(), dueSoonHours = 24) {
  const dueAt = parseSlaDate(deadline?.dueAt);
  if (deadline?.status !== 'verified-policy-deadline' || dueAt == null) return { status: 'unknown', label: 'Official deadline not verified', dueAt: null };
  if (now > dueAt) return { status: 'overdue', label: 'Official deadline passed', dueAt, overdueHours: (now - dueAt) / 3600000 };
  const remainingHours = (dueAt - now) / 3600000;
  if (remainingHours <= dueSoonHours) return { status: 'due-soon', label: 'Official deadline approaching', dueAt, remainingHours };
  return { status: 'on-track', label: 'Within published SLA window', dueAt, remainingHours };
}

export function validateAggregateGrievance(input = {}) {
  const errors = [];
  const recordId = String(input.recordId || '').trim();
  const serviceType = String(input.serviceType || '');
  const receivedAt = parseSlaDate(input.receivedAt);
  const now = parseSlaDate(input.observedAt);
  const remainingHours = input.remainingOfficialHours == null || input.remainingOfficialHours === '' ? null : Number(input.remainingOfficialHours);
  const queueAgeHours = Number(input.queueAgeHours);
  const pendingItems = Number(input.pendingItems);
  const staffedUnits = Number(input.staffedUnits);
  const dailyCapacity = Number(input.dailyCapacity);
  const historicalBreachRate = Number(input.historicalBreachRate);
  const workloadTrend = Number(input.workloadTrend ?? 0);
  const sourceId = String(input.sourceId || '').trim();
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(recordId)) errors.push('A non-identifying aggregate record code is required.');
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(String(input.assetId || ''))) errors.push('A non-identifying civic asset ID is required.');
  if (!SLA_SERVICE_TYPES.some((item) => item.value === serviceType)) errors.push('Choose a supported service type.');
  if (receivedAt == null || now == null || now < receivedAt) errors.push('Provide valid receipt and observation timestamps.');
  if (remainingHours != null && (!finite(remainingHours) || remainingHours < 0 || remainingHours > 24 * 3650)) errors.push('Remaining official SLA hours must be non-negative when supplied.');
  if (!finite(queueAgeHours) || queueAgeHours < 0 || queueAgeHours > 24 * 3650) errors.push('Queue age must be non-negative.');
  if (!Number.isInteger(pendingItems) || pendingItems < 0 || pendingItems > 1000000) errors.push('Pending workload must be a whole number from 0 to 1,000,000.');
  if (!Number.isInteger(staffedUnits) || staffedUnits < 0 || staffedUnits > 10000) errors.push('Staffed units must be a whole number from 0 to 10,000.');
  if (!finite(dailyCapacity) || dailyCapacity < 0 || dailyCapacity > 1000000) errors.push('Daily service capacity must be non-negative.');
  if (!finite(historicalBreachRate) || historicalBreachRate < 0 || historicalBreachRate > 1) errors.push('Historical breach rate must be a decimal between 0 and 1.');
  if (!finite(workloadTrend) || workloadTrend < -1 || workloadTrend > 1) errors.push('Workload trend must be between -1 and 1.');
  if (!sourceId || sourceId.length > 64) errors.push('Aggregate source ID is required.');
  if (input.applicantName != null || input.phone != null || input.tokenNumber != null || input.grievanceText != null || input.applicationId != null || input.identityNumber != null) {
    errors.push('Do not submit complainant names, contact details, token IDs, application IDs or grievance text. Only aggregate operational features are accepted.');
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      recordId,
      assetId: String(input.assetId),
      serviceType,
      receivedAt,
      observedAt: now,
      remainingOfficialHours: remainingHours,
      queueAgeHours: Number(queueAgeHours),
      pendingItems,
      staffedUnits,
      dailyCapacity: Number(dailyCapacity),
      historicalBreachRate: Number(historicalBreachRate),
      workloadTrend: Number(workloadTrend),
      sourceId,
      sourceTimestamp: parseSlaDate(input.sourceTimestamp) || now,
      sourceQuality: ['verified', 'partial', 'estimated'].includes(input.sourceQuality) ? input.sourceQuality : 'partial',
      policyId: String(input.policyId || ''),
    },
  };
}

export function assessSlaSourceFreshness(timestamp, now = Date.now(), maxAgeMinutes = 180) {
  const parsed = parseSlaDate(timestamp);
  if (parsed == null) return { status: 'unavailable', ageMinutes: null, explanation: 'No source timestamp is available.' };
  if (parsed > now + 5 * 60000) return { status: 'invalid', ageMinutes: 0, explanation: 'Source timestamp is in the future.' };
  const ageMinutes = Math.max(0, (now - parsed) / 60000);
  if (ageMinutes > maxAgeMinutes) return { status: 'stale', ageMinutes, explanation: 'Aggregate data is stale; suppress the risk estimate.' };
  if (ageMinutes > maxAgeMinutes / 2) return { status: 'ageing', ageMinutes, explanation: 'Data is ageing; verify with the responsible office.' };
  return { status: 'current', ageMinutes, explanation: 'Aggregate source is recent.' };
}

const sigmoid = (value) => 1 / (1 + Math.exp(-value));

export function calculateSlaRiskFeatures(record) {
  const capacityPressure = record.dailyCapacity > 0
    ? clamp(record.pendingItems / record.dailyCapacity, 0, 5)
    : record.pendingItems > 0 ? 5 : 0;
  const staffingPressure = record.staffedUnits > 0
    ? clamp(record.pendingItems / (record.staffedUnits * 20), 0, 5)
    : record.pendingItems > 0 ? 5 : 0;
  const timePressure = clamp(1 - record.remainingOfficialHours / (24 * 30), 0, 1);
  const agePressure = clamp(record.queueAgeHours / (24 * 30), 0, 1);
  const trendPressure = clamp((record.workloadTrend + 1) / 2, 0, 1);
  return {
    capacityPressure,
    staffingPressure,
    timePressure,
    agePressure,
    trendPressure,
    historicalBreachRate: clamp(record.historicalBreachRate, 0, 1),
  };
}

export function predictSlaBreachRisk(record, options = {}) {
  const features = calculateSlaRiskFeatures(record);
  const weights = options.weights || {
    intercept: -2.2,
    capacityPressure: 0.48,
    staffingPressure: 0.28,
    timePressure: 1.05,
    agePressure: 0.72,
    trendPressure: 0.38,
    historicalBreachRate: 1.8,
  };
  const logit = weights.intercept
    + features.capacityPressure * weights.capacityPressure
    + features.staffingPressure * weights.staffingPressure
    + features.timePressure * weights.timePressure
    + features.agePressure * weights.agePressure
    + features.trendPressure * weights.trendPressure
    + features.historicalBreachRate * weights.historicalBreachRate;
  const probability = clamp(sigmoid(logit), 0, 1);
  const risk = probability >= 0.7 ? 'high' : probability >= 0.4 ? 'moderate' : 'low';
  return {
    probability,
    probabilityPercent: Number((probability * 100).toFixed(1)),
    risk,
    features,
    weights,
    modelVersion: SLA_MODEL_VERSION,
    explanation: [
      'Backlog relative to published daily capacity',
      'Staffed service units relative to pending workload',
      'Time remaining before the official SLA deadline',
      'Age of the aggregate queue cohort',
      'Recent workload trend',
      'Historical breach rate for this service category',
    ],
    advisoryOnly: true,
  };
}

export function estimateRiskUncertainty(record, prediction) {
  const sampleCount = Number(record.sampleCount || 0);
  const sourceQuality = record.sourceQuality || 'partial';
  const width = sampleCount >= 100 && sourceQuality === 'verified'
    ? 0.08
    : sampleCount >= 30 ? 0.16 : 0.25;
  return {
    lowerPercent: Number((Math.max(0, prediction.probability - width) * 100).toFixed(1)),
    upperPercent: Number((Math.min(1, prediction.probability + width) * 100).toFixed(1)),
    method: 'sample-count-and-source-quality heuristic band',
    sampleCount,
    caveat: 'This is a heuristic uncertainty band, not a statistical confidence interval.',
  };
}

export function evaluateSlaRecord({ record, policy, now = Date.now(), maxAgeMinutes = 180, sampleCount = 0 }) {
  const freshness = assessSlaSourceFreshness(record.sourceTimestamp, now, maxAgeMinutes);
  const officialDeadline = calculateOfficialDeadline({ receivedAt: record.receivedAt, policy, now });
  const officialStatus = classifyOfficialSla(officialDeadline, now);
  if (freshness.status === 'stale' || freshness.status === 'unavailable' || freshness.status === 'invalid') {
    return { status: 'suppressed', reason: freshness.explanation, freshness, officialDeadline, officialStatus, modelVersion: SLA_MODEL_VERSION };
  }
  if (officialDeadline.status !== 'verified-policy-deadline') {
    return { status: 'policy-unverified', reason: officialDeadline.reason, freshness, officialDeadline, officialStatus, modelVersion: SLA_MODEL_VERSION };
  }
  const policyDerivedRemainingHours = Math.max(0, (officialDeadline.dueAt - now) / 3600000);
  const prediction = predictSlaBreachRisk({ ...record, remainingOfficialHours: policyDerivedRemainingHours, sampleCount });
  const uncertainty = estimateRiskUncertainty({ ...record, sampleCount }, prediction);
  return {
    status: 'available',
    assetId: record.assetId,
    serviceType: record.serviceType,
    officialDeadline,
    officialStatus,
    prediction,
    uncertainty,
    freshness,
    source: { sourceId: record.sourceId, sourceTimestamp: record.sourceTimestamp, quality: record.sourceQuality },
    policyVersion: policy.version,
    modelVersion: SLA_MODEL_VERSION,
    advisoryOnly: true,
    separationNotice: 'Official due date is determined by published SLA policy. Predicted risk cannot change deadline or create automatic escalation / penalty.',
  };
}

export function compareSlaRiskBaseline(records = [], predictions = []) {
  const pairs = records.map((record, index) => ({ actual: Number(record.actualBreach), probability: Number(predictions[index]?.probability) }))
    .filter((pair) => (pair.actual === 0 || pair.actual === 1) && finite(pair.probability) && pair.probability >= 0 && pair.probability <= 1);
  if (!pairs.length) return { sampleCount: 0, brierScore: null, baselineBrierScore: null, improvement: null };
  const baseRate = pairs.reduce((sum, pair) => sum + pair.actual, 0) / pairs.length;
  const brierScore = pairs.reduce((sum, pair) => sum + (pair.probability - pair.actual) ** 2, 0) / pairs.length;
  const baselineBrierScore = pairs.reduce((sum, pair) => sum + (baseRate - pair.actual) ** 2, 0) / pairs.length;
  return {
    sampleCount: pairs.length,
    brierScore: Number(brierScore.toFixed(4)),
    baselineBrierScore: Number(baselineBrierScore.toFixed(4)),
    improvement: baselineBrierScore === 0 ? null : Number(((baselineBrierScore - brierScore) / baselineBrierScore * 100).toFixed(1)),
    baseRate: Number(baseRate.toFixed(4)),
    caveat: 'Evaluation requires independently labelled historical outcomes and must be repeated by service type and jurisdiction.',
  };
}

export function validateReviewDecision(input = {}) {
  const errors = [];
  const status = String(input.status || '');
  const actorRole = String(input.actorRole || '');
  const reason = String(input.reason || '').trim();
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(String(input.recordId || ''))) errors.push('A valid non-identifying review record ID is required.');
  if (!['in-review', 'corrected', 'appealed', 'closed'].includes(status)) errors.push('Choose a valid review status.');
  if (!['admin', 'sla-supervisor', 'review-officer'].includes(actorRole)) errors.push('Only an authorised review officer may change review status.');
  if (reason.length < 12 || reason.length > 500) errors.push('Provide a review reason between 12 and 500 characters.');
  if (input.personalDetails != null || input.contact != null || input.caseText != null) errors.push('Do not include personal details or grievance text in the audit decision.');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { recordId: input.recordId, status, actorRole, reason, at: parseSlaDate(input.at) || Date.now() } };
}

export function createSlaAuditEvent({ actorRole, action, targetId, reason, previousState = null, nextState = null, at = Date.now() }) {
  return {
    id: 'sla-audit-' + at + '-' + Math.random().toString(36).slice(2, 8),
    actorRole: String(actorRole || 'unknown'),
    action: String(action || 'unknown'),
    targetId: String(targetId || ''),
    reason: String(reason || '').slice(0, 500),
    previousState,
    nextState,
    at,
    modelVersion: SLA_MODEL_VERSION,
    policyVersion: SLA_POLICY_VERSION,
  };
}

export function createIdempotencyKey(scope, recordId, action) {
  return [String(scope || 'sla'), String(recordId || ''), String(action || ''), SLA_POLICY_VERSION].join(':');
}

export function enqueueSlaNotification(input = {}, existing = []) {
  const idempotencyKey = String(input.idempotencyKey || createIdempotencyKey(input.scope, input.recordId, input.action));
  const duplicate = existing.find((item) => item.idempotencyKey === idempotencyKey);
  if (duplicate) return { ok: true, duplicate: true, value: duplicate };
  if (!input.recordId || !input.action || !input.message) return { ok: false, error: 'Record, action and notification summary are required.' };
  if (String(input.message).length > 240) return { ok: false, error: 'Notification summary must be 240 characters or fewer.' };
  if (input.recipientName || input.recipientPhone || input.email || input.personalDetails) return { ok: false, error: 'Notification outbox accepts only a non-identifying destination key; do not include personal contact details.' };
  const item = {
    id: 'notification-' + idempotencyKey,
    idempotencyKey,
    recordId: String(input.recordId),
    action: String(input.action),
    message: String(input.message),
    state: 'queued',
    attempts: 0,
    nextAttemptAt: Date.now(),
    createdAt: Date.now(),
  };
  return { ok: true, duplicate: false, value: item };
}

export function scheduleNotificationRetry(notification, now = Date.now(), maxAttempts = 5) {
  if (!notification || !SLA_NOTIFICATION_STATES.includes(notification.state)) return { ok: false, error: 'Unknown notification state.' };
  if (notification.attempts >= maxAttempts) return { ok: true, value: { ...notification, state: 'failed', nextAttemptAt: null, fallback: 'Use the documented manual contact / notice process.' } };
  const delay = Math.min(6 * 60 * 60 * 1000, 2 ** notification.attempts * 60 * 1000);
  return {
    ok: true,
    value: { ...notification, state: 'retrying', attempts: notification.attempts + 1, nextAttemptAt: now + delay },
  };
}

export function validateCorrectionAppeal(input = {}) {
  const errors = [];
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(String(input.recordId || ''))) errors.push('A non-identifying review record ID is required.');
  if (!['correction', 'appeal'].includes(input.type)) errors.push('Choose correction or appeal.');
  if (String(input.reason || '').trim().length < 12) errors.push('Provide a reason of at least 12 characters.');
  if (input.applicantName || input.phone || input.applicationId || input.caseText) errors.push('Do not add personal or grievance details to the public audit trail.');
  return errors.length ? { ok: false, errors } : { ok: true, value: { recordId: input.recordId, type: input.type, reason: String(input.reason).trim().slice(0, 500), status: 'pending', createdAt: Date.now() } };
}

export function validateRetentionRequest(input = {}) {
  if (!/^[a-zA-Z0-9_-]{2,80}$/.test(String(input.recordId || ''))) return { ok: false, error: 'A non-identifying record ID is required.' };
  if (input.actorRole !== 'admin' && input.actorRole !== 'data-protection-officer') return { ok: false, error: 'Only an authorised data-retention officer may process deletion.' };
  return { ok: true, value: { recordId: input.recordId, action: 'delete-session-record', approvedBy: input.actorRole, at: Date.now() } };
}

export function calculateRetentionExpiry(createdAt, retentionDays = SLA_RETENTION_DAYS) {
  const timestamp = parseSlaDate(createdAt);
  if (timestamp == null || !Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) return null;
  return timestamp + retentionDays * 86400000;
}

export function createFallbackRunbook({ policyUrl, responsibleOffice, manualChannel }) {
  return {
    policyUrl: String(policyUrl || ''),
    responsibleOffice: String(responsibleOffice || 'Responsible public authority'),
    manualChannel: String(manualChannel || 'Use the published office contact and acknowledgement process.'),
    steps: [
      'Stop displaying predicted risk as current when the source feed is unavailable or stale.',
      'Keep the published statutory / service deadline visible from the verified policy record.',
      'Do not auto-escalate, deny or penalise a grievance based on the prediction.',
      'Use the responsible office manual review and acknowledgement route.',
      'Record the outage window and reconcile aggregate data after service recovery.',
    ],
  };
}

export async function verifySignedModelManifest({ manifest, signature, publicKey, cryptoProvider = globalThis.crypto } = {}) {
  if (!manifest || !signature || !publicKey) return { verified: false, status: 'missing-material', explanation: 'A manifest, signature and trusted public key are required.' };
  if (!manifest.modelVersion || !manifest.keyVersion) return { verified: false, status: 'incomplete-manifest', explanation: 'The signed manifest must declare modelVersion and keyVersion.' };
  if (!cryptoProvider?.subtle) return { verified: false, status: 'unsupported', explanation: 'Web Crypto verification is unavailable in this environment.' };
  try {
    const decode = (value) => Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
    const key = await cryptoProvider.subtle.importKey('raw', decode(publicKey), { name: 'Ed25519' }, false, ['verify']);
    const valid = await cryptoProvider.subtle.verify({ name: 'Ed25519' }, key, decode(signature), new TextEncoder().encode(JSON.stringify(manifest)));
    return { verified: valid, status: valid ? 'verified' : 'signature-invalid', keyVersion: manifest.keyVersion || 'unknown', modelVersion: manifest.modelVersion || 'unknown' };
  } catch (error) {
    return { verified: false, status: 'verification-error', explanation: error?.message || 'Model signature could not be verified.' };
  }
}

export function validateDashboardFilters(input = {}) {
  const serviceTypes = input.serviceTypes == null ? [] : input.serviceTypes;
  if (!Array.isArray(serviceTypes) || serviceTypes.some((value) => !SLA_SERVICE_TYPES.some((item) => item.value === value))) {
    return { ok: false, errors: ['Choose valid public-service categories.'] };
  }
  return {
    ok: true,
    value: {
      ward: String(input.ward || '').trim().slice(0, 80),
      district: String(input.district || '').trim().slice(0, 80),
      serviceTypes: [...new Set(serviceTypes)],
      risk: ['low', 'moderate', 'high', 'all'].includes(input.risk) ? input.risk : 'all',
      status: SLA_REVIEW_STATUSES.includes(input.status) ? input.status : 'all',
    },
  };
}

export function buildSlaRiskExport(records = []) {
  return records.map((item) => ({
    recordId: item.recordId,
    serviceType: item.serviceType,
    ward: item.ward || '',
    district: item.district || '',
    officialStatus: item.officialStatus?.status || 'unknown',
    officialDueAt: item.officialStatus?.dueAt || null,
    predictedRisk: item.prediction?.risk || 'unavailable',
    predictedProbability: item.prediction?.probabilityPercent ?? null,
    uncertaintyLower: item.uncertainty?.lowerPercent ?? null,
    uncertaintyUpper: item.uncertainty?.upperPercent ?? null,
    modelVersion: item.modelVersion || SLA_MODEL_VERSION,
    policyVersion: item.policyVersion || SLA_POLICY_VERSION,
    advisoryOnly: true,
  }));
}

export function evaluateSlaModelMetrics(actualOutcomes = [], predictedProbabilities = []) {
  const pairs = actualOutcomes.map((actual, index) => ({ actual: Number(actual), predicted: Number(predictedProbabilities[index]) }))
    .filter((item) => (item.actual === 0 || item.actual === 1) && finite(item.predicted) && item.predicted >= 0 && item.predicted <= 1);
  if (!pairs.length) return { sampleCount: 0, brierScore: null, accuracyAt50: null };
  const brierScore = pairs.reduce((sum, item) => sum + (item.predicted - item.actual) ** 2, 0) / pairs.length;
  const accuracyAt50 = pairs.filter((item) => (item.predicted >= 0.5 ? 1 : 0) === item.actual).length / pairs.length;
  return { sampleCount: pairs.length, brierScore: Number(brierScore.toFixed(4)), accuracyAt50: Number((accuracyAt50 * 100).toFixed(1)) };
}

export function safeSlaCsv(rows = []) {
  const headers = ['recordId', 'serviceType', 'ward', 'district', 'officialStatus', 'officialDueAt', 'predictedRisk', 'predictedProbability', 'uncertaintyLower', 'uncertaintyUpper', 'modelVersion', 'policyVersion', 'advisoryOnly'];
  const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  return [headers.join(','), ...rows.map((row) => headers.map((key) => quote(row[key])).join(','))].join('\n');
}
