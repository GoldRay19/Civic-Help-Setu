/**
 * Explainable, privacy-minimised queue forecasting primitives.
 *
 * The model accepts aggregate observations only. Never pass names, phone numbers,
 * application references, token numbers, identity documents or case descriptions.
 * Predictions are advisory and must never change deterministic appointment order,
 * statutory priority or accessibility accommodations.
 */

export const QUEUE_MODEL_VERSION = 'queue-forecast-v1.0.0';
export const QUEUE_RULE_VERSION = 'queue-rules-2026.12';
export const DEFAULT_INTERVAL_MINUTES = 15;
export const MAX_EVENTS_PER_BATCH = 5000;
export const MAX_AGE_MINUTES = 180;
export const MIN_COMPLETED_SAMPLES = 5;
export const MINIMUM_CONFIDENCE_SAMPLES = 12;

export const QUEUE_SERVICE_CATEGORIES = Object.freeze([
  { value: 'general-enquiry', label: 'General enquiry', defaultServiceMinutes: 6 },
  { value: 'document-verification', label: 'Document verification', defaultServiceMinutes: 12 },
  { value: 'certificate-collection', label: 'Certificate collection', defaultServiceMinutes: 5 },
  { value: 'scheme-assistance', label: 'Scheme assistance', defaultServiceMinutes: 15 },
  { value: 'payments', label: 'Payments', defaultServiceMinutes: 7 },
  { value: 'other', label: 'Other / mixed service', defaultServiceMinutes: 10 },
]);

export const QUEUE_SOURCE_TYPES = Object.freeze([
  'official-api',
  'operator-upload',
  'manual-aggregate',
  'demonstration',
]);

export const QUEUE_DATA_QUALITY = Object.freeze({
  verified: 'verified',
  partial: 'partial',
  estimated: 'estimated',
  stale: 'stale',
  unavailable: 'unavailable',
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const finite = (value) => Number.isFinite(Number(value));
const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const percentile = (values, fraction) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};

export function parseTimestamp(value) {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function normalizeCivicAsset(input = {}) {
  const id = String(input.id || '').trim();
  const name = String(input.name || '').trim();
  const ward = String(input.ward || '').trim();
  const district = String(input.district || '').trim();
  const authority = String(input.authority || '').trim();
  const latitude = input.latitude === '' || input.latitude == null ? null : Number(input.latitude);
  const longitude = input.longitude === '' || input.longitude == null ? null : Number(input.longitude);
  const errors = [];
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(id)) errors.push('Use a non-identifying civic asset ID (2–64 letters, digits, _ or -).');
  if (name.length < 2 || name.length > 100) errors.push('Asset name must be 2–100 characters.');
  if (!ward || ward.length > 80) errors.push('Ward is required and must be at most 80 characters.');
  if (!district || district.length > 80) errors.push('District is required and must be at most 80 characters.');
  if (!authority || authority.length > 120) errors.push('Responsible authority is required.');
  if ((latitude == null) !== (longitude == null)) errors.push('Provide both coordinates or neither.');
  if (latitude != null && (!finite(latitude) || latitude < -90 || latitude > 90)) errors.push('Latitude must be between -90 and 90.');
  if (longitude != null && (!finite(longitude) || longitude < -180 || longitude > 180)) errors.push('Longitude must be between -180 and 180.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id,
      name,
      ward,
      district,
      authority,
      latitude,
      longitude,
      serviceCategories: Array.isArray(input.serviceCategories)
        ? [...new Set(input.serviceCategories.filter((value) => QUEUE_SERVICE_CATEGORIES.some((item) => item.value === value)))]
        : [],
      timezone: String(input.timezone || 'Asia/Kolkata'),
      updatedAt: input.updatedAt || null,
    },
  };
}

