import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INTERVAL_MINUTES,
  MAX_AGE_MINUTES,
  MINIMUM_CONFIDENCE_SAMPLES,
  QUEUE_MODEL_VERSION,
  QUEUE_RULE_VERSION,
  QUEUE_SERVICE_CATEGORIES,
  aggregateWardSummary,
  assessFreshness,
  buildQueueCsv,
  buildQueueForecastReport,
  calculateArrivalRate,
  calculateConfidence,
  calculateDeterministicWait,
  calculateServiceCapacity,
  calculateUncertaintyBand,
  createAuditEntry,
  detectConflictingOverrides,
  deriveServiceRate,
  evaluateBaseline,
  evaluateForecastError,
  evaluateQueueForecast,
  generateDemonstrationEvents,
  groupEventsByAssetAndCategory,
  normalizeCivicAsset,
  parseTimestamp,
  safeAggregateExport,
  summarizeDataQuality,
  validateAggregateBatch,
  validateAggregateEvent,
  validateDashboardFilter,
  validateManualOverride,
  validateRuleConfiguration,
  validateSourceProvenance,
} from './queueForecastService';

const now = Date.parse('2026-12-28T10:00:00.000Z');
const asset = {
  id: 'ward-counter-01',
  name: 'Ward civic counter',
  ward: 'Ward 12',
  district: 'Sample district',
  authority: 'Municipal service office',
};
const makeEvent = (index = 0, overrides = {}) => {
  const intervalEnd = now - (15 - index) * 15 * 60000;
  return {
    assetId: asset.id,
    category: 'general-enquiry',
    intervalStart: intervalEnd - 15 * 60000,
    intervalEnd,
    arrivals: 8,
    completions: 7,
    activeAtStart: 10,
    activeAtEnd: 11,
    staffedCounters: 2,
    averageServiceMinutes: 8,
    sourceId: 'test-source',
    sourceType: 'manual-aggregate',
    sourceTimestamp: intervalEnd,
    quality: 'verified',
    ...overrides,
  };
};

describe('civic asset normalization', () => {
  it('normalizes an asset without requiring a street address', () => {
    const result = normalizeCivicAsset(asset);
    expect(result.ok).toBe(true);
    expect(result.value.id).toBe('ward-counter-01');
    expect(result.value.latitude).toBeNull();
    expect(result.value.serviceCategories).toEqual([]);
  });

  it('rejects personal identifiers in the asset ID format', () => {
    expect(normalizeCivicAsset({ ...asset, id: '123456789012345' }).ok).toBe(false);
    expect(normalizeCivicAsset({ ...asset, id: 'A'.repeat(70) }).ok).toBe(false);
  });

  it('requires both valid coordinates or neither', () => {
    expect(normalizeCivicAsset({ ...asset, latitude: 28.6 }).errors).toContain('Provide both coordinates or neither.');
    expect(normalizeCivicAsset({ ...asset, latitude: 91, longitude: 77 }).ok).toBe(false);
    expect(normalizeCivicAsset({ ...asset, latitude: 28.6, longitude: 77.2 }).ok).toBe(true);
  });
});

describe('aggregate event schema and privacy', () => {
  it('accepts interval-level counts and strips free-text notes', () => {
    const result = validateAggregateEvent(makeEvent());
    expect(result.ok).toBe(true);
    expect(result.value.note).toBe('');
    expect(result.value.arrivals).toBe(8);
    expect(result.value.sourceType).toBe('manual-aggregate');
  });

  it('rejects applicant, token and application identifiers', () => {
    expect(validateAggregateEvent({ ...makeEvent(), tokenNumber: 'A-100' }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), applicantName: 'Example Person' }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), applicationId: 'APP-123' }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), personalData: { name: 'Example' } }).ok).toBe(false);
  });

  it('rejects malformed intervals, negative counts and impossible counter totals', () => {
    expect(validateAggregateEvent({ ...makeEvent(), intervalEnd: makeEvent().intervalStart }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), arrivals: -1 }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), staffedCounters: 1.5 }).ok).toBe(false);
    expect(validateAggregateEvent({ ...makeEvent(), averageServiceMinutes: 0 }).ok).toBe(false);
  });

  it('does not allow intervals longer than one hour', () => {
    const base = makeEvent();
    expect(validateAggregateEvent({ ...base, intervalEnd: base.intervalStart + 61 * 60000 }).ok).toBe(false);
  });

  it('validates a batch atomically and enforces the row limit', () => {
    expect(validateAggregateBatch([makeEvent(), makeEvent(1)]).value).toHaveLength(2);
    expect(validateAggregateBatch([makeEvent(), { ...makeEvent(), arrivals: -1 }]).ok).toBe(false);
    expect(validateAggregateBatch(Array.from({ length: 5001 }, () => makeEvent())).ok).toBe(false);
  });

  it('supports all published service categories', () => {
    expect(QUEUE_SERVICE_CATEGORIES.map((item) => item.value)).toContain('document-verification');
    expect(QUEUE_SERVICE_CATEGORIES).toHaveLength(6);
  });
});

