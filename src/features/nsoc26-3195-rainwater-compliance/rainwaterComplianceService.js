export const RWH_LOG_STORAGE_KEY = 'civic-help-setu.rainwater-maintenance-log.v1';
export const BUILDING_CATEGORIES = Object.freeze([
  { value: 'individual-residential', label: 'Individual residential building' },
  { value: 'group-housing', label: 'Group housing / apartment complex' },
  { value: 'commercial', label: 'Commercial building' },
  { value: 'institutional', label: 'Institutional building' },
  { value: 'industrial', label: 'Industrial building' },
  { value: 'other', label: 'Other / not sure' },
]);
export const RWH_COMPONENTS = Object.freeze([
  { id: 'roof-catchment', label: 'Roof catchment and surface kept clear', frequency: 'Before and during rainy season' },
  { id: 'gutters', label: 'Gutters and downpipes checked for blockage or damage', frequency: 'Before rainy season and after heavy storms' },
  { id: 'first-flush', label: 'First-flush diverter checked and cleaned', frequency: 'Before rainy season and after long dry periods' },
  { id: 'filter', label: 'Filter chamber inspected and cleaned according to its design', frequency: 'As specified by the system designer' },
  { id: 'storage', label: 'Storage tank cover, overflow and mosquito protection checked', frequency: 'Routine visual inspection' },
  { id: 'recharge', label: 'Recharge structure inspected for siltation and safe access', frequency: 'Before and after rainy season' },
  { id: 'safety', label: 'Access covers and inspection chambers secured', frequency: 'Routine visual inspection' },
]);
export const DEMO_JURISDICTION_RECORDS = Object.freeze([
  {
    id: 'demo-jurisdiction-record',
    jurisdiction: 'Select your state / local body',
    buildingCategory: 'other',
    requirementStatus: 'unknown',
    threshold: null,
    exemption: null,
    authority: null,
    applicationRoute: null,
    correctionRoute: null,
    source: null,
    versionDate: null,
    note: 'No jurisdiction-specific bylaw is loaded in this demonstration. Do not infer an obligation, threshold or exemption.',
  },
]);

export function normalizeJurisdiction(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function findApplicableRule(records, jurisdiction, buildingCategory) {
  const target = normalizeJurisdiction(jurisdiction);
  const match = (records || []).find((record) =>
    normalizeJurisdiction(record.jurisdiction) === target
    && (record.buildingCategory === buildingCategory || record.buildingCategory === 'all')
  );
  if (!match) return { status: 'unknown', label: 'Requirement not verified', detail: 'No matching local-body rule with a source and version date is available.' };
  if (!match.source?.url || !match.versionDate || !match.authority) return { status: 'incomplete', label: 'Rule record incomplete', detail: 'A source URL, authority and version date are required before presenting a threshold or exemption.' };
  if (!['required', 'not-required', 'conditional'].includes(match.requirementStatus)) return { status: 'unknown', label: 'Requirement not verified', detail: 'The source record does not establish whether this building category is covered.' };
  return { status: match.requirementStatus, label: match.requirementStatus === 'required' ? 'Requirement recorded in cited rule' : match.requirementStatus === 'not-required' ? 'No requirement recorded in cited rule' : 'Conditional requirement in cited rule', detail: match.note || 'Review the cited local rule and confirm that it remains in force.', source: match.source, threshold: match.threshold, exemption: match.exemption, authority: match.authority, versionDate: match.versionDate };
}

export function validateRuleRecord(record) {
  const errors = [];
  if (!record?.jurisdiction?.trim()) errors.push('Jurisdiction is required.');
  if (!BUILDING_CATEGORIES.some((category) => category.value === record?.buildingCategory) && record?.buildingCategory !== 'all') errors.push('Choose a supported building category.');
  if (!record?.authority?.trim()) errors.push('Inspection or approval authority is required.');
  if (!record?.source?.url || !/^https:\/\//i.test(record.source.url)) errors.push('Provide a secure official source URL.');
  if (!record?.versionDate || !Number.isFinite(Date.parse(record.versionDate))) errors.push('Provide the bylaw or notice version date.');
  if (!['required', 'not-required', 'conditional', 'unknown'].includes(record?.requirementStatus)) errors.push('Choose a valid requirement status.');
  if (record?.requirementStatus === 'required' && !record?.threshold?.trim()) errors.push('A required threshold must be quoted from the source.');
  return errors;
}

export function createMaintenanceEntry(input, id = `rwh-maintenance-${Date.now()}`) {
  if (!input?.buildingId?.trim()) return { ok: false, error: 'Enter a private label for this building or property.' };
  if (!RWH_COMPONENTS.some((component) => component.id === input.componentId)) return { ok: false, error: 'Choose a listed rainwater-harvesting component.' };
  if (!input.checkedAt || !Number.isFinite(Date.parse(input.checkedAt))) return { ok: false, error: 'Enter a valid inspection date.' };
  if (!['clear', 'cleaned', 'repair-needed', 'not-accessible', 'not-installed', 'not-checked'].includes(input.outcome)) return { ok: false, error: 'Choose a valid maintenance outcome.' };
  return { ok: true, entry: { id, buildingId: input.buildingId.trim().slice(0, 60), componentId: input.componentId, checkedAt: new Date(input.checkedAt).toISOString(), outcome: input.outcome, notes: String(input.notes || '').trim().slice(0, 300), reminderDate: input.reminderDate && Number.isFinite(Date.parse(input.reminderDate)) ? input.reminderDate : null, createdAt: new Date().toISOString() } };
}

export function summarizeMaintenance(entries) {
  const records = Array.isArray(entries) ? entries : [];
  return {
    total: records.length,
    repairNeeded: records.filter((entry) => entry.outcome === 'repair-needed').length,
    notChecked: records.filter((entry) => entry.outcome === 'not-checked').length,
    latestDate: records.map((entry) => Date.parse(entry.checkedAt)).filter(Number.isFinite).sort((a, b) => b - a)[0] || null,
  };
}

export function readMaintenanceLog(storage = globalThis.localStorage) {
  try { const value = JSON.parse(storage?.getItem(RWH_LOG_STORAGE_KEY) || '[]'); return Array.isArray(value) ? value.filter((entry) => entry && typeof entry.id === 'string') : []; }
  catch { return []; }
}

export function saveMaintenanceLog(entries, storage = globalThis.localStorage) {
  try { storage?.setItem(RWH_LOG_STORAGE_KEY, JSON.stringify(entries)); return { ok: true }; }
  catch { return { ok: false, message: 'Browser storage is unavailable; export or copy your maintenance notes before leaving.' }; }
}

export function maintenanceReminderState(entry, today = new Date().toISOString().slice(0, 10)) {
  if (!entry?.reminderDate) return 'not-scheduled';
  if (entry.reminderDate < today) return 'overdue';
  if (entry.reminderDate === today) return 'due-today';
  return 'upcoming';
}

export function safeGroundwaterStatement() {
  return 'This maintenance log records inspections and repairs only. It does not calculate, measure or certify groundwater recharge quantity.';
}