export function validateAggregateEvent(input = {}) {
  const errors = [];
  const assetId = String(input.assetId || '').trim();
  const category = String(input.category || '').trim();
  const intervalStart = parseTimestamp(input.intervalStart);
  const intervalEnd = parseTimestamp(input.intervalEnd);
  const arrivals = Number(input.arrivals);
  const completions = Number(input.completions);
  const activeAtStart = Number(input.activeAtStart ?? 0);
  const activeAtEnd = Number(input.activeAtEnd ?? 0);
  const staffedCounters = Number(input.staffedCounters);
  const averageServiceMinutes = input.averageServiceMinutes == null || input.averageServiceMinutes === ''
    ? null
    : Number(input.averageServiceMinutes);

  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(assetId)) errors.push('A valid civic asset ID is required.');
  if (!QUEUE_SERVICE_CATEGORIES.some((item) => item.value === category)) errors.push('Choose a supported service category.');
  if (intervalStart == null || intervalEnd == null || intervalEnd <= intervalStart) errors.push('Provide a valid, increasing interval.');
  if (intervalStart != null && intervalEnd != null && intervalEnd - intervalStart > 60 * 60 * 1000) errors.push('Aggregate intervals cannot exceed one hour.');
  if (!Number.isInteger(arrivals) || arrivals < 0 || arrivals > 10000) errors.push('Arrivals must be a whole number between 0 and 10,000.');
  if (!Number.isInteger(completions) || completions < 0 || completions > 10000) errors.push('Completions must be a whole number between 0 and 10,000.');
  if (!Number.isInteger(activeAtStart) || activeAtStart < 0 || activeAtStart > 10000) errors.push('Opening queue must be a non-negative whole number.');
  if (!Number.isInteger(activeAtEnd) || activeAtEnd < 0 || activeAtEnd > 10000) errors.push('Closing queue must be a non-negative whole number.');
  if (!Number.isInteger(staffedCounters) || staffedCounters < 0 || staffedCounters > 500) errors.push('Staffed counters must be a whole number between 0 and 500.');
  if (averageServiceMinutes != null && (!finite(averageServiceMinutes) || averageServiceMinutes < 0.5 || averageServiceMinutes > 240)) errors.push('Average service duration must be between 0.5 and 240 minutes.');
  if (input.personalData != null || input.tokenNumber != null || input.applicantName != null || input.phone != null || input.applicationId != null) {
    errors.push('Do not submit token numbers, applicant details, phone numbers or application identifiers. Only aggregate counts are accepted.');
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      assetId,
      category,
      intervalStart,
      intervalEnd,
      arrivals,
      completions,
      activeAtStart,
      activeAtEnd,
      staffedCounters,
      averageServiceMinutes,
      sourceId: String(input.sourceId || 'manual-aggregate'),
      sourceType: QUEUE_SOURCE_TYPES.includes(input.sourceType) ? input.sourceType : 'manual-aggregate',
      sourceTimestamp: parseTimestamp(input.sourceTimestamp) || intervalEnd,
      quality: ['verified', 'partial', 'estimated'].includes(input.quality) ? input.quality : 'partial',
      note: '',
    },
  };
}

export function validateSourceProvenance(input = {}) {
  const errors = [];
  const sourceId = String(input.sourceId || '').trim();
  const authority = String(input.authority || '').trim();
  const url = String(input.url || '').trim();
  const jurisdiction = String(input.jurisdiction || '').trim();
  const publishedAt = parseTimestamp(input.publishedAt);
  const effectiveFrom = parseTimestamp(input.effectiveFrom);
  const effectiveTo = input.effectiveTo ? parseTimestamp(input.effectiveTo) : null;
  const checkedAt = parseTimestamp(input.checkedAt);
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(sourceId)) errors.push('Source ID is required.');
  if (!authority || authority.length > 160) errors.push('Publishing authority is required.');
  if (!/^https:\/\//i.test(url)) errors.push('Use an official HTTPS source URL.');
  if (!jurisdiction || jurisdiction.length > 120) errors.push('Jurisdiction is required.');
  if (publishedAt == null || effectiveFrom == null || checkedAt == null) errors.push('Publication, effective and checked dates are required.');
  if (effectiveTo != null && effectiveFrom != null && effectiveTo < effectiveFrom) errors.push('Effective end date cannot precede the start date.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { sourceId, authority, url, jurisdiction, publishedAt, effectiveFrom, effectiveTo, checkedAt, version: String(input.version || 'unversioned') },
  };
}

