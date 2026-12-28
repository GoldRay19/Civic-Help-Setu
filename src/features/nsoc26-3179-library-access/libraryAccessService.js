export const LIBRARY_WORKSPACE_KEY = 'civic-help-setu.library-service-guide.v1';

export const ACCESSIBLE_FORMATS = Object.freeze([
  { value: 'large-print', label: 'Large-print edition' },
  { value: 'braille', label: 'Braille' },
  { value: 'daisy-audio', label: 'DAISY / accessible audio' },
  { value: 'audiobook', label: 'Audiobook' },
  { value: 'ebook-accessible', label: 'Accessible e-book' },
  { value: 'screen-reader', label: 'Screen-reader compatible digital copy' },
  { value: 'easy-read', label: 'Easy-read / simplified format' },
  { value: 'other', label: 'Other accessible format' },
]);

export const MEMBERSHIP_TYPES = Object.freeze([
  { value: 'adult', label: 'Adult membership' },
  { value: 'child', label: 'Child / student membership' },
  { value: 'senior', label: 'Senior membership' },
  { value: 'institutional', label: 'Institutional membership' },
  { value: 'accessible-services', label: 'Accessible-services membership / support' },
  { value: 'unknown', label: 'Not published / ask library' },
]);

export function normalizeLibraryText(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateLibrarySource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Library authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Last-checked date is required.');
  return errors;
}

export function getCatalogueFreshness(record, now = Date.now()) {
  if (!record?.catalogueCheckedAt || !record?.source?.url) return { status: 'unknown', label: 'Availability not confirmed', detail: 'No current catalogue record is linked.' };
  const checked = Date.parse(record.catalogueCheckedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Catalogue timestamp invalid', detail: 'Check the catalogue timestamp.' };
  if (now - checked > 24 * 60 * 60 * 1000) return { status: 'stale', label: 'Catalogue record may be stale', detail: 'Availability can change. Confirm with the library before travelling.' };
  if (record.availability === 'available') return { status: 'available', label: 'Catalogue lists as available', detail: 'This is a recent catalogue snapshot, not a hold or reservation.' };
  if (record.availability === 'unavailable') return { status: 'unavailable', label: 'Catalogue lists as unavailable', detail: 'Ask the library about holds, inter-library loans or a future request.' };
  return { status: 'unknown', label: 'Availability not confirmed', detail: 'The catalogue does not provide a clear availability status.' };
}

export function evaluateMembershipRule(rule, now = Date.now()) {
  if (!rule) return { status: 'unknown', label: 'Membership rule not published', detail: 'No library-authority membership record is available.' };
  const errors = validateLibrarySource(rule.source);
  if (errors.length || !rule.membershipType || !rule.renewalRule) return { status: 'incomplete', label: 'Membership information incomplete', detail: 'Membership category, renewal rule and current official source are required.' };
  const checked = Date.parse(rule.source.checkedAt);
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Membership information needs rechecking', detail: 'Reconfirm fees, proof and renewal rules with the library authority.' };
  return { status: 'current', label: 'Source-backed membership information entered', detail: 'Confirm eligibility and required proof with the issuing library.' };
}

export function validateCatalogueRecord(input) {
  const errors = [];
  if (!input?.libraryId) errors.push('Choose a library authority.');
  if (!input?.title?.trim() || input.title.length > 180) errors.push('Title is required and must be 180 characters or fewer.');
  if (!input?.format || !ACCESSIBLE_FORMATS.some((item) => item.value === input.format)) errors.push('Choose a supported format.');
  if (!['available', 'unavailable', 'unknown'].includes(input?.availability)) errors.push('Choose an availability state.');
  if (!input?.catalogueCheckedAt || !Number.isFinite(Date.parse(input.catalogueCheckedAt))) errors.push('Catalogue check date is required.');
  if (input?.source) errors.push(...validateLibrarySource(input.source));
  return [...new Set(errors)];
}

export function createCatalogueRecord(input, id = 'library-item-' + Date.now()) {
  const errors = validateCatalogueRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      libraryId: input.libraryId,
      title: input.title.trim(),
      author: String(input.author || '').trim().slice(0, 120),
      format: input.format,
      availability: input.availability,
      catalogueCheckedAt: input.catalogueCheckedAt,
      source: input.source ? { ...input.source } : null,
      recordOrigin: 'community-entered',
      reviewState: 'pending-review',
    },
  };
}

