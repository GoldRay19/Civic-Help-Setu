import { describe, expect, it } from 'vitest';
import {
  SLA_MODEL_VERSION,
  SLA_NOTIFICATION_STATES,
  SLA_POLICY_VERSION,
  SLA_RETENTION_DAYS,
  SLA_SERVICE_TYPES,
  addBusinessDays,
  buildSlaRiskExport,
  calculateOfficialDeadline,
  calculateRetentionExpiry,
  classifyOfficialSla,
  compareSlaRiskBaseline,
  createFallbackRunbook,
  createIdempotencyKey,
  createSlaAuditEvent,
  enqueueSlaNotification,
  evaluateSlaModelMetrics,
  evaluateSlaRecord,
  estimateRiskUncertainty,
  predictSlaBreachRisk,
  safeSlaCsv,
  scheduleNotificationRetry,
  validateAggregateGrievance,
  validateCorrectionAppeal,
  validateDashboardFilters,
  validateRetentionRequest,
  validateReviewDecision,
  validateSlaPolicy,
  verifySignedModelManifest,
} from './slaRiskService';

const now = Date.parse('2026-12-28T10:00:00.000Z');
const makePolicy = (overrides = {}) => ({
  policyId: 'policy-sla-01',
  authority: 'Municipal Corporation',
  jurisdiction: 'Ward 12, Sample district',
  serviceType: 'grievance',
  url: 'https://municipal.example.gov.in/sla/grievance',
  publishedAt: now - 30 * 86400000,
  effectiveFrom: now - 20 * 86400000,
  effectiveTo: null,
  checkedAt: now,
  slaBusinessDays: 30,
  version: '2026.1',
  calendar: 'calendar-days',
  verified: true,
  ...overrides,
});
const makeRecord = (overrides = {}) => ({
  recordId: 'aggregate-case-01',
  assetId: 'ward-office-01',
  serviceType: 'grievance',
  receivedAt: now - 10 * 86400000,
  observedAt: now,
  remainingOfficialHours: 480,
  queueAgeHours: 240,
  pendingItems: 140,
  staffedUnits: 5,
  dailyCapacity: 35,
  historicalBreachRate: 0.18,
  workloadTrend: 0.2,
  sourceId: 'operator-aggregate-feed',
  sourceTimestamp: now,
  sourceQuality: 'verified',
  policyId: 'policy-sla-01',
  ...overrides,
});

describe('published policy and deterministic official deadline', () => {
  it('validates an official policy record and stores provenance', () => {
    const result = validateSlaPolicy(makePolicy());
    expect(result.ok).toBe(true);
    expect(result.value.policyId).toBe('policy-sla-01');
    expect(result.value.verified).toBe(true);
    expect(result.value.version).toBe('2026.1');
  });

  it('rejects insecure URLs, unsupported categories and invalid durations', () => {
    expect(validateSlaPolicy(makePolicy({ url: 'http://example.gov.in' })).ok).toBe(false);
    expect(validateSlaPolicy(makePolicy({ serviceType: 'unknown' })).ok).toBe(false);
    expect(validateSlaPolicy(makePolicy({ slaBusinessDays: -1 })).ok).toBe(false);
  });

  it('does not calculate a deadline from an unverified source', () => {
    const result = calculateOfficialDeadline({ receivedAt: now - 86400000, policy: makePolicy({ verified: false }), now });
    expect(result.status).toBe('unknown');
    expect(result.reason).toContain('not been independently confirmed');
  });

  it('does not calculate a deadline from a stale policy check', () => {
    const result = calculateOfficialDeadline({ receivedAt: now - 86400000, policy: makePolicy({ checkedAt: now - 100 * 86400000 }), now });
    expect(result.status).toBe('unknown');
    expect(result.reason).toContain('last 90 days');
  });

  it('calculates calendar-day deadlines only from effective published policy', () => {
    const policy = makePolicy({ slaBusinessDays: 30, calendar: 'calendar-days' });
    const result = calculateOfficialDeadline({ receivedAt: now - 10 * 86400000, policy, now });
    expect(result.status).toBe('verified-policy-deadline');
    expect(result.dueAt).toBe(now + 20 * 86400000);
    expect(result.policyVersion).toBe('2026.1');
  });

  it('calculates business days while skipping weekends and declared holidays', () => {
    const start = Date.parse('2026-12-25T00:00:00.000Z');
    const due = addBusinessDays(start, 2, ['2026-12-28']);
    expect(new Date(due).toISOString().slice(0, 10)).toBe('2026-12-30');
  });

  it('refuses policy records that were not effective on the received date', () => {
    const policy = makePolicy({ effectiveFrom: now - 2 * 86400000 });
    const result = calculateOfficialDeadline({ receivedAt: now - 10 * 86400000, policy, now });
    expect(result.status).toBe('unknown');
  });

  it('classifies official status independently of predictive risk', () => {
    const deadline = { status: 'verified-policy-deadline', dueAt: now + 10 * 3600000 };
    expect(classifyOfficialSla(deadline, now).status).toBe('due-soon');
    expect(classifyOfficialSla({ ...deadline, dueAt: now - 3600000 }, now).status).toBe('overdue');
    expect(classifyOfficialSla({ status: 'unknown' }, now).status).toBe('unknown');
  });
});