export function assessFreshness(timestamp, now = Date.now(), maxAgeMinutes = MAX_AGE_MINUTES) {
  const parsed = parseTimestamp(timestamp);
  if (parsed == null) return { status: 'unavailable', ageMinutes: null, label: 'No timestamp supplied' };
  const ageMinutes = Math.max(0, (now - parsed) / 60000);
  if (parsed > now + 5 * 60000) return { status: 'invalid', ageMinutes: 0, label: 'Source timestamp is in the future' };
  if (ageMinutes > maxAgeMinutes) return { status: 'stale', ageMinutes, label: 'Data is too old for a live wait estimate' };
  if (ageMinutes > maxAgeMinutes / 2) return { status: 'partial', ageMinutes, label: 'Data is ageing; verify at the counter' };
  return { status: 'current', ageMinutes, label: 'Recent aggregate data' };
}

export function groupEventsByAssetAndCategory(events = []) {
  return events.reduce((groups, event) => {
    const key = event.assetId + ':' + event.category;
    if (!groups[key]) groups[key] = [];
    groups[key].push(event);
    return groups;
  }, {});
}

export function deriveServiceRate(events = [], category) {
  const durations = events
    .filter((event) => event.category === category && event.averageServiceMinutes != null && event.staffedCounters > 0)
    .map((event) => event.averageServiceMinutes)
    .filter((value) => finite(value) && value > 0);
  const categoryDefault = QUEUE_SERVICE_CATEGORIES.find((item) => item.value === category)?.defaultServiceMinutes || 10;
  if (!durations.length) return { minutesPerService: categoryDefault, sampleCount: 0, method: 'category-default', quality: 'estimated' };
  return {
    minutesPerService: clamp(median(durations), 0.5, 240),
    sampleCount: durations.length,
    method: 'rolling-median',
    quality: durations.length >= MIN_COMPLETED_SAMPLES ? 'partial' : 'estimated',
  };
}

export function calculateArrivalRate(events = [], intervalMinutes = DEFAULT_INTERVAL_MINUTES) {
  const totalArrivals = events.reduce((sum, event) => sum + event.arrivals, 0);
  const totalMinutes = events.reduce((sum, event) => sum + (event.intervalEnd - event.intervalStart) / 60000, 0);
  if (!totalMinutes) return { arrivalsPerMinute: 0, arrivalsPerInterval: 0, totalArrivals: 0, observedMinutes: 0 };
  const arrivalsPerMinute = totalArrivals / totalMinutes;
  return {
    arrivalsPerMinute,
    arrivalsPerInterval: arrivalsPerMinute * intervalMinutes,
    totalArrivals,
    observedMinutes: totalMinutes,
  };
}

export function calculateServiceCapacity(staffedCounters, serviceMinutes, horizonMinutes = DEFAULT_INTERVAL_MINUTES) {
  if (!finite(staffedCounters) || !finite(serviceMinutes) || !finite(horizonMinutes) || staffedCounters <= 0 || serviceMinutes <= 0 || horizonMinutes <= 0) return 0;
  return (Number(staffedCounters) * Number(horizonMinutes)) / Number(serviceMinutes);
}

export function calculateDeterministicWait({ queueLength, staffedCounters, serviceMinutes, arrivalRatePerMinute = 0 }) {
  if (![queueLength, staffedCounters, serviceMinutes, arrivalRatePerMinute].every(finite)) return null;
  if (queueLength < 0 || staffedCounters < 0 || serviceMinutes <= 0 || arrivalRatePerMinute < 0) return null;
  if (staffedCounters === 0) return queueLength === 0 ? 0 : null;
  const effectiveLoad = queueLength + arrivalRatePerMinute * serviceMinutes;
  return Math.max(0, (effectiveLoad * serviceMinutes) / staffedCounters);
}

