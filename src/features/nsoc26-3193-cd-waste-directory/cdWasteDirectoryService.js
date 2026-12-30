export const CD_WASTE_STORAGE_KEY = 'civic-help-setu.cd-waste-workspace.v1';

export const CD_MATERIALS = Object.freeze([
  { value: 'concrete', label: 'Concrete and cement debris' },
  { value: 'bricks-tiles', label: 'Bricks, blocks and tiles' },
  { value: 'soil-sand', label: 'Excavated soil and sand' },
  { value: 'wood', label: 'Wood and timber' },
  { value: 'metal', label: 'Metal and reinforcement' },
  { value: 'glass', label: 'Glass' },
  { value: 'gypsum', label: 'Gypsum and plasterboard' },
  { value: 'mixed', label: 'Mixed construction debris' },
  { value: 'other', label: 'Other / confirm with authority' },
]);

export const FACILITY_STATES = Object.freeze(['open', 'temporarily-closed', 'closed', 'unknown']);
export const LEAD_STATES = Object.freeze(['community-lead', 'pending-review', 'rejected', 'verified-by-authority']);

export const CD_PERMISSION_SOURCES = Object.freeze({
  rules2025: Object.freeze({
    title: 'Environment (Construction and Demolition) Waste Management Rules, 2025 · G.S.R. 219(E)',
    url: 'https://cpcb.nic.in/uploads/hwmd/C%26D_rules_2025.pdf',
    publishedAt: '2025-04-02',
    effectiveFrom: '2026-04-01',
    lastVerifiedAt: '2026-12-30',
    jurisdiction: 'India',
  }),
  delhiMcd: Object.freeze({
    title: 'MCD feedback and complaint channels',
    url: 'https://mcdonline.nic.in/portal/feedback',
    lastVerifiedAt: '2026-07-29',
    jurisdiction: 'MCD service area, Delhi',
  }),
  delhiCircular: Object.freeze({
    title: 'MCD circular on malba complaints (historical)',
    url: 'https://mcdonline.nic.in/portal/downloadFile/circular_reg._complaints_lodged_on_mcd_311_app_230824113534834.pdf',
    lastVerifiedAt: '2026-07-29',
    jurisdiction: 'MCD service area, Delhi',
  }),
  mumbai: Object.freeze({
    title: 'MCGM debris work-permission circular (2018, historical)',
    url: 'https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/EODB%20Circulars%20%26%20Notifications/6.%20SWM%20Department/C_D_3957.pdf',
    lastVerifiedAt: '2026-07-29',
    jurisdiction: 'MCGM service area, Mumbai',
  }),
  haryana: Object.freeze({
    title: 'HSPCB district-wise C&D information',
    url: 'https://hspcb.gov.in/uploads/pages/cd21_66b5bccc7c320.pdf',
    lastVerifiedAt: '2026-07-29',
    jurisdiction: 'Rohtak and Sonipat district records',
  }),
});

export const CD_GUIDE_AREAS = Object.freeze([
  Object.freeze({ id: 'national', label: 'National rules baseline', aliases: ['india', 'national'], sourceKeys: ['rules2025'], providerStatus: 'unavailable' }),
  Object.freeze({ id: 'delhi-mcd', label: 'Delhi · Municipal Corporation of Delhi (MCD)', aliases: ['delhi', 'delhi nct', 'mcd', 'mcd area'], sourceKeys: ['delhiMcd', 'delhiCircular'], providerStatus: 'unavailable' }),
  Object.freeze({ id: 'mumbai-mcgm', label: 'Mumbai · Municipal Corporation of Greater Mumbai (MCGM)', aliases: ['mumbai', 'greater mumbai', 'mcgm', 'brihanmumbai'], sourceKeys: ['mumbai'], providerStatus: 'unavailable' }),
  Object.freeze({ id: 'rohtak', label: 'Haryana · Rohtak district records', aliases: ['rohtak', 'rohtak district'], sourceKeys: ['haryana'], providerStatus: 'unavailable' }),
  Object.freeze({ id: 'sonipat', label: 'Haryana · Sonipat district records', aliases: ['sonipat', 'sonepat', 'sonipat district'], sourceKeys: ['haryana'], providerStatus: 'unavailable' }),
  Object.freeze({ id: 'other', label: 'Other municipality or district', aliases: [], sourceKeys: ['rules2025'], providerStatus: 'unavailable' }),
]);