describe('aggregate grievance schema and data minimisation', () => {
  it('accepts only operational aggregate features', () => {
    const result = validateAggregateGrievance(makeRecord());
    expect(result.ok).toBe(true);
    expect(result.value.historicalBreachRate).toBe(0.18);
    expect(result.value.assetId).toBe('ward-office-01');
  });

  it('rejects complainant identity, contact, token and case text fields', () => {
    expect(validateAggregateGrievance(makeRecord({ applicantName: 'Example Person' })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ phone: '9999999999' })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ tokenNumber: 'T-100' })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ grievanceText: 'My personal details' })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ applicationId: 'APP-10' })).ok).toBe(false);
  });

  it('requires a unique non-identifying aggregate record code', () => {
    expect(validateAggregateGrievance(makeRecord({ recordId: 'bad id with spaces' })).ok).toBe(false);
  });

  it('rejects negative capacity, invalid rate and invalid workload trend', () => {
    expect(validateAggregateGrievance(makeRecord({ dailyCapacity: -1 })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ historicalBreachRate: 1.5 })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ workloadTrend: 3 })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ staffedUnits: -2 })).ok).toBe(false);
  });

  it('requires increasing valid timestamps and a known service type', () => {
    expect(validateAggregateGrievance(makeRecord({ observedAt: now - 11 * 86400000 })).ok).toBe(false);
    expect(validateAggregateGrievance(makeRecord({ serviceType: 'unlisted' })).ok).toBe(false);
  });

  it('exposes a bounded list of supported civic service categories', () => {
    expect(SLA_SERVICE_TYPES.map((item) => item.value)).toContain('welfare-scheme');
    expect(SLA_SERVICE_TYPES).toHaveLength(6);
  });
});