describe('timestamps, freshness and source provenance', () => {
  it('parses dates, numbers and invalid timestamps safely', () => {
    expect(parseTimestamp(now)).toBe(now);
    expect(parseTimestamp(new Date(now))).toBe(now);
    expect(parseTimestamp('not-a-date')).toBeNull();
    expect(parseTimestamp('')).toBeNull();
  });

  it('classifies current, ageing, stale and future data', () => {
    expect(assessFreshness(now - 10 * 60000, now).status).toBe('current');
    expect(assessFreshness(now - 100 * 60000, now).status).toBe('partial');
    expect(assessFreshness(now - 240 * 60000, now).status).toBe('stale');
    expect(assessFreshness(now + 10 * 60000, now).status).toBe('invalid');
    expect(assessFreshness(null, now).status).toBe('unavailable');
  });

  it('validates official HTTPS source provenance and effective dates', () => {
    const source = validateSourceProvenance({
      sourceId: 'source-01',
      authority: 'Municipal Corporation',
      url: 'https://municipal.example.gov.in/queue-data',
      jurisdiction: 'Ward 12',
      publishedAt: now - 86400000,
      effectiveFrom: now - 3600000,
      effectiveTo: now + 86400000,
      checkedAt: now,
      version: '2',
    });
    expect(source.ok).toBe(true);
    expect(source.value.version).toBe('2');
    expect(validateSourceProvenance({ ...source.value, url: 'http://example.com' }).ok).toBe(false);
  });

  it('requires source publication and checked timestamps', () => {
    expect(validateSourceProvenance({ sourceId: 'src', authority: 'Office', url: 'https://example.gov.in', jurisdiction: 'Ward' }).ok).toBe(false);
  });
});