export const CD_ROLE_GUIDANCE = Object.freeze([
  Object.freeze({
    role: 'Residents and other waste generators',
    rule: 'Rule 9',
    summary: 'Separate C&D material streams, store waste safely, and take it to a collection point, intermediate storage facility, or hand it to an authorised agency or recycler as appropriate. Prevent litter and public nuisance, and follow local authority directions.',
  }),
  Object.freeze({
    role: 'Contractors and collection service providers',
    rule: 'Rule 10',
    summary: 'Assist the waste generator with collection, transport, storage, and dispatch to the appropriate destination. Coordinate with the authority and recycler and follow applicable CPCB, State Board, and local procedures.',
  }),
  Object.freeze({
    role: 'Bulk waste generators and project producers',
    rule: 'Rules 3 to 5 and 9',
    summary: 'The 2025 Rules define a producer as the occupier or person in charge of a project with built-up area of 20,000 m² or more. Producers have registration, waste-management-plan, and EPR duties. Confirm project applicability and current portal instructions with the local or development authority.',
  }),
  Object.freeze({
    role: 'Local and development authorities',
    rule: 'Rules 16 and 17',
    summary: 'Authorities establish collection points and processing or intermediate storage arrangements in their jurisdiction. Local charges and pickup procedures must come from the current local notice.',
  }),
]);

const normaliseServiceArea = (value) => String(value || '').normalize('NFKC').trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ');

export function getCdwGuideArea(areaId) {
  return CD_GUIDE_AREAS.find((area) => area.id === areaId) || CD_GUIDE_AREAS.find((area) => area.id === 'other');
}

export function resolveCdwServiceArea(areaId, locality) {
  const selected = getCdwGuideArea(areaId);
  const query = normaliseServiceArea(locality);
  if (!query) return { status: 'not_checked', selectedAreaId: selected.id };
  const owner = CD_GUIDE_AREAS.find((area) => area.aliases.some((alias) => normaliseServiceArea(alias) === query));
  if (!owner) return { status: 'unverified', selectedAreaId: selected.id };
  return { status: owner.id === selected.id ? 'within_selected_area' : 'outside_selected_area', selectedAreaId: selected.id, matchedAreaId: owner.id };
}

export function getCdwAreaSources(areaId) {
  const area = getCdwGuideArea(areaId);
  return area.sourceKeys.map((key) => CD_PERMISSION_SOURCES[key]).filter(Boolean);
}

export function normalizePlace(value) {
  return String(value || '').normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source?.publisher?.trim()) errors.push('Issuing authority or publisher is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.effectiveFrom || !Number.isFinite(Date.parse(source.effectiveFrom))) errors.push('Effective-from date is required.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Last-checked date is required.');
  return errors;
}

