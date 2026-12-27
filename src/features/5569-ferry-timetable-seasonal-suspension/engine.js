import {
  FRESHNESS_THRESHOLDS,
  JURISDICTION_LEVELS,
  detectSensitiveData,
  hasRolePermission,
  isValidIsoDate,
  redactUserText,
  safeSourceUrl,
  validateSourceRecord,
} from './schemas.js';
import { CATALOG_REFERENCE_DATE } from './catalog.js';

// --- Existing helpers preserved for backward compatibility ---
export function getProgress(items, ids) {
  const completed = items.filter((item) => ids.includes(item.id)).length;
  return {
    total: items.length,
    completed,
    percent: items.length ? Math.round((completed / items.length) * 100) : 0,
  };
}

export function matchesQuery(item, query) {
  const q = String(query || '').trim().toLowerCase();
  return (
    !q ||
    [
      item.label,
      item.detail,
      item.title,
      item.origin,
      item.destination,
      item.issuingAuthority,
      item.summary,
      item.scheduleSummary,
      item.seasonalWindow,
    ].some((value) => String(value || '').toLowerCase().includes(q))
  );
}

export function buildRecord({
  title,
  place,
  date,
  authority,
  category,
  notes,
  completed,
}) {
  const safeNotes = redactUserText(notes || '', 900);
  return [
    title,
    '',
    'Route / place: ' + (redactUserText(place || '', 160) || 'Not provided'),
    'Intended date: ' + (date || 'Not provided'),
    'Operator / authority: ' + (redactUserText(authority || '', 160) || 'Not verified'),
    'Notice status: ' + (category || 'Not checked'),
    '',
    'Notice reference / questions (user-entered, unverified):',
    safeNotes || 'None recorded',
    '',
    'Completed checks:',
    ...(completed.length ? completed.map((x) => '- ' + x) : ['- None recorded']),
    '',
    'This is a personal preparation note, not a live timetable, ticket or service confirmation.',
  ].join('\n');
}