describe('explainable deterministic queue model', () => {
  it('calculates capacity from staffed counters and service duration', () => {
    expect(calculateServiceCapacity(2, 10, 15)).toBe(3);
    expect(calculateServiceCapacity(0, 10, 15)).toBe(0);
    expect(calculateServiceCapacity(2, 0, 15)).toBe(0);
  });

  it('calculates a deterministic workload estimate and handles no staffing', () => {
    expect(calculateDeterministicWait({ queueLength: 10, staffedCounters: 2, serviceMinutes: 5, arrivalRatePerMinute: 0 })).toBe(25);
    expect(calculateDeterministicWait({ queueLength: 5, staffedCounters: 0, serviceMinutes: 5 })).toBeNull();
    expect(calculateDeterministicWait({ queueLength: 0, staffedCounters: 0, serviceMinutes: 5 })).toBe(0);
    expect(calculateDeterministicWait({ queueLength: -1, staffedCounters: 1, serviceMinutes: 5 })).toBeNull();
  });

  it('derives arrival rate using total observed interval minutes', () => {
    const rate = calculateArrivalRate([makeEvent(), makeEvent(1)]);
    expect(rate.totalArrivals).toBe(16);
    expect(rate.observedMinutes).toBe(30);
    expect(rate.arrivalsPerInterval).toBe(8);
    expect(DEFAULT_INTERVAL_MINUTES).toBe(15);
  });

  it('uses rolling median service duration and documents the fallback', () => {
    const events = [makeEvent(0), makeEvent(1), makeEvent(2)].map((item, index) => ({ ...item, averageServiceMinutes: [6, 10, 8][index] }));
    expect(deriveServiceRate(events, 'general-enquiry').minutesPerService).toBe(8);
    expect(deriveServiceRate([], 'general-enquiry').method).toBe('category-default');
  });

  it('computes an uncertainty band with an explicit low-sample fallback', () => {
    const fallback = calculateUncertaintyBand([makeEvent()], 20);
    expect(fallback.method).toBe('conservative-default-band');
    expect(fallback.lowerMinutes).toBeGreaterThanOrEqual(0);
    const empirical = calculateUncertaintyBand(Array.from({ length: 5 }, (_, index) => makeEvent(index)), 20);
    expect(empirical.method).toContain('empirical');
  });

  it('scores confidence from sample size, freshness, quality and staffing', () => {
    const score = calculateConfidence({
      events: Array.from({ length: MINIMUM_CONFIDENCE_SAMPLES }, (_, index) => makeEvent(index)),
      freshness: { status: 'current' },
      sourceQuality: 'verified',
      staffedCounters: 2,
    });
    expect(score.score).toBe(100);
    expect(calculateConfidence({ events: [], freshness: { status: 'stale' }, staffedCounters: 0 }).score).toBe(0);
  });

  it('groups events by asset and category without mixing counters', () => {
    const groups = groupEventsByAssetAndCategory([makeEvent(), makeEvent(1), makeEvent(2, { assetId: 'another-asset' })]);
    expect(Object.keys(groups)).toHaveLength(2);
  });

  it('compares forecasts to an independent actual-wait sample', () => {
    const result = evaluateForecastError([10, 20, 30], [12, 18, 40]);
    expect(result.sampleCount).toBe(3);
    expect(result.mae).toBe(4.67);
    expect(result.withinTenMinutes).toBe(100);
    expect(evaluateForecastError([], []).mae).toBeNull();
  });

  it('provides a median baseline and a measurable deviation', () => {
    const baseline = evaluateBaseline([makeEvent(), makeEvent(1)], 'general-enquiry');
    expect(baseline.sampleCount).toBe(2);
    expect(baseline.medianWaitMinutes).toBeGreaterThan(0);
    expect(evaluateBaseline([], 'general-enquiry').medianWaitMinutes).toBeNull();
  });
});