export function evaluateFee(fee, onDate = new Date().toISOString().slice(0, 10), now = Date.now()) {
  if (!fee || !fee.amount || !fee.currency || !fee.unit || !fee.source?.url || !fee.source?.effectiveFrom || !fee.source?.checkedAt) {
    return { status: 'unknown', label: 'Charge not verified', detail: 'No complete fee amount, unit, effective date and source record are available.' };
  }
  const effectiveFrom = Date.parse(fee.source.effectiveFrom);
  const checkedAt = Date.parse(fee.source.checkedAt);
  const effectiveTo = fee.source.effectiveTo ? Date.parse(fee.source.effectiveTo) : null;
  if (!Number.isFinite(effectiveFrom) || !Number.isFinite(checkedAt) || (fee.source.effectiveTo && !Number.isFinite(effectiveTo))) {
    return { status: 'invalid', label: 'Fee dates invalid', detail: 'Check the source effective dates before relying on this fee.' };
  }
  if (effectiveFrom > Date.parse(onDate) || (effectiveTo && effectiveTo < Date.parse(onDate))) {
    return { status: 'out-of-range', label: 'Fee is not effective for selected date', detail: 'The selected date is outside this fee record’s effective period.' };
  }
  if (checkedAt > now + 60000 || now - checkedAt > 90 * 86400000) {
    return { status: 'stale', label: 'Fee source needs rechecking', detail: 'The fee record was last checked more than 90 days ago or has a future check date.' };
  }
  return { status: 'current', label: 'Source-backed fee record entered', detail: 'Confirm the current amount with the issuing authority before booking.' };
}

export function evaluateFacilityState(facility, now = Date.now()) {
  if (!facility || !FACILITY_STATES.includes(facility.status)) {
    return { status: 'unknown', label: 'Facility status unknown' };
  }
  if (facility.status === 'closed' || facility.status === 'temporarily-closed') {
    return { status: facility.status, label: facility.status === 'closed' ? 'Closed' : 'Temporarily closed' };
  }
  if (facility.status === 'unknown') return { status: 'unknown', label: 'Operating status not verified' };
  const checked = Date.parse(facility.source?.checkedAt || '');
  if (!facility.source?.url || !Number.isFinite(checked) || now - checked > 90 * 86400000 || checked > now + 60000) {
    return { status: 'stale', label: 'Facility status needs rechecking' };
  }
  return { status: 'open-evidence', label: 'Open status entered with source evidence' };
}

export function validateFacility(input) {
  const errors = [];
  if (!input?.name?.trim()) errors.push('Facility name is required.');
  if (!input?.city?.trim()) errors.push('City or district is required.');
  if (!input?.address?.trim()) errors.push('Facility address or public locality is required.');
  if (!Array.isArray(input?.materials) || !input.materials.length || input.materials.some((item) => !CD_MATERIALS.some((material) => material.value === item))) errors.push('Choose at least one supported material category.');
  if (!FACILITY_STATES.includes(input?.status)) errors.push('Choose a valid facility status.');
  if (input?.source) errors.push(...validateOfficialSource(input.source));
  if ((input?.bookingInstructions || '').length > 500) errors.push('Booking instructions must be 500 characters or fewer.');
  return [...new Set(errors)];
}

export function createFacilityLead(input, id = 'cd-facility-' + Date.now()) {
  const errors = validateFacility(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      name: input.name.trim(),
      city: input.city.trim(),
      address: input.address.trim(),
      materials: [...new Set(input.materials)],
      status: input.status,
      bookingInstructions: String(input.bookingInstructions || '').trim(),
      operatingConditions: String(input.operatingConditions || '').trim().slice(0, 500),
      quantityLimit: String(input.quantityLimit || '').trim().slice(0, 120),
      fees: Array.isArray(input.fees) ? input.fees : [],
      source: input.source ? { ...input.source } : null,
      leadState: 'community-lead',
      submittedAt: new Date().toISOString(),
      origin: 'community-submitted',
    },
  };
}

export function validateFeeRecord(fee) {
  const errors = [];
  if (!Number.isFinite(Number(fee?.amount)) || Number(fee.amount) < 0) errors.push('Fee amount must be zero or greater.');
  if (!fee?.currency?.trim()) errors.push('Fee currency is required.');
  if (!fee?.unit?.trim()) errors.push('Fee unit is required (for example, per trip or per tonne).');
  errors.push(...validateOfficialSource(fee?.source));
  return [...new Set(errors)];
}