describe('risk model, explanation and uncertainty', () => {
  it('returns a bounded, explainable risk probability and version', () => {
    const result = predictSlaBreachRisk(makeRecord());
    expect(result.probability).toBeGreaterThanOrEqual(0);
    expect(result.probability).toBeLessThanOrEqual(1);
    expect(result.modelVersion).toBe(SLA_MODEL_VERSION);
    expect(result.explanation.length).toBe(6);
    expect(result.advisoryOnly).toBe(true);
  });

  it('increases risk when backlog pressure and historical breach rate increase', () => {
    const low = predictSlaBreachRisk(makeRecord({ pendingItems: 5, dailyCapacity: 100, historicalBreachRate: 0.02, workloadTrend: -0.8 }));
    const high = predictSlaBreachRisk(makeRecord({ pendingItems: 900, dailyCapacity: 10, historicalBreachRate: 0.9, workloadTrend: 1 }));
    expect(high.probability).toBeGreaterThan(low.probability);
  });

  it('uses a wider uncertainty band for small or lower-quality samples', () => {
    const prediction = predictSlaBreachRisk(makeRecord());
    const small = estimateRiskUncertainty({ ...makeRecord({ sourceQuality: 'estimated' }), sampleCount: 2 }, prediction);
    const large = estimateRiskUncertainty({ ...makeRecord({ sourceQuality: 'verified' }), sampleCount: 150 }, prediction);
    expect(small.upperPercent - small.lowerPercent).toBeGreaterThan(large.upperPercent - large.lowerPercent);
  });

  it('suppresses forecasts when source data is stale', () => {
    const record = makeRecord({ sourceTimestamp: now - 5 * 3600000 });
    const result = evaluateSlaRecord({ record, policy: makePolicy(), now });
    expect(result.status).toBe('suppressed');
    expect(result.reason).toContain('stale');
  });

  it('keeps policy deadline and predictive risk in separate output fields', () => {
    const record = makeRecord();
    const result = evaluateSlaRecord({ record, policy: makePolicy(), now });
    expect(result.status).toBe('available');
    expect(result.officialDeadline.status).toBe('verified-policy-deadline');
    expect(result.prediction.advisoryOnly).toBe(true);
    expect(result.separationNotice).toContain('cannot change deadline');
  });

  it('derives remaining time pressure from the official due date, not a caller estimate', () => {
    const record = makeRecord({ remainingOfficialHours: 0 });
    const result = evaluateSlaRecord({ record, policy: makePolicy(), now });
    expect(result.status).toBe('available');
    expect(result.prediction.features.timePressure).toBeLessThan(0.9);
  });

  it('withholds predictions when policy source is not verified', () => {
    const result = evaluateSlaRecord({ record: makeRecord(), policy: makePolicy({ verified: false }), now });
    expect(result.status).toBe('policy-unverified');
  });
});

describe('human review, correction and retention', () => {
  it('accepts authorised review status and rejects citizen review writes', () => {
    const valid = validateReviewDecision({ recordId: 'aggregate-case-01', status: 'corrected', actorRole: 'review-officer', reason: 'Source evidence checked by officer', at: now });
    expect(valid.ok).toBe(true);
    expect(validateReviewDecision({ recordId: 'aggregate-case-01', status: 'closed', actorRole: 'citizen', reason: 'Trying direct access', at: now }).ok).toBe(false);
  });

  it('rejects personal details in review audit decisions', () => {
    expect(validateReviewDecision({ recordId: 'aggregate-case-01', status: 'in-review', actorRole: 'admin', reason: 'Reviewed source details', personalDetails: { phone: '999' } }).ok).toBe(false);
  });

  it('creates a correction or appeal request without case text', () => {
    expect(validateCorrectionAppeal({ recordId: 'aggregate-case-01', type: 'appeal', reason: 'Please review the policy source and deadline.' }).ok).toBe(true);
    expect(validateCorrectionAppeal({ recordId: 'aggregate-case-01', type: 'correction', reason: 'Please correct source values.', caseText: 'private grievance' }).ok).toBe(false);
  });

  it('enforces authorised retention deletion and bounded expiry', () => {
    expect(validateRetentionRequest({ recordId: 'aggregate-case-01', actorRole: 'admin' }).ok).toBe(true);
    expect(validateRetentionRequest({ recordId: 'aggregate-case-01', actorRole: 'citizen' }).ok).toBe(false);
    expect(calculateRetentionExpiry(now)).toBe(now + SLA_RETENTION_DAYS * 86400000);
  });

  it('records a versioned audit event', () => {
    const entry = createSlaAuditEvent({ actorRole: 'review-officer', action: 'review-corrected', targetId: 'aggregate-case-01', reason: 'Checked official source', at: now });
    expect(entry.policyVersion).toBe(SLA_POLICY_VERSION);
    expect(entry.modelVersion).toBe(SLA_MODEL_VERSION);
  });
});