describe('forecast freshness, overrides and reporting', () => {
  it('suppresses estimates when observations are stale', () => {
    const oldEvent = makeEvent(0, { sourceTimestamp: now - 5 * 60 * 60000 });
    expect(evaluateQueueForecast({ asset, category: 'general-enquiry', events: [oldEvent], now }).status).toBe('stale');
    expect(MAX_AGE_MINUTES).toBe(180);
  });

  it('returns an explainable advisory forecast from recent observations', () => {
    const events = Array.from({ length: 16 }, (_, index) => makeEvent(index));
    const result = evaluateQueueForecast({ asset, category: 'general-enquiry', events, now });
    expect(result.status).toBe('available');
    expect(result.advisoryOnly).toBe(true);
    expect(result.priorityPolicy).toContain('never reorder');
    expect(result.modelVersion).toBe(QUEUE_MODEL_VERSION);
    expect(result.ruleVersion).toBe(QUEUE_RULE_VERSION);
    expect(result.uncertainty.lowerMinutes).toBeLessThanOrEqual(result.uncertainty.upperMinutes);
  });

  it('does not mix another asset or category into a forecast', () => {
    const events = [makeEvent(0, { assetId: 'other-asset' }), makeEvent(1, { category: 'payments' })];
    expect(evaluateQueueForecast({ asset, category: 'general-enquiry', events, now }).status).toBe('unavailable');
  });

  it('uses only an approved matching manual override', () => {
    const events = Array.from({ length: 8 }, (_, index) => makeEvent(index));
    const pending = { assetId: asset.id, category: 'general-enquiry', waitMinutes: 99, status: 'pending' };
    const result = evaluateQueueForecast({ asset, category: 'general-enquiry', events, now, override: pending });
    expect(result.estimatedWaitMinutes).not.toBe(99);
    const approved = { ...pending, status: 'approved', id: 'override-1', reason: 'Temporary counter outage', approvedAt: now };
    expect(evaluateQueueForecast({ asset, category: 'general-enquiry', events, now, override: approved }).estimatedWaitMinutes).toBe(99);
  });

  it('validates role, reason and range for manual corrections', () => {
    expect(validateManualOverride({ assetId: asset.id, category: 'general-enquiry', waitMinutes: 20, reason: 'Temporary closure', actorRole: 'queue-supervisor', status: 'pending', approvedAt: now }).ok).toBe(true);
    expect(validateManualOverride({ assetId: asset.id, category: 'general-enquiry', waitMinutes: 20, reason: 'No', actorRole: 'citizen', status: 'pending', approvedAt: now }).ok).toBe(false);
  });

  it('detects conflicting approved overrides', () => {
    const conflicts = detectConflictingOverrides([
      { id: 'a', assetId: asset.id, category: 'general-enquiry', status: 'approved' },
      { id: 'b', assetId: asset.id, category: 'general-enquiry', status: 'approved' },
    ]);
    expect(conflicts).toHaveLength(1);
  });

  it('creates an audit event with model and rule provenance', () => {
    const entry = createAuditEntry({ actorRole: 'admin', action: 'override-approved', targetId: 'ov-1', reason: 'Checked operator closure', at: now });
    expect(entry.actorRole).toBe('admin');
    expect(entry.modelVersion).toBe(QUEUE_MODEL_VERSION);
    expect(entry.ruleVersion).toBe(QUEUE_RULE_VERSION);
  });

  it('exports only aggregate fields and marks the report advisory', () => {
    const forecast = evaluateQueueForecast({ asset, category: 'general-enquiry', events: Array.from({ length: 8 }, (_, index) => makeEvent(index)), now });
    const rows = safeAggregateExport([forecast], [asset]);
    expect(rows[0].advisoryOnly).toBe(true);
    expect(JSON.stringify(rows)).not.toContain('tokenNumber');
    expect(JSON.stringify(buildQueueForecastReport({ asset, category: 'general-enquiry', forecast, generatedAt: now }))).not.toContain('applicantName');
    expect(buildQueueCsv(rows)).toContain('estimatedWaitMinutes');
  });
});

describe('dashboard filters, data quality and sample generation', () => {
  it('validates filters and rejects unknown categories', () => {
    expect(validateDashboardFilter({ ward: 'Ward 12', categories: ['payments'] }).ok).toBe(true);
    expect(validateDashboardFilter({ categories: ['unknown-service'] }).ok).toBe(false);
  });

  it('summarizes verified share and source freshness', () => {
    const summary = summarizeDataQuality([makeEvent(0), makeEvent(1, { quality: 'estimated' })], now);
    expect(summary.eventCount).toBe(2);
    expect(summary.verifiedShare).toBe(50);
    expect(summary.status).toBe('current');
  });

  it('generates synthetic demonstration events with explicit demonstration provenance', () => {
    const samples = generateDemonstrationEvents(asset.id, 'general-enquiry', now);
    expect(samples).toHaveLength(16);
    expect(samples.every((item) => item.sourceType === 'demonstration')).toBe(true);
    expect(samples.every((item) => item.assetId === asset.id)).toBe(true);
  });

  it('validates configurable freshness and service rules', () => {
    expect(validateRuleConfiguration({ maxAgeMinutes: 90, serviceMinutes: 8 }).ok).toBe(true);
    expect(validateRuleConfiguration({ maxAgeMinutes: 1 }).ok).toBe(false);
  });

  it('aggregates ward summary without exposing individual records', () => {
    const summary = aggregateWardSummary([
      { status: 'available', estimatedWaitMinutes: 20, confidence: { score: 30 } },
      { status: 'stale' },
      { status: 'unavailable' },
    ]);
    expect(summary.facilityCount).toBe(1);
    expect(summary.lowConfidenceCount).toBe(1);
    expect(summary.staleCount).toBe(1);
    expect(summary.unavailableCount).toBe(1);
  });
});