export function createBookingChecklist(materials = []) {
  const selected = new Set(materials);
  return [
    { id: 'segregate', label: 'Separate construction debris from household and municipal solid waste.', done: false },
    { id: 'sort', label: 'Sort materials by the categories accepted by the selected facility.', done: false },
    { id: 'exclude-hazardous', label: 'Keep paints, solvents, asbestos-suspect materials, chemicals and other hazardous waste out of ordinary C&D loads; ask the authority for the correct route.', done: false },
    { id: 'measure', label: 'Estimate the load volume or weight using the unit requested by the facility.', done: false },
    { id: 'booking', label: 'Confirm booking slot, vehicle access, quantity limits and any notified charges.', done: false },
    { id: 'proof', label: 'Ask for a booking acknowledgement and retain the collection / drop-off receipt.', done: false },
    ...[...selected].map((material) => ({
      id: 'material-' + material,
      label: 'Confirm acceptance of: ' + (CD_MATERIALS.find((item) => item.value === material)?.label || material),
      done: false,
    })),
  ];
}

export function validateReceipt(input) {
  const errors = [];
  if (!input?.facilityId) errors.push('Choose a facility or community lead.');
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) errors.push('Enter a valid collection or drop-off date.');
  if (!input?.reference?.trim()) errors.push('Enter the booking or receipt reference.');
  if (input.reference.length > 100) errors.push('Reference must be 100 characters or fewer.');
  if ((input?.notes || '').length > 500) errors.push('Notes must be 500 characters or fewer.');
  return errors;
}

export function createReceipt(input, id = 'cd-receipt-' + Date.now()) {
  const errors = validateReceipt(input);
  if (errors.length) return { ok: false, errors };
  return { ok: true, receipt: { id, facilityId: input.facilityId, date: new Date(input.date).toISOString(), reference: input.reference.trim(), notes: String(input.notes || '').trim(), createdAt: new Date().toISOString(), privateLocal: true } };
}

export function createDumpingReport(input, id = 'cd-dumping-report-' + Date.now()) {
  if (!input?.locality?.trim()) return { ok: false, error: 'Enter a public locality or landmark, not a private home address.' };
  if (input.locality.length > 100) return { ok: false, error: 'Keep the locality within 100 characters.' };
  if (!['roadside', 'waterbody-edge', 'vacant-land', 'other'].includes(input.locationType)) return { ok: false, error: 'Choose a public location type.' };
  if (!input.observedAt || !Number.isFinite(Date.parse(input.observedAt))) return { ok: false, error: 'Enter the observation date.' };
  return { ok: true, report: { id, locality: input.locality.trim(), locationType: input.locationType, observedAt: new Date(input.observedAt).toISOString(), details: String(input.details || '').trim().slice(0, 400), status: 'draft-for-official-reporting', createdAt: new Date().toISOString() } };
}

export function findFacilityDuplicates(records) {
  const seen = new Map();
  const duplicates = [];
  for (const record of records || []) {
    const key = [normalizePlace(record.name), normalizePlace(record.city), normalizePlace(record.address)].join('|');
    if (seen.has(key)) duplicates.push({ firstId: seen.get(key), duplicateId: record.id });
    else seen.set(key, record.id);
  }
  return duplicates;
}

export function filterFacilities(records, filters = {}) {
  const query = normalizePlace(filters.query);
  return (records || []).filter((record) => {
    const text = [record.name, record.city, record.address].join(' ').toLocaleLowerCase();
    return (!query || text.includes(query))
      && (!filters.material || record.materials.includes(filters.material))
      && (!filters.status || record.status === filters.status);
  });
}

export function readWorkspace(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(CD_WASTE_STORAGE_KEY) || '{}');
    return {
      facilities: Array.isArray(parsed.facilities) ? parsed.facilities : [],
      receipts: Array.isArray(parsed.receipts) ? parsed.receipts : [],
      checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
      dumpingReports: Array.isArray(parsed.dumpingReports) ? parsed.dumpingReports : [],
    };
  } catch {
    return { facilities: [], receipts: [], checklist: [], dumpingReports: [], storageError: 'Saved local data could not be read.' };
  }
}

export function writeWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CD_WASTE_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Export or copy your records before leaving.' };
  }
}