export function calculateUncertaintyBand(events = [], predictedMinutes) {
  if (!events.length || !finite(predictedMinutes)) return { lowerMinutes: null, upperMinutes: null, method: 'unavailable' };
  const observed = events
    .filter((event) => event.staffedCounters > 0 && event.averageServiceMinutes > 0)
    .map((event) => event.averageServiceMinutes * (event.activeAtStart + event.arrivals / 2) / event.staffedCounters);
  if (observed.length < 3) {
    return {
      lowerMinutes: Math.max(0, predictedMinutes * 0.65),
      upperMinutes: predictedMinutes * 1.5 + 5,
      method: 'conservative-default-band',
    };
  }
  const residuals = observed.map((value) => Math.abs(value - predictedMinutes));
  const deviation = percentile(residuals, 0.8) || predictedMinutes * 0.35;
  return {
    lowerMinutes: Math.max(0, predictedMinutes - deviation),
    upperMinutes: predictedMinutes + deviation,
    method: 'empirical-80th-percentile-absolute-deviation',
  };
}

export function calculateConfidence({ events, freshness, sourceQuality = 'partial', staffedCounters }) {
  const sampleFactor = clamp(events.length / MINIMUM_CONFIDENCE_SAMPLES, 0, 1);
  const freshnessFactor = freshness.status === 'current' ? 1 : freshness.status === 'partial' ? 0.55 : 0;
  const qualityFactor = sourceQuality === 'verified' ? 1 : sourceQuality === 'partial' ? 0.7 : 0.45;
  const staffingFactor = staffedCounters > 0 ? 1 : 0;
  const score = Math.round(100 * sampleFactor * freshnessFactor * qualityFactor * staffingFactor);
  const label = score >= 75 ? 'Higher confidence' : score >= 40 ? 'Moderate confidence' : 'Low confidence';
  return { score, label, sampleCount: events.length, factors: { sampleFactor, freshnessFactor, qualityFactor, staffingFactor } };
}

export function evaluateQueueForecast({ asset, category, events = [], now = Date.now(), override = null, rules = {} }) {
  const selected = events
    .filter((event) => event.assetId === asset.id && event.category === category)
    .sort((a, b) => a.intervalEnd - b.intervalEnd)
    .slice(-96);
  if (!selected.length) return { status: 'unavailable', reason: 'No aggregate observations are available for this facility and service.' };
  const latest = selected[selected.length - 1];
  const freshness = assessFreshness(latest.sourceTimestamp, now, rules.maxAgeMinutes || MAX_AGE_MINUTES);
  if (freshness.status === 'stale' || freshness.status === 'unavailable' || freshness.status === 'invalid') {
    return { status: 'stale', reason: freshness.label, freshness, modelVersion: QUEUE_MODEL_VERSION, ruleVersion: QUEUE_RULE_VERSION };
  }
  const service = deriveServiceRate(selected, category);
  const arrival = calculateArrivalRate(selected);
  const staffing = latest.staffedCounters;
  const queueLength = latest.activeAtEnd;
  const serviceMinutes = rules.serviceMinutes && finite(rules.serviceMinutes)
    ? clamp(Number(rules.serviceMinutes), 0.5, 240)
    : service.minutesPerService;
  const arrivalRate = arrival.arrivalsPerMinute;
  const predicted = calculateDeterministicWait({
    queueLength,
    staffedCounters: staffing,
    serviceMinutes,
    arrivalRatePerMinute: arrivalRate,
  });
  if (predicted == null) {
    return { status: 'unavailable', reason: staffing === 0 ? 'No staffed counter is currently reported.' : 'The available aggregate data cannot support a forecast.', freshness };
  }
  const uncertainty = calculateUncertaintyBand(selected, predicted);
  const confidence = calculateConfidence({
    events: selected,
    freshness,
    sourceQuality: latest.quality,
    staffedCounters: staffing,
  });
  const acceptedOverride = override && override.assetId === asset.id && override.category === category && override.status === 'approved'
    ? override
    : null;
  const finalMinutes = acceptedOverride ? acceptedOverride.waitMinutes : predicted;
  return {
    status: 'available',
    assetId: asset.id,
    assetName: asset.name,
    ward: asset.ward,
    district: asset.district,
    category,
    estimatedWaitMinutes: Math.round(finalMinutes),
    modelEstimateMinutes: Math.round(predicted),
    uncertainty: acceptedOverride
      ? { lowerMinutes: acceptedOverride.waitMinutes, upperMinutes: acceptedOverride.waitMinutes, method: 'approved-manual-override' }
      : { lowerMinutes: Math.round(uncertainty.lowerMinutes), upperMinutes: Math.round(uncertainty.upperMinutes), method: uncertainty.method },
    confidence,
    freshness,
    sampleCount: selected.length,
    observations: {
      latestIntervalEnd: latest.intervalEnd,
      arrivalsPerInterval: Number(arrival.arrivalsPerInterval.toFixed(2)),
      activeQueue: queueLength,
      staffedCounters: staffing,
      serviceMinutes: Number(serviceMinutes.toFixed(2)),
      serviceRateMethod: service.method,
      serviceRateSamples: service.sampleCount,
      capacityPerInterval: Number(calculateServiceCapacity(staffing, serviceMinutes).toFixed(2)),
    },
    source: { id: latest.sourceId, type: latest.sourceType, quality: latest.quality, timestamp: latest.sourceTimestamp },
    modelVersion: QUEUE_MODEL_VERSION,
    ruleVersion: QUEUE_RULE_VERSION,
    override: acceptedOverride ? { id: acceptedOverride.id, reason: acceptedOverride.reason, approvedAt: acceptedOverride.approvedAt } : null,
    advisoryOnly: true,
    priorityPolicy: 'Forecasts never reorder queues or change appointment priority or accessibility accommodations.',
  };
}

