export const EWASTE_SCHEMA_VERSION = 1;

export const FACILITY_ROLES = Object.freeze([
  { value: 'producer-takeback', label: 'Producer take-back channel', description: 'A collection or return route disclosed by the producer or brand owner.' },
  { value: 'collection-centre', label: 'Collection centre', description: 'A point that accepts e-waste for onward movement through an authorized channel.' },
  { value: 'refurbisher', label: 'Refurbisher', description: 'An entity that prepares used equipment for reuse, subject to applicable authorization and rules.' },
  { value: 'recycler', label: 'Recycler', description: 'An entity that processes e-waste through an authorized recycling process.' },
]);

export const EWASTE_CATEGORIES = Object.freeze([
  { value: 'it-telecom', label: 'IT and telecommunications equipment' },
  { value: 'consumer-electronics', label: 'Consumer electronics and audio/video equipment' },
  { value: 'large-appliances', label: 'Large household appliances' },
  { value: 'small-appliances', label: 'Small household appliances' },
  { value: 'display-equipment', label: 'Display and screen equipment' },
  { value: 'lighting-equipment', label: 'Lighting equipment' },
  { value: 'other-electrical', label: 'Other electrical and electronic equipment' },
  { value: 'battery-containing', label: 'Equipment containing a battery' },
  { value: 'unknown', label: 'Not sure' },
]);

export const HANDOVER_CONDITIONS = Object.freeze([
  { value: 'working', label: 'Working / reusable' },
  { value: 'damaged', label: 'Damaged / not working' },
  { value: 'incomplete', label: 'Incomplete device or accessories missing' },
  { value: 'unknown', label: 'Condition not recorded' },
]);

export const RECEIPT_UNITS = Object.freeze([
  { value: 'items', label: 'Items' },
  { value: 'kg', label: 'Kilograms' },
  { value: 'boxes', label: 'Boxes' },
  { value: 'unknown', label: 'Not recorded' },
]);

export const SAFE_DATA_HANDLING_STEPS = Object.freeze([
  {
    id: 'backup',
    title: 'Back up information you want to keep',
    detail: 'Check that important files, photos, contacts and authenticator recovery methods are available somewhere you control.',
  },
  {
    id: 'accounts',
    title: 'Sign out and remove device access',
    detail: 'Sign out of personal accounts, unlink the device from account dashboards and remove payment or work profiles where applicable.',
  },
  {
    id: 'sim-storage',
    title: 'Remove removable personal media',
    detail: 'Remove SIM cards and removable memory cards where present. Do not open sealed battery compartments or dismantle equipment.',
  },
  {
    id: 'reset',
    title: 'Use the manufacturer-supported reset or wipe process',
    detail: 'Follow the device maker’s documented process for the exact model and storage type. A reset is not a universal guarantee for every device.',
  },
  {
    id: 'confirm',
    title: 'Ask the receiving channel about data-bearing devices',
    detail: 'Ask whether the receiving facility offers documented data destruction and whether a separate certificate is available.',
  },
  {
    id: 'receipt',
    title: 'Keep a handover receipt',
    detail: 'Record the handover date, facility name and receipt reference. Avoid entering IMEI, serial number, account credentials or personal documents in this tracker.',
  },
]);

const VALID_AUTHORIZATION_STATES = new Set(['valid', 'expired', 'suspended', 'pending', 'unknown']);
const VALID_SOURCE_TYPES = new Set(['cpcb', 'spcb', 'producer-disclosure', 'facility-document', 'other-official']);
const MAX_NAME_LENGTH = 120;
const MAX_NOTE_LENGTH = 500;
const MAX_RECEIPT_REFERENCE_LENGTH = 80;

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase();
}

