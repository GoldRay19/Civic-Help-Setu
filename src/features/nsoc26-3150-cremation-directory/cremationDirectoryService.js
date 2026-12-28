export const CREMATION_DIRECTORY_KEY = 'civic-help-setu.cremation-burial-directory.v1';

export const SERVICE_TYPES = Object.freeze([
  { value: 'cremation', label: 'Cremation service' },
  { value: 'electric-cremation', label: 'Electric cremation facility' },
  { value: 'wood-cremation', label: 'Wood-based cremation facility' },
  { value: 'burial', label: 'Burial ground' },
  { value: 'memorial', label: 'Memorial / associated service' },
  { value: 'other', label: 'Other service' },
]);

export const FACILITY_STATES = Object.freeze(['open', 'temporarily-closed', 'closed', 'unknown']);

export function normalizeFacilitySearch(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateFacilitySource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Municipal / local authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getFacilitySourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Official source not linked', detail: 'Facility details are not verified by a current local-body source.' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source verification date.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Facility source needs rechecking', detail: 'Operating arrangements and contact details may have changed.' };
  return { status: 'current', label: 'Source details entered', detail: 'Confirm current availability directly with the local authority.' };
}

export function evaluatePublishedFee(fee, selectedDate = new Date().toISOString().slice(0, 10), now = Date.now()) {
  if (!fee || !Number.isFinite(Number(fee.amount)) || !fee.currency || !fee.unit || !fee.effectiveFrom || !fee.sourceUrl || !fee.sourceCheckedAt) {
    return { status: 'unknown', label: 'Fee not verified', detail: 'No complete fee amount, unit, effective date and source are available.' };
  }
  const start = Date.parse(fee.effectiveFrom);
  const end = fee.effectiveTo ? Date.parse(fee.effectiveTo) : null;
  const checked = Date.parse(fee.sourceCheckedAt);
  if (!Number.isFinite(start) || (fee.effectiveTo && !Number.isFinite(end)) || !Number.isFinite(checked)) {
    return { status: 'invalid', label: 'Fee dates invalid', detail: 'Check the effective period and source date.' };
  }
  if (start > Date.parse(selectedDate) || (end && end < Date.parse(selectedDate))) {
    return { status: 'out-of-range', label: 'Fee not effective on selected date', detail: 'The selected date is outside the fee schedule period.' };
  }
  if (now - checked > 90 * 86400000 || checked > now + 60000) {
    return { status: 'stale', label: 'Fee schedule needs rechecking', detail: 'Reconfirm the notified fee with the issuing authority.' };
  }
  return { status: 'current', label: 'Published fee record entered', detail: 'Confirm the fee with the facility before making a payment.' };
}

export function validateFacilityRecord(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.length > 140) errors.push('Facility name is required and must be 140 characters or fewer.');
  if (!input?.address?.trim() || input.address.length > 240) errors.push('Facility address is required and must be 240 characters or fewer.');
  if (!input?.district?.trim() || input.district.length > 100) errors.push('District is required.');
  if (!input?.services?.length || input.services.some((item) => !SERVICE_TYPES.some((service) => service.value === item))) errors.push('Choose at least one service type.');
  if (!FACILITY_STATES.includes(input?.status)) errors.push('Choose a valid operating status.');
  if ((input?.officialContact || '').length > 80) errors.push('Official contact field must be 80 characters or fewer.');
  if ((input?.afterHoursContact || '').length > 80) errors.push('After-hours contact field must be 80 characters or fewer.');
  if ((input?.documents || '').length > 300) errors.push('Document guidance must be 300 characters or fewer.');
  if ((input?.accessibility || '').length > 300) errors.push('Accessibility details must be 300 characters or fewer.');
  errors.push(...validateFacilitySource(input?.source));
  return [...new Set(errors)];
}

export function createFacilityRecord(input, id = 'memorial-facility-' + Date.now()) {
  const errors = validateFacilityRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      name: input.name.trim(),
      address: input.address.trim(),
      district: input.district.trim(),
      services: [...new Set(input.services)],
      status: input.status,
      officialContact: String(input.officialContact || '').trim(),
      afterHoursContact: String(input.afterHoursContact || '').trim(),
      documents: String(input.documents || '').trim(),
      accessibility: String(input.accessibility || '').trim(),
      fees: Array.isArray(input.fees) ? input.fees : [],
      source: { ...input.source },
      origin: 'community-entered-official-source',
      reviewState: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

export function filterFacilities(records, filters = {}) {
  const query = normalizeFacilitySearch(filters.query);
  return (records || []).filter((record) => {
    const text = [record.name, record.address, record.district].join(' ').toLocaleLowerCase();
    return (!query || text.includes(query))
      && (!filters.service || record.services.includes(filters.service))
      && (!filters.status || record.status === filters.status);
  });
}

export function createFeeRecord(input) {
  if (!Number.isFinite(Number(input?.amount)) || Number(input.amount) < 0) return { ok: false, error: 'Fee amount must be zero or greater.' };
  if (!input?.currency?.trim() || !input?.unit?.trim()) return { ok: false, error: 'Fee currency and unit are required.' };
  if (!input?.effectiveFrom || !Number.isFinite(Date.parse(input.effectiveFrom))) return { ok: false, error: 'Fee effective-from date is required.' };
  if (!input?.sourceUrl || !/^https:\/\//i.test(input.sourceUrl)) return { ok: false, error: 'Fee source URL must use HTTPS.' };
  if (!input?.sourceCheckedAt || !Number.isFinite(Date.parse(input.sourceCheckedAt))) return { ok: false, error: 'Fee source last-checked date is required.' };
  return { ok: true, fee: { id: 'fee-' + Date.now(), label: String(input.label || 'Published service fee').trim(), amount: Number(input.amount), currency: input.currency.trim(), unit: input.unit.trim(), effectiveFrom: input.effectiveFrom, effectiveTo: input.effectiveTo || null, sourceUrl: input.sourceUrl, sourceCheckedAt: input.sourceCheckedAt } };
}

export function getRespectfulDocumentGuidance() {
  return 'Document requirements vary by local authority and circumstance. Ask the facility or municipal office for the current official list. This guide does not collect identity documents or details of an individual family case.';
}

export function readCremationWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(CREMATION_DIRECTORY_KEY) || '{}');
    return { facilities: Array.isArray(value.facilities) ? value.facilities : [] };
  } catch {
    return { facilities: [], error: 'Saved facility directory data could not be read.' };
  }
}

export function writeCremationWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CREMATION_DIRECTORY_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy official contact and source details before leaving.' };
  }
}