export function evaluateBaseline(events = [], category) {
  const samples = events
    .filter((event) => event.category === category && event.staffedCounters > 0 && event.averageServiceMinutes > 0)
    .map((event) => event.averageServiceMinutes * event.activeAtStart / event.staffedCounters);
  return {
    method: 'median-observed-queue-workload',
    sampleCount: samples.length,
    medianWaitMinutes: samples.length ? Math.round(median(samples)) : null,
    meanAbsoluteDeviation: samples.length
      ? Number((samples.reduce((sum, value) => sum + Math.abs(value - median(samples)), 0) / samples.length).toFixed(2))
      : null,
  };
}

export function evaluateForecastError(actualWaits = [], predictedWaits = []) {
  const pairs = actualWaits.map((actual, index) => ({ actual: Number(actual), predicted: Number(predictedWaits[index]) }))
    .filter((pair) => finite(pair.actual) && finite(pair.predicted) && pair.actual >= 0 && pair.predicted >= 0);
  if (!pairs.length) return { sampleCount: 0, mae: null, medianAbsoluteError: null, withinTenMinutes: null };
  const errors = pairs.map((pair) => Math.abs(pair.actual - pair.predicted));
  return {
    sampleCount: pairs.length,
    mae: Number((errors.reduce((sum, value) => sum + value, 0) / errors.length).toFixed(2)),
    medianAbsoluteError: Number(median(errors).toFixed(2)),
    withinTenMinutes: Number((pairs.filter((pair) => Math.abs(pair.actual - pair.predicted) <= 10).length / pairs.length * 100).toFixed(1)),
  };
}

export function validateManualOverride(input = {}) {
  const errors = [];
  const waitMinutes = Number(input.waitMinutes);
  const approvedAt = parseTimestamp(input.approvedAt);
  if (!/^[a-zA-Z0-9_-]{2,64}$/.test(String(input.assetId || ''))) errors.push('Select a valid civic asset.');
  if (!QUEUE_SERVICE_CATEGORIES.some((item) => item.value === input.category)) errors.push('Select a service category.');
  if (!Number.isFinite(waitMinutes) || waitMinutes < 0 || waitMinutes > 720) errors.push('Override wait must be between 0 and 720 minutes.');
  if (String(input.reason || '').trim().length < 12) errors.push('Provide a reason of at least 12 characters.');
  if (String(input.actorRole || '') !== 'queue-supervisor') errors.push('Only a queue supervisor may propose an override.');
  if (approvedAt == null) errors.push('Record the approval timestamp.');
  if (input.status !== 'approved' && input.status !== 'pending') errors.push('Override must be pending or approved.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id: String(input.id || 'override-' + approvedAt),
      assetId: input.assetId,
      category: input.category,
      waitMinutes,
      reason: String(input.reason).trim().slice(0, 500),
      actorRole: input.actorRole,
      status: input.status,
      approvedAt,
      ruleVersion: QUEUE_RULE_VERSION,
    },
  };
}