export function filterCatalogue(records, filters = {}) {
  const query = normalizeLibraryText(filters.query);
  return (records || []).filter((record) => {
    const text = [record.title, record.author, record.libraryName].join(' ').toLocaleLowerCase();
    return (!query || text.includes(query))
      && (!filters.format || record.format === filters.format)
      && (!filters.availability || record.availability === filters.availability);
  });
}

export function createTitleRequestDraft(input) {
  if (!input?.title?.trim()) return { ok: false, error: 'Enter a title or subject to ask the library about.' };
  if (input.title.length > 180) return { ok: false, error: 'Keep the title or subject within 180 characters.' };
  if (!input?.libraryId) return { ok: false, error: 'Choose the library authority.' };
  return {
    ok: true,
    draft: {
      libraryId: input.libraryId,
      title: input.title.trim(),
      preferredFormat: input.preferredFormat || 'unknown',
      question: String(input.question || '').trim().slice(0, 300),
      generatedAt: new Date().toISOString(),
      privacy: 'not-saved-not-submitted',
    },
  };
}

export function createCatalogueCorrection(input, id = 'library-correction-' + Date.now()) {
  if (!input?.catalogueRecordId) return { ok: false, error: 'Choose a catalogue record.' };
  if (!['wrong-format', 'wrong-availability', 'duplicate', 'missing-record', 'other'].includes(input.reason)) return { ok: false, error: 'Choose a correction category.' };
  if ((input.details || '').length > 300) return { ok: false, error: 'Keep correction details within 300 characters.' };
  return { ok: true, correction: { id, catalogueRecordId: input.catalogueRecordId, reason: input.reason, details: String(input.details || '').trim(), status: 'pending-review', createdAt: new Date().toISOString() } };
}

export function buildLibraryVisitChecklist() {
  return [
    'Check the library authority, branch opening hours and membership desk location.',
    'Confirm membership category, required proof, fees and renewal period from the official source.',
    'Ask whether the requested accessible format is held at this branch or can be requested from another library.',
    'Confirm borrowing period, renewal limits, reservation and overdue procedures.',
    'Ask for the official process to request a new title or an accessible format.',
    'Keep your membership credentials private and do not share another reader’s borrowing details.',
  ];
}

export function readLibraryWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(LIBRARY_WORKSPACE_KEY) || '{}');
    return {
      libraries: Array.isArray(value.libraries) ? value.libraries : [],
      catalogue: Array.isArray(value.catalogue) ? value.catalogue : [],
      corrections: Array.isArray(value.corrections) ? value.corrections : [],
    };
  } catch {
    return { libraries: [], catalogue: [], corrections: [], error: 'Saved library workspace could not be read.' };
  }
}

export function writeLibraryWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(LIBRARY_WORKSPACE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy your visit checklist before leaving.' };
  }
}

export function validateLibraryRecord(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.length > 120) errors.push('Library name is required and must be 120 characters or fewer.');
  if (!input?.authority?.trim()) errors.push('Library authority is required.');
  if (!input?.locality?.trim()) errors.push('City or district is required.');
  if (!input?.membershipType || !['adult', 'child', 'senior', 'institutional', 'accessible-services', 'unknown'].includes(input.membershipType)) errors.push('Choose a membership category.');
  if (!input?.renewalRule?.trim()) errors.push('Renewal information is required; use “not published” if unavailable.');
  if (input?.source) errors.push(...validateLibrarySource(input.source));
  return [...new Set(errors)];
}

export function createLibraryRecord(input, id = 'library-' + Date.now()) {
  const errors = validateLibraryRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    library: {
      id,
      name: input.name.trim(),
      authority: input.authority.trim(),
      locality: input.locality.trim(),
      membershipType: input.membershipType,
      proof: String(input.proof || '').trim().slice(0, 300),
      fee: String(input.fee || '').trim().slice(0, 100),
      renewalRule: input.renewalRule.trim().slice(0, 300),
      accessibleServices: [...new Set(input.accessibleServices || [])],
      source: input.source ? { ...input.source } : null,
      recordOrigin: 'community-entered',
      reviewState: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}