// --- Extended verification, provenance, conflict, duplicate & audit engine ---

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysSince(isoDate, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!isValidIsoDate(isoDate) || !isValidIsoDate(referenceDate)) return null;
  const target = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`).getTime();
  const ref = new Date(`${String(referenceDate).slice(0, 10)}T00:00:00Z`).getTime();
  return Math.floor((ref - target) / MS_PER_DAY);
}

export function evaluateFreshness(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, thresholds = FRESHNESS_THRESHOLDS } = {},
) {
  const thresholdDays =
    record?.recordType === 'notice'
      ? thresholds.noticeDays
      : record?.dataKind === 'official_reference'
        ? thresholds.authorityDays
        : thresholds.routeDays;

  if (!record?.lastVerifiedAt) {
    return {
      status: 'missing_date',
      ageDays: null,
      thresholdDays,
      isStale: true,
      reason: 'Missing last-verified timestamp.',
    };
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    return {
      status: 'invalid_date',
      ageDays: null,
      thresholdDays,
      isStale: true,
      reason: 'Invalid last-verified date format.',
    };
  }

  const ageDays = daysSince(record.lastVerifiedAt, referenceDate);
  if (ageDays < 0) {
    return {
      status: 'future_date',
      ageDays,
      thresholdDays,
      isStale: true,
      reason: 'Last-verified timestamp is in the future — confirm clock/entry error.',
    };
  }

  const isStale = ageDays > thresholdDays;
  return {
    status: isStale ? 'stale' : 'fresh',
    ageDays,
    thresholdDays,
    isStale,
    reason: isStale
      ? `Last verified ${ageDays} days ago (exceeds ${thresholdDays}-day limit).`
      : `Verified ${ageDays} days ago (within ${thresholdDays}-day window).`,
  };
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\(illustrative[^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizePairKey(record) {
  if (!record) return '';
  const origin = normalizeToken(record.origin);
  const destination = normalizeToken(record.destination);
  if (!origin || !destination) return '';
  const pair = [origin, destination].sort().join('__');
  return pair;
}

export function detectDuplicates(records = []) {
  const byId = new Map();
  const byPair = new Map();

  for (const record of records) {
    if (!record) continue;
    const idKey = String(record.id || '').trim().toLowerCase();
    if (idKey) {
      if (!byId.has(idKey)) byId.set(idKey, []);
      byId.get(idKey).push(record);
    }

    const pairKey = normalizePairKey(record);
    if (pairKey && record.verificationStatus !== 'superseded') {
      const groupKey = `${record.recordType || 'route'}::${pairKey}`;
      if (!byPair.has(groupKey)) byPair.set(groupKey, []);
      byPair.get(groupKey).push(record);
    }
  }

  const clusters = [];
  for (const [key, items] of byId.entries()) {
    if (items.length > 1) {
      clusters.push({
        key: `id:${key}`,
        reason: 'exact_id',
        label: `Duplicate record ID: ${key}`,
        recordIds: items.map((r) => r.id),
      });
    }
  }

  for (const [key, items] of byPair.entries()) {
    if (items.length > 1) {
      const labelPair = `${items[0].origin} ↔ ${items[0].destination}`;
      clusters.push({
        key: `pair:${key}`,
        reason: 'same_terminal_pair',
        label: `Multiple active ${items[0].recordType || 'route'} records for ${labelPair}`,
        recordIds: items.map((r) => r.id),
      });
    }
  }

  return clusters;
}

export function detectConflicts(records = []) {
  const activeByPair = new Map();
  for (const record of records) {
    if (!record || record.verificationStatus === 'superseded') continue;
    const pairKey = normalizePairKey(record);
    if (!pairKey) continue;
    if (!activeByPair.has(pairKey)) activeByPair.set(pairKey, []);
    activeByPair.get(pairKey).push(record);
  }

  const conflicts = [];
  for (const [pairKey, items] of activeByPair.entries()) {
    if (items.length < 2) continue;

    const routes = items.filter((item) => item.recordType === 'route');
    const seasons = new Set(routes.map((r) => r.season).filter(Boolean));
    const explicitlyConflicting = items.some((item) => item.verificationStatus === 'conflicting');

    if (seasons.size > 1 || explicitlyConflicting) {
      conflicts.push({
        pairKey,
        label: `${items[0].origin} ↔ ${items[0].destination}`,
        recordIds: items.map((r) => r.id),
        reasons: [
          ...(seasons.size > 1 ? [`Different operating seasons: ${Array.from(seasons).join(' vs ')}`] : []),
          ...(explicitlyConflicting ? ['One or more records explicitly flagged as conflicting'] : []),
        ],
      });
    }
  }

  return conflicts;
}

export function classifyReviewFlags(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, duplicateIds = new Set(), conflictIds = new Set() } = {},
) {
  const flags = new Set();
  if (!record) return ['incomplete'];

  const validation = validateSourceRecord(record);
  const freshness = evaluateFreshness(record, { referenceDate });

  if (record.verificationStatus === 'superseded' || record.supersededById) {
    flags.add('superseded');
  }
  if (record.verificationStatus === 'unavailable') {
    flags.add('unavailable');
  }
  if (record.verificationStatus === 'conflicting' || conflictIds.has(record.id)) {
    flags.add('conflicting');
  }
  if (record.verificationStatus === 'incomplete' || validation.isIncomplete) {
    flags.add('incomplete');
  }
  if (record.verificationStatus === 'unverified') {
    flags.add('unverified');
  }
  if (
    record.verificationStatus === 'stale' ||
    (freshness.isStale && record.verificationStatus !== 'superseded' && record.verificationStatus !== 'unavailable')
  ) {
    flags.add('stale');
  }
  if (duplicateIds.has(record.id)) {
    flags.add('duplicate');
  }
  if (record.sourceUrl && !safeSourceUrl(record.sourceUrl)) {
    flags.add('invalid_url');
  }
  const textScan = [record.title, record.summary, record.scheduleSummary].filter(Boolean).join(' ');
  if (detectSensitiveData(textScan).length > 0) {
    flags.add('pii_warning');
  }

  return Array.from(flags).sort();
}

export function filterRecords(records = [], filters = {}, context = {}) {
  const {
    query = '',
    jurisdiction = 'all',
    status = 'all',
    season = 'all',
    accessibilityOnly = false,
    flaggedOnly = false,
    includeSuperseded = true,
  } = filters;

  return records.filter((record) => {
    if (!includeSuperseded && record.verificationStatus === 'superseded') return false;
    if (jurisdiction !== 'all' && record.jurisdiction !== jurisdiction) return false;
    if (status !== 'all' && record.verificationStatus !== status) return false;
    if (season !== 'all' && record.season !== season) return false;
    if (accessibilityOnly && !record.accessibility?.floatingPontoon && !/ramp|step-free/i.test(record.accessibility?.wheelchairRamp || '')) {
      return false;
    }
    if (flaggedOnly) {
      const flags = classifyReviewFlags(record, context);
      if (flags.length === 0) return false;
    }
    return matchesQuery(record, query);
  });
}

export function groupRulesByJurisdiction(rules = []) {
  const grouped = {};
  for (const level of JURISDICTION_LEVELS) {
    grouped[level] = [];
  }
  for (const rule of rules) {
    if (rule && grouped[rule.jurisdiction]) {
      grouped[rule.jurisdiction].push(rule);
    }
  }
  return grouped;
}

export function buildVersionChain(recordId, records = []) {
  const byId = new Map(records.map((r) => [r.id, r]));
  const start = byId.get(recordId);
  if (!start) return [];

  // Walk backward safely to root version (cycle-guarded)
  let root = start;
  const visitedBack = new Set([root.id]);
  while (root.supersedesId && byId.has(root.supersedesId) && !visitedBack.has(root.supersedesId)) {
    root = byId.get(root.supersedesId);
    visitedBack.add(root.id);
  }

  // Walk forward safely along supersededById
  const chain = [];
  const visitedFwd = new Set();
  let cursor = root;
  while (cursor && !visitedFwd.has(cursor.id)) {
    visitedFwd.add(cursor.id);
    chain.push(cursor);
    cursor = cursor.supersededById ? byId.get(cursor.supersededById) : null;
  }
  return chain;
}

export function createAuditEntry({
  action,
  recordId,
  actorRole,
  summary,
  previousStatus = null,
  nextStatus = null,
  timestamp = CATALOG_REFERENCE_DATE,
}) {
  return {
    id: `audit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp,
    actorRole,
    action,
    recordId: String(recordId || ''),
    previousStatus,
    nextStatus,
    summary: redactUserText(summary, 300),
  };
}