describe('notification reliability and fallback', () => {
  it('creates an idempotent outbox entry and suppresses duplicates', () => {
    const first = enqueueSlaNotification({ recordId: 'aggregate-case-01', scope: 'policy-1', action: 'review', message: 'Review required.' });
    expect(first.ok).toBe(true);
    expect(first.value.state).toBe('queued');
    const second = enqueueSlaNotification({ recordId: 'aggregate-case-01', scope: 'policy-1', action: 'review', message: 'Review required.' }, [first.value]);
    expect(second.duplicate).toBe(true);
    expect(second.value.idempotencyKey).toBe(createIdempotencyKey('policy-1', 'aggregate-case-01', 'review'));
  });

  it('rejects personal recipient information in outbox records', () => {
    expect(enqueueSlaNotification({ recordId: 'case-1', action: 'review', message: 'Review', recipientPhone: '9999999999' }).ok).toBe(false);
  });

  it('uses bounded exponential retries and a manual fallback', () => {
    const queued = enqueueSlaNotification({ recordId: 'case-1', action: 'review', message: 'Review required.' }).value;
    const retry = scheduleNotificationRetry(queued, now);
    expect(retry.value.state).toBe('retrying');
    expect(retry.value.nextAttemptAt).toBe(now + 60000);
    const exhausted = scheduleNotificationRetry({ ...queued, attempts: 5 }, now);
    expect(exhausted.value.state).toBe('failed');
    expect(exhausted.value.fallback).toContain('manual');
    expect(SLA_NOTIFICATION_STATES).toContain('failed');
  });

  it('documents an outage fallback without changing official deadlines', () => {
    const runbook = createFallbackRunbook({ responsibleOffice: 'Municipal grievance office' });
    expect(runbook.steps.join(' ')).toContain('Do not auto-escalate');
  });
});

describe('model verification, evaluation and exports', () => {
  it('returns missing-material instead of trusting an unsigned model', async () => {
    const result = await verifySignedModelManifest({});
    expect(result.verified).toBe(false);
    expect(result.status).toBe('missing-material');
  });

  it('compares probabilistic forecasts with a base-rate Brier baseline', () => {
    const result = compareSlaRiskBaseline(
      [{ actualBreach: 0 }, { actualBreach: 1 }, { actualBreach: 0 }, { actualBreach: 1 }],
      [{ probability: 0.1 }, { probability: 0.9 }, { probability: 0.2 }, { probability: 0.8 }],
    );
    expect(result.sampleCount).toBe(4);
    expect(result.brierScore).toBeLessThan(result.baselineBrierScore);
  });

  it('calculates Brier score and threshold accuracy from independent labels', () => {
    const result = evaluateSlaModelMetrics([0, 1, 0, 1], [0.1, 0.9, 0.2, 0.8]);
    expect(result.sampleCount).toBe(4);
    expect(result.brierScore).toBe(0.025);
    expect(result.accuracyAt50).toBe(100);
  });

  it('exports only aggregate risk and official SLA status', () => {
    const row = buildSlaRiskExport([{
      recordId: 'aggregate-case-01',
      serviceType: 'grievance',
      officialStatus: { status: 'on-track', dueAt: now + 86400000 },
      prediction: { risk: 'moderate', probabilityPercent: 42 },
      uncertainty: { lowerPercent: 25, upperPercent: 60 },
    }])[0];
    expect(row.advisoryOnly).toBe(true);
    expect(JSON.stringify(row)).not.toContain('applicantName');
    expect(safeSlaCsv([row])).toContain('predictedProbability');
  });

  it('validates ward, district, service and review filters', () => {
    expect(validateDashboardFilters({ ward: 'Ward 12', serviceTypes: ['grievance'], risk: 'high', status: 'pending' }).ok).toBe(true);
    expect(validateDashboardFilters({ serviceTypes: ['unknown'] }).ok).toBe(false);
  });
});