export function createAuditEntry({ actorRole, action, targetId, reason, previousValue = null, nextValue = null, at = Date.now() }) {
  return {
    id: 'audit-' + at + '-' + Math.random().toString(36).slice(2, 8),
    actorRole: String(actorRole || 'unknown'),
    action: String(action || 'unknown'),
    targetId: String(targetId || ''),
    reason: String(reason || '').slice(0, 500),
    previousValue,
    nextValue,
    at,
    modelVersion: QUEUE_MODEL_VERSION,
    ruleVersion: QUEUE_RULE_VERSION,
  };
}

export function validateDashboardFilter(input = {}) {
  const categories = input.categories == null ? [] : input.categories;
  if (!Array.isArray(categories) || categories.some((value) => !QUEUE_SERVICE_CATEGORIES.some((item) => item.value === value))) {
    return { ok: false, errors: ['Choose valid service categories.'] };
  }
  return {
    ok: true,
    value: {
      ward: String(input.ward || '').trim().slice(0, 80),
      district: String(input.district || '').trim().slice(0, 80),
      categories: [...new Set(categories)],
      from: parseTimestamp(input.from),
      to: parseTimestamp(input.to),
    },
  };
}

export function aggregateWardSummary(forecasts = []) {
  const available = forecasts.filter((item) => item.status === 'available');
  const waits = available.map((item) => item.estimatedWaitMinutes);
  return {
    facilityCount: available.length,
    meanWaitMinutes: waits.length ? Number((waits.reduce((sum, value) => sum + value, 0) / waits.length).toFixed(1)) : null,
    maximumWaitMinutes: waits.length ? Math.max(...waits) : null,
    lowConfidenceCount: available.filter((item) => item.confidence.score < 40).length,
    staleCount: forecasts.filter((item) => item.status === 'stale').length,
    unavailableCount: forecasts.filter((item) => item.status === 'unavailable').length,
  };
}

export function detectConflictingOverrides(overrides = []) {
  const groups = {};
  overrides.forEach((item) => {
    const key = item.assetId + ':' + item.category;
    if (!groups[key]) groups[key] = [];
    if (item.status === 'approved') groups[key].push(item);
  });
  return Object.entries(groups)
    .filter(([, items]) => items.length > 1)
    .map(([key, items]) => ({ key, overrideIds: items.map((item) => item.id), status: 'conflict', message: 'Multiple approved overrides exist; suspend forecast until a supervisor resolves the conflict.' }));
}

export function safeAggregateExport(forecasts = [], assets = []) {
  const assetNames = new Map(assets.map((asset) => [asset.id, asset.name]));
  return forecasts.map((item) => ({
    asset: assetNames.get(item.assetId) || item.assetName || 'Unknown facility',
    ward: item.ward || '',
    district: item.district || '',
    service: item.category,
    status: item.status,
    estimatedWaitMinutes: item.estimatedWaitMinutes ?? null,
    lowerMinutes: item.uncertainty?.lowerMinutes ?? null,
    upperMinutes: item.uncertainty?.upperMinutes ?? null,
    confidence: item.confidence?.score ?? null,
    dataFreshness: item.freshness?.status || 'unavailable',
    modelVersion: item.modelVersion || QUEUE_MODEL_VERSION,
    ruleVersion: item.ruleVersion || QUEUE_RULE_VERSION,
    advisoryOnly: true,
  }));
}

export function buildQueueForecastReport({ asset, category, forecast, generatedAt = Date.now() }) {
  return {
    reportType: 'aggregate-civic-queue-wait-forecast',
    generatedAt,
    asset: { id: asset.id, name: asset.name, ward: asset.ward, district: asset.district },
    category,
    forecast: safeAggregateExport([forecast], [asset])[0],
    caveats: [
      'This estimate is advisory and may be inaccurate when aggregate arrivals, staffing or service durations change.',
      'The model does not set, reorder or prioritize a queue.',
      'Appointment priority and accessibility accommodations remain governed by the responsible authority.',
      'No personal or token-level data is included in this report.',
    ],
  };
}