export function addReviewerNote({
  role,
  recordId,
  note,
  decision = 'needs_review',
  existingNotes = [],
  auditLog = [],
  timestamp = CATALOG_REFERENCE_DATE,
}) {
  if (!hasRolePermission(role, 'add_reviewer_note')) {
    return {
      ok: false,
      error: 'Permission denied: only reviewer role may attach reviewer notes.',
      notes: existingNotes,
      auditLog,
    };
  }
  const cleanRecordId = redactUserText(recordId, 120);
  const cleanNote = redactUserText(note, 600);
  if (!cleanRecordId || !cleanNote) {
    return {
      ok: false,
      error: 'Record ID and reviewer note are required.',
      notes: existingNotes,
      auditLog,
    };
  }

  const entry = {
    id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    recordId: cleanRecordId,
    decision,
    note: cleanNote,
    actorRole: role,
    createdAt: timestamp,
    dataKind: 'reviewer_note',
  };

  const auditEntry = createAuditEntry({
    action: 'reviewer_note_added',
    recordId: cleanRecordId,
    actorRole: role,
    summary: `Reviewer decision (${decision}): ${cleanNote}`,
    nextStatus: decision,
    timestamp,
  });

  return {
    ok: true,
    error: null,
    entry,
    notes: [entry, ...existingNotes],
    auditLog: [auditEntry, ...auditLog],
  };
}

export function addPublicRecord({
  role,
  record,
  existingRecords = [],
  auditLog = [],
  timestamp = CATALOG_REFERENCE_DATE,
}) {
  if (!hasRolePermission(role, 'add_public_record')) {
    return {
      ok: false,
      error: 'Permission denied: only reviewer role may add public catalog records.',
      records: existingRecords,
      auditLog,
      duplicates: [],
      validation: null,
    };
  }

  const validation = validateSourceRecord(record);
  if (!validation.valid) {
    return {
      ok: false,
      error: validation.errors.join(' '),
      records: existingRecords,
      auditLog,
      duplicates: [],
      validation,
    };
  }

  const candidate = {
    ...record,
    id: String(record.id).trim(),
    title: redactUserText(record.title, 180),
    origin: redactUserText(record.origin || '', 120),
    destination: redactUserText(record.destination || '', 120),
    issuingAuthority: redactUserText(record.issuingAuthority, 160),
    sourceUrl: safeSourceUrl(record.sourceUrl),
    scheduleSummary: redactUserText(record.scheduleSummary || '', 500),
    seasonalWindow: redactUserText(record.seasonalWindow || '', 300),
    recordType: record.recordType || 'route',
    version: record.version || 1,
  };

  const duplicates = detectDuplicates([...existingRecords, candidate]).filter((cluster) =>
    cluster.recordIds.includes(candidate.id),
  );
  if (duplicates.some((d) => d.reason === 'exact_id')) {
    return {
      ok: false,
      error: `Duplicate record ID "${candidate.id}" already exists. Use a new version ID and link supersedesId.`,
      records: existingRecords,
      auditLog,
      duplicates,
      validation,
    };
  }

  const nextRecords = [candidate, ...existingRecords];
  const auditEntry = createAuditEntry({
    action: 'add_public_record',
    recordId: candidate.id,
    actorRole: role,
    previousStatus: null,
    nextStatus: candidate.verificationStatus,
    summary: `Added record "${candidate.title}" (${candidate.jurisdiction}).${
      duplicates.length ? ` Flagged ${duplicates.length} overlapping terminal-pair cluster(s).` : ''
    }`,
    timestamp,
  });

  return {
    ok: true,
    error: null,
    record: candidate,
    records: nextRecords,
    auditLog: [auditEntry, ...auditLog],
    duplicates,
    validation,
  };
}