export function normalizeBrandAlias(value) {
  return normalizeText(value)
    .replace(/[®™©]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function canonicalBrandKey(value) {
  return normalizeBrandAlias(value).replace(/\s+/g, '-');
}

export function normalizeFacilityName(value) {
  return normalizeText(value)
    .replace(/\b(private limited|pvt ltd|limited|ltd|llp|incorporated|inc)\b/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeRegion(value) {
  return normalizeText(value).replace(/[^\p{L}\p{N}]+/gu, ' ');
}

export function getFacilityRole(role) {
  return FACILITY_ROLES.find((item) => item.value === role) || null;
}

export function getCategoryLabel(category) {
  return EWASTE_CATEGORIES.find((item) => item.value === category)?.label || 'Unclassified equipment';
}

export function validateSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') return ['A source record is required.'];
  if (!VALID_SOURCE_TYPES.has(source.type)) errors.push('Choose a supported source type.');
  if (!source.publisher?.trim()) errors.push('Source publisher or issuing authority is required.');
  if (!source.url || !/^https:\/\//i.test(source.url)) errors.push('Source URL must use HTTPS.');
  if (!source.publishedAt || !Number.isFinite(Date.parse(source.publishedAt))) errors.push('A publication or issue date is required.');
  if (!source.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('A last-checked date is required.');
  return errors;
}

export function evaluateAuthorization(record, now = Date.now()) {
  if (!record || !record.authorization) {
    return { status: 'unknown', label: 'Authorization not established', detail: 'No authorization record is attached.' };
  }
  const authorization = record.authorization;
  if (!VALID_AUTHORIZATION_STATES.has(authorization.status)) {
    return { status: 'unknown', label: 'Authorization status unknown', detail: 'The submitted status is not recognized.' };
  }
  if (authorization.status === 'suspended') {
    return { status: 'suspended', label: 'Suspension reported in source record', detail: 'Do not treat this facility as an available authorized route without checking the issuing authority.' };
  }
  if (authorization.status === 'pending') {
    return { status: 'pending', label: 'Authorization pending', detail: 'The record does not establish current authorization.' };
  }
  if (authorization.status === 'unknown') {
    return { status: 'unknown', label: 'Authorization not verified', detail: 'No current authorization status is established.' };
  }
  const expiry = Date.parse(authorization.validUntil || '');
  const checked = Date.parse(authorization.checkedAt || '');
  if (!Number.isFinite(expiry) || !Number.isFinite(checked) || !authorization.issuer?.trim() || !authorization.reference?.trim()) {
    return { status: 'incomplete', label: 'Authorization evidence incomplete', detail: 'Issuer, reference, last-checked date and validity end date are required.' };
  }
  if (expiry < now) {
    return { status: 'expired', label: 'Authorization record expired', detail: 'The supplied validity end date has passed. Confirm with the issuing authority.' };
  }
  if (checked > now + 60000) {
    return { status: 'invalid-date', label: 'Verification date invalid', detail: 'The last-checked date is in the future.' };
  }
  const ageDays = Math.floor((now - checked) / 86400000);
  if (ageDays > 90) {
    return { status: 'stale', label: 'Authorization check is stale', detail: 'The evidence was last checked more than 90 days ago. Reconfirm with the issuing authority.' };
  }
  return { status: 'evidence-current', label: 'Current-dated authorization evidence entered', detail: 'This is a user-entered source record, not an independent government verification.' };
}

export function validateFacilityCandidate(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.trim().length > MAX_NAME_LENGTH) errors.push('Facility name is required and must be 120 characters or fewer.');
  if (!getFacilityRole(input?.role)) errors.push('Choose a supported facility role.');
  if (!input?.region?.trim() || input.region.trim().length > 100) errors.push('State or service region is required and must be 100 characters or fewer.');
  if (!input?.locality?.trim() || input.locality.trim().length > 100) errors.push('City or district is required and must be 100 characters or fewer.');
  if (!input?.categories?.length || input.categories.some((category) => !EWASTE_CATEGORIES.some((item) => item.value === category))) errors.push('Choose at least one supported equipment category.');
  if (input?.source) errors.push(...validateSource(input.source));
  if (input?.authorization && !VALID_AUTHORIZATION_STATES.has(input.authorization.status)) errors.push('Authorization status is not supported.');
  if ((input?.notes || '').length > MAX_NOTE_LENGTH) errors.push('Notes must be 500 characters or fewer.');
  return [...new Set(errors)];
}

export function createFacilityCandidate(input, id = 'candidate-' + Date.now()) {
  const errors = validateFacilityCandidate(input);
  if (errors.length) return { ok: false, errors };
  const record = {
    id,
    name: input.name.trim(),
    normalizedName: normalizeFacilityName(input.name),
    role: input.role,
    region: input.region.trim(),
    normalizedRegion: normalizeRegion(input.region),
    locality: input.locality.trim(),
    categories: [...new Set(input.categories)],
    brands: [...new Set((input.brands || []).map((brand) => String(brand).trim()).filter(Boolean))],
    source: input.source ? { ...input.source } : null,
    authorization: input.authorization ? { ...input.authorization } : { status: 'unknown' },
    notes: String(input.notes || '').trim(),
    submissionStatus: 'pending-review',
    submittedAt: new Date().toISOString(),
    recordOrigin: 'community-candidate',
  };
  return { ok: true, record };
}

export function facilityDuplicateKey(record) {
  return [
    normalizeFacilityName(record?.name),
    normalizeRegion(record?.region),
    normalizeRegion(record?.locality),
    String(record?.role || ''),
  ].join('|');
}

export function findDuplicateFacilities(records) {
  const seen = new Map();
  const duplicates = [];
  for (const record of records || []) {
    const key = facilityDuplicateKey(record);
    if (!key || key === '|||') continue;
    if (seen.has(key)) duplicates.push({ key, firstId: seen.get(key), duplicateId: record.id });
    else seen.set(key, record.id);
  }
  return duplicates;
}

export function mergeBrandAliases(aliasRecords) {
  const map = new Map();
  for (const record of aliasRecords || []) {
    const canonical = String(record?.canonicalBrand || '').trim();
    if (!canonical) continue;
    const key = canonicalBrandKey(canonical);
    const aliases = [canonical, ...(record.aliases || [])];
    for (const alias of aliases) {
      const aliasKey = canonicalBrandKey(alias);
      if (aliasKey) map.set(aliasKey, { canonicalBrand: canonical, canonicalKey: key });
    }
  }
  return map;
}

export function resolveBrandAlias(value, aliasRecords = []) {
  const key = canonicalBrandKey(value);
  if (!key) return { canonicalBrand: '', matched: false };
  const match = mergeBrandAliases(aliasRecords).get(key);
  return match
    ? { ...match, matched: true }
    : { canonicalBrand: String(value).trim(), canonicalKey: key, matched: false };
}

export function validateHandoverReceipt(input) {
  const errors = [];
  if (!input?.facilityId) errors.push('Select a receiving facility or producer take-back channel.');
  if (!input?.handoverDate || !Number.isFinite(Date.parse(input.handoverDate))) errors.push('Enter a valid handover date.');
  if (!EWASTE_CATEGORIES.some((category) => category.value === input?.category)) errors.push('Choose an equipment category.');
  if (!HANDOVER_CONDITIONS.some((condition) => condition.value === input?.condition)) errors.push('Choose the condition at handover.');
  if (!RECEIPT_UNITS.some((unit) => unit.value === input?.unit)) errors.push('Choose a quantity unit.');
  if (input?.unit !== 'unknown' && (!Number.isFinite(Number(input.quantity)) || Number(input.quantity) <= 0)) errors.push('Quantity must be a positive number.');
  if (String(input?.receiptReference || '').length > MAX_RECEIPT_REFERENCE_LENGTH) errors.push('Receipt reference must be 80 characters or fewer.');
  if ((input?.notes || '').length > MAX_NOTE_LENGTH) errors.push('Notes must be 500 characters or fewer.');
  return errors;
}

export function createHandoverReceipt(input, id = 'handover-' + Date.now()) {
  const errors = validateHandoverReceipt(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    receipt: {
      id,
      facilityId: input.facilityId,
      handoverDate: new Date(input.handoverDate).toISOString(),
      category: input.category,
      condition: input.condition,
      quantity: input.unit === 'unknown' ? null : Number(input.quantity),
      unit: input.unit,
      receiptReference: String(input.receiptReference || '').trim(),
      notes: String(input.notes || '').trim(),
      createdAt: new Date().toISOString(),
      storageScope: 'private-local',
      publicDisclosure: false,
    },
  };
}

export function validateCorrection(input) {
  const errors = [];
  if (!input?.facilityId) errors.push('Select a facility candidate.');
  if (!['closed', 'wrong-role', 'authorization', 'duplicate', 'location', 'other'].includes(input?.reason)) errors.push('Choose a correction reason.');
  if ((input?.details || '').length > MAX_NOTE_LENGTH) errors.push('Details must be 500 characters or fewer.');
  return errors;
}

export function createCorrection(input, id = 'correction-' + Date.now()) {
  const errors = validateCorrection(input);
  if (errors.length) return { ok: false, errors };
  return { ok: true, correction: { id, facilityId: input.facilityId, reason: input.reason, details: String(input.details || '').trim(), status: 'pending-review', submittedAt: new Date().toISOString() } };
}

export function getFacilityRoleGuidance(role) {
  const selected = getFacilityRole(role);
  if (!selected) return 'Select a facility role to view its description.';
  return selected.description;
}

export function getSafeDataWipeReminder() {
  return 'Follow the device manufacturer’s model-specific guidance. Back up first, sign out, remove removable SIM or memory cards, use the supported reset/wipe process and ask the receiver for documented data-destruction options. Do not disassemble batteries or attempt unsafe physical destruction.';
}

export function getBatteryHandlingReminder() {
  return 'Equipment with removable or built-in batteries may have separate handling requirements. Do not puncture, crush, open, heat or dismantle a battery. Ask the receiving channel how battery-containing equipment should be accepted under the applicable rules.';
}

export function formatAuthorizationSummary(record, now = Date.now()) {
  const status = evaluateAuthorization(record, now);
  return {
    ...status,
    issuer: record?.authorization?.issuer || 'Not published',
    reference: record?.authorization?.reference || 'Not published',
    validUntil: record?.authorization?.validUntil || 'Not published',
    sourcePublisher: record?.source?.publisher || 'Not published',
    sourceUrl: record?.source?.url || '',
    sourceCheckedAt: record?.source?.checkedAt || 'Not published',
  };
}

export function sortFacilities(records, sortBy = 'name') {
  const copy = [...(records || [])];
  if (sortBy === 'region') return copy.sort((a, b) => a.region.localeCompare(b.region) || a.name.localeCompare(b.name));
  if (sortBy === 'role') return copy.sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  return copy.sort((a, b) => a.name.localeCompare(b.name));
}

export function filterFacilities(records, filters = {}) {
  const query = normalizeText(filters.query);
  return (records || []).filter((record) => {
    const text = [record.name, record.region, record.locality, ...(record.brands || [])].join(' ').toLocaleLowerCase();
    const roleMatches = !filters.role || record.role === filters.role;
    const categoryMatches = !filters.category || (record.categories || []).includes(filters.category);
    const regionMatches = !filters.region || normalizeRegion(record.region) === normalizeRegion(filters.region);
    const queryMatches = !query || text.includes(query);
    const authorization = evaluateAuthorization(record, filters.now ?? Date.now());
    const authMatches = !filters.authorization || authorization.status === filters.authorization;
    return roleMatches && categoryMatches && regionMatches && queryMatches && authMatches;
  });
}