export function generateDemonstrationEvents(assetId, category, now = Date.now()) {
  const categoryDefault = QUEUE_SERVICE_CATEGORIES.find((item) => item.value === category)?.defaultServiceMinutes || 10;
  return Array.from({ length: 16 }, (_, index) => {
    const intervalEnd = now - (15 - index) * DEFAULT_INTERVAL_MINUTES * 60000;
    const intervalStart = intervalEnd - DEFAULT_INTERVAL_MINUTES * 60000;
    const arrivals = 4 + ((index * 7) % 9);
    const completions = 3 + ((index * 5) % 8);
    const activeAtStart = 5 + ((index * 3) % 12);
    const activeAtEnd = Math.max(0, activeAtStart + arrivals - completions);
    return {
      assetId,
      category,
      intervalStart,
      intervalEnd,
      arrivals,
      completions,
      activeAtStart,
      activeAtEnd,
      staffedCounters: 2 + (index % 3),
      averageServiceMinutes: categoryDefault + ((index % 5) - 2),
      sourceId: 'demo-generated',
      sourceType: 'demonstration',
      sourceTimestamp: intervalEnd,
      quality: 'estimated',
    };
  });
}

export function buildQueueCsv(rows = []) {
  const headers = ['asset', 'ward', 'district', 'service', 'status', 'estimatedWaitMinutes', 'lowerMinutes', 'upperMinutes', 'confidence', 'dataFreshness', 'modelVersion', 'ruleVersion', 'advisoryOnly'];
  const quote = (value) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
  return [headers.join(','), ...rows.map((row) => headers.map((header) => quote(row[header])).join(','))].join('\n');
}

export function validateAggregateBatch(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, errors: ['Provide at least one aggregate row.'] };
  if (rows.length > MAX_EVENTS_PER_BATCH) return { ok: false, errors: ['Batch exceeds the 5,000-row safety limit.'] };
  const values = [];
  const errors = [];
  rows.forEach((row, index) => {
    const result = validateAggregateEvent(row);
    if (!result.ok) errors.push(...result.errors.map((error) => 'Row ' + (index + 1) + ': ' + error));
    else values.push(result.value);
  });
  return errors.length ? { ok: false, errors } : { ok: true, value: values };
}

export function summarizeDataQuality(events = [], now = Date.now()) {
  if (!events.length) return { status: 'unavailable', eventCount: 0, lastUpdated: null, explanation: 'No aggregate observations have been supplied.' };
  const latest = Math.max(...events.map((event) => event.sourceTimestamp || 0));
  const freshness = assessFreshness(latest, now);
  const verified = events.filter((event) => event.quality === 'verified').length;
  return {
    status: freshness.status,
    eventCount: events.length,
    lastUpdated: latest,
    verifiedShare: Number((verified / events.length * 100).toFixed(1)),
    explanation: freshness.label,
  };
}

export function validateRuleConfiguration(input = {}) {
  const errors = [];
  const maxAgeMinutes = Number(input.maxAgeMinutes ?? MAX_AGE_MINUTES);
  const serviceMinutes = input.serviceMinutes == null || input.serviceMinutes === '' ? null : Number(input.serviceMinutes);
  if (!Number.isFinite(maxAgeMinutes) || maxAgeMinutes < 15 || maxAgeMinutes > 1440) errors.push('Freshness threshold must be between 15 minutes and 24 hours.');
  if (serviceMinutes != null && (!Number.isFinite(serviceMinutes) || serviceMinutes < 0.5 || serviceMinutes > 240)) errors.push('Configured service duration must be between 0.5 and 240 minutes.');
  return errors.length ? { ok: false, errors } : { ok: true, value: { maxAgeMinutes, serviceMinutes, ruleVersion: QUEUE_RULE_VERSION } };
}