export function buildPrintableSummary({
  title,
  selectedRoute,
  checklistItems = [],
  completedIds = [],
  draft = {},
  userNotes = [],
  relevantNotices = [],
}) {
  const completed = checklistItems.filter((item) => completedIds.includes(item.id));
  const pendingRequired = checklistItems.filter((item) => item.required && !completedIds.includes(item.id));

  const lines = [
    title || 'Public Ferry Service Safety Notice and Seasonal Timetable Verification',
    'Civic Help Setu — Independent Civic-Information Summary (NOT a government ticket or live feed)',
    '='.repeat(72),
    '',
    'SECTION A: REFERENCE RECORD (Official / Illustrative — Check Source Link)',
    selectedRoute
      ? [
          `Route: ${selectedRoute.title}`,
          `Data kind: ${selectedRoute.dataKind}`,
          `Jurisdiction tier: ${selectedRoute.jurisdiction}`,
          `Issuing authority: ${selectedRoute.issuingAuthority}`,
          `Verification status: ${selectedRoute.verificationStatus}`,
          `Publication date: ${selectedRoute.publicationDate || 'Not provided'}`,
          `Effective date: ${selectedRoute.effectiveDate || 'Not provided'}`,
          `Last verified: ${selectedRoute.lastVerifiedAt || 'Not provided'}`,
          `Source URL: ${selectedRoute.sourceUrl || 'Unavailable'}`,
        ].join('\n')
      : 'No route record selected.',
    '',
    'SECTION B: RELATED SAFETY NOTICES',
    ...(relevantNotices.length
      ? relevantNotices.map(
          (n) =>
            `- [${n.verificationStatus.toUpperCase()} | ${n.jurisdiction}] ${n.title} (Last verified: ${
              n.lastVerifiedAt || 'Unknown'
            })`,
        )
      : ['- No linked notices listed.']),
    '',
    'SECTION C: CITIZEN JOURNEY CHECKLIST PROGRESS',
    `Completed: ${completed.length}/${checklistItems.length}`,
    ...(completed.length ? completed.map((item) => `[x] ${item.label}`) : ['[ ] None completed yet']),
    ...(pendingRequired.length
      ? ['', 'Still pending (required):', ...pendingRequired.map((item) => `[ ] ${item.label}`)]
      : []),
    '',
    'SECTION D: USER-ENTERED DRAFT & PERSONAL NOTES (UNVERIFIED — NOT OFFICIAL STATUS)',
    `Route / jetty pair: ${redactUserText(draft.route || '', 160) || 'Not provided'}`,
    `Operator from notice: ${redactUserText(draft.operator || '', 160) || 'Not provided'}`,
    `Intended travel date: ${draft.travelDate || 'Not provided'}`,
    `Personal notice check: ${draft.noticeStatus || 'No notice checked'}`,
    `Notes: ${redactUserText(draft.notes || '', 900) || 'None recorded'}`,
    ...(userNotes.length
      ? [
          '',
          'Saved personal notes (local only, unverified):',
          ...userNotes.map((n) => `- (${n.createdAt}) [${n.routeLabel}] ${redactUserText(n.note, 300)}`),
        ]
      : []),
    '',
    'Reminder: Always confirm current sailing status, weather suspensions, and boarding instructions directly with the licensed operator or port authority before departure.',
  ];

  return lines.join('\n');
}
