export const LIBRARY_SOURCE_CHECKED_AT = '2026-12-28';
export const CATALOGUE_FRESHNESS_DAYS = 30;

export const ACCESSIBLE_FORMATS = Object.freeze([
  { id: 'braille', label: 'Braille', description: 'Embossed or refreshable Braille; confirm language, volume and script.' },
  { id: 'large-print', label: 'Large print', description: 'Enlarged print edition; confirm font size and physical availability.' },
  { id: 'daisy-audio', label: 'DAISY audio', description: 'Structured digital talking book; access may be restricted to eligible members.' },
  { id: 'daisy-full-text', label: 'DAISY full text', description: 'Synchronized text and audio where provided.' },
  { id: 'epub', label: 'EPUB', description: 'Reflowable digital book; confirm accessibility and DRM restrictions.' },
  { id: 'etext', label: 'Accessible e-text', description: 'Text format designed for assistive technology.' },
  { id: 'html', label: 'HTML', description: 'Accessible web text format.' },
  { id: 'brf', label: 'BRF / Braille-ready file', description: 'Braille-ready digital file; download rights may be restricted.' },
  { id: 'audio', label: 'Audio book', description: 'Recorded narration; confirm catalogue edition and permitted use.' },
  { id: 'standard-print', label: 'Standard print', description: 'Physical print edition.' },
]);

export const LIBRARY_SERVICE_SOURCES = Object.freeze([
  {
    id: 'nccl-library',
    name: 'National Centre for Children’s Literature (NCCL) Library',
    authority: 'National Book Trust, India',
    category: 'government-specialist-library',
    sourceUrl: 'https://www.nbtindia.gov.in/scheme__34__grant-in-aid.nbt/home__96__library-cum-documentation-centre-nccl-library-.nbt',
    rulesUrl: 'https://www.nbtindia.gov.in/writereaddata/attachment/wednesday-october-15-202512-14-04-pmnccl-library-rules-regulation.pdf',
    catalogueUrl: '',
    sourceCheckedAt: '2025-10-27',
    summary: 'Specialist library for children’s literature. Its published membership information is limited to Delhi and specified NCR residents for lifetime membership.',
    membership: [
      {
        id: 'lifetime',
        label: 'Lifetime membership',
        eligibility: 'Persons interested in children’s literature residing in Delhi or the specified NCR locations (Gurgaon, Faridabad, Ghaziabad and Noida).',
        proof: ['Completed membership form', 'Two passport-size photographs', 'Residence proof', 'Identity proof'],
        fee: 100,
        deposit: 500,
        duration: 'Lifetime membership',
        borrowing: 'Books may be borrowed by eligible members under the current library rules.',
        sourceNote: 'Published one-time registration fee ₹100 and refundable security deposit ₹500; confirm the current amount with NCCL before visiting.',
      },
      {
        id: 'temporary',
        label: 'Temporary membership',
        eligibility: 'Outstation experts, research scholars and ex-servicemen, subject to NCCL approval.',
        proof: ['Valid identity proof', 'Passport-size photograph'],
        fee: 0,
        deposit: 0,
        duration: '15 days',
        borrowing: 'Temporary members are not issued books.',
        sourceNote: 'Published as free of charge; no borrowing rights stated for temporary membership.',
      },
    ],
    serviceRules: [
      'Membership enrolment is published as Monday to Friday, 10:00 a.m. to 5:00 p.m.; confirm current opening hours and holiday closures before travel.',
      'The library states that postal membership is not available.',
      'The library asks members to notify it of address or mobile-number changes; do not enter those details into this guide.',
      'The library provides an online public access catalogue (OPAC) link through its official page; check title and account status there.',
    ],
  },
  {
    id: 'niepvd-national-accessible-library',
    name: 'National Accessible Library',
    authority: 'National Institute for the Empowerment of Persons with Visual Disabilities (NIEPVD)',
    category: 'government-accessible-library',
    sourceUrl: 'https://niepvd.nic.in/national-accessible-library/',
    rulesUrl: 'https://niepvd.nic.in/national-accessible-library/',
    catalogueUrl: '',
    sourceCheckedAt: LIBRARY_SOURCE_CHECKED_AT,
    summary: 'Accessible collection with print, Braille and talking-book sections and extension / circulation services. Confirm current enrolment and issue terms directly.',
    membership: [],
    serviceRules: [
      'The official page describes print, Braille and talking-book collections and extension-library services.',
      'The page does not publish a complete current membership fee / proof schedule in the retrieved information; contact the library for current enrolment terms.',
      'Do not infer availability of a specific title from collection-size statistics.',
    ],
  },
  {
    id: 'sugamya-pustakalaya',
    name: 'Sugamya Pustakalaya',
    authority: 'DAISY Forum of India and partner organizations',
    category: 'accessible-digital-library',
    sourceUrl: 'https://sugamyapustakalaya.org.in/',
    rulesUrl: 'https://sugamyapustakalaya.org.in/faqLink.action',
    catalogueUrl: 'https://sugamyapustakalaya.org.in/',
    sourceCheckedAt: LIBRARY_SOURCE_CHECKED_AT,
    summary: 'Accessible digital-library aggregator for eligible persons with print disabilities, with formats such as DAISY, EPUB, Word, HTML, BRF, text and RTF.',
    membership: [],
    serviceRules: [
      'The FAQ states that eligible readers may need to provide a disability certificate for membership validation.',
      'Access and download privileges are subject to the library’s eligibility and member-organization process.',
      'Downloaded accessible books are subject to use restrictions; do not share or redistribute them.',
      'The catalogue can be searched by the public, but download access is restricted to eligible users.',
    ],
  },
]);

export const MEMBERSHIP_PREPARATION_CHECKLIST = Object.freeze([
  'Identify the library authority and confirm that its membership area includes your residence / institution.',
  'Read the current official membership rules, membership category, borrowing rights, renewal cycle and security-deposit conditions.',
  'Prepare only the proof documents explicitly requested by that library; do not upload identity or disability documents to this guide.',
  'Confirm current fee, deposit, payment method, refund conditions and whether the amount has changed since the published page was updated.',
  'Ask whether the membership is in-person, online, temporary, institutional or accessible-library membership.',
  'Confirm book-loan count, loan period, renewal limits, reservation rules, overdue charges and holiday closures before applying.',
]);

export const BORROWING_AND_RENEWAL_GUIDANCE = Object.freeze([
  'Check the due date and renewal eligibility in the library’s official OPAC or member account.',
  'Renew before the due date through the channel the library publishes; some libraries restrict renewal when another reader has reserved the item.',
  'Ask whether renewals are allowed by portal, email, phone or at the circulation desk.',
  'Return or renew accessible-format items using the library’s specific instructions; digital downloads may have access and licence restrictions.',
  'If a title is overdue, contact the library to confirm the current fine, grace period and membership-block policy.',
  'Do not rely on a general national rule for borrowing limits or overdue charges; each authority publishes its own conditions.',
]);

export const ACCESSIBLE_CATALOGUE_GUIDANCE = Object.freeze([
  'Use the library’s own OPAC or official accessible-library catalogue to search the exact title, author, edition and language.',
  'Treat an accessible format as available only when the official catalogue explicitly identifies that format and current status.',
  'A format label in a general catalogue does not confirm that the specific edition is downloadable, borrowable or currently in stock.',
  'Check whether access is limited to eligible members and whether the item is loaned, streamed, downloaded or in-library use only.',
  'Confirm that the format works with the reader’s assistive technology and preferred language before submitting a request.',
]);

export function normaliseLibraryText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function getLibraryAuthority(libraryId) {
  return LIBRARY_SERVICE_SOURCES.find((library) => library.id === libraryId) || null;
}

export function getMembershipOptions(libraryId) {
  return getLibraryAuthority(libraryId)?.membership || [];
}

export function getMembershipFeeLabel(option) {
  if (!option) return 'Confirm fee with the library.';
  if (option.fee === 0 && option.deposit === 0) return 'Published as free of charge';
  const parts = [];
  parts.push('Registration fee ₹' + Number(option.fee).toLocaleString('en-IN'));
  if (option.deposit > 0) parts.push('refundable deposit ₹' + Number(option.deposit).toLocaleString('en-IN'));
  return parts.join(' · ');
}

function validIsoDate(value) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getCatalogueFreshness(record, today = new Date().toISOString().slice(0, 10)) {
  if (!record?.lastVerifiedAt || !/^\d{4}-\d{2}-\d{2}$/.test(record.lastVerifiedAt)) {
    return { status: 'unknown', label: 'Catalogue check date unavailable' };
  }
  const checked = Date.parse(record.lastVerifiedAt + 'T00:00:00Z');
  const current = Date.parse(today + 'T00:00:00Z');
  if (!Number.isFinite(checked) || !Number.isFinite(current) || checked > current) return { status: 'unknown', label: 'Catalogue date invalid or in the future' };
  const age = current - checked;
  if (age > CATALOGUE_FRESHNESS_DAYS * 86400000) return { status: 'stale', label: 'Catalogue record is older than 30 days — recheck availability' };
  return { status: 'recent', label: 'Recently checked source — confirm live catalogue status' };
}

export function validateCatalogueRecord(input) {
  const errors = [];
  const libraryId = normaliseLibraryText(input?.libraryId);
  const library = getLibraryAuthority(libraryId);
  const title = normaliseLibraryText(input?.title);
  const author = normaliseLibraryText(input?.author);
  const language = normaliseLibraryText(input?.language);
  const sourceUrl = normaliseLibraryText(input?.sourceUrl);
  const lastVerifiedAt = normaliseLibraryText(input?.lastVerifiedAt);
  const formats = Array.isArray(input?.formats) ? [...new Set(input.formats)] : [];
  const availability = normaliseLibraryText(input?.availability);
  if (!library) errors.push('Choose a supported library authority.');
  if (title.length < 1 || title.length > 180) errors.push('Title must be 1 to 180 characters.');
  if (author.length > 120) errors.push('Author field must be 120 characters or fewer.');
  if (language.length < 2 || language.length > 60) errors.push('Enter the catalogue language.');
  if (!/^https:\/\//i.test(sourceUrl)) errors.push('Provide an official HTTPS catalogue source.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastVerifiedAt) || !Number.isFinite(Date.parse(lastVerifiedAt))) errors.push('Enter a valid catalogue check date.');
  if (!formats.length || formats.some((id) => !ACCESSIBLE_FORMATS.some((item) => item.id === id))) errors.push('Select at least one known book format.');
  if (!['available', 'reserved', 'not-available', 'reference-only', 'unknown'].includes(availability)) errors.push('Choose a supported catalogue availability state.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id: normaliseLibraryText(input.id) || 'catalogue-' + Date.now(),
      libraryId,
      title,
      author,
      language,
      formats,
      availability,
      sourceUrl,
      lastVerifiedAt,
      provenance: 'User-entered official-catalogue reference; availability not live-verified by this app',
    },
  };
}

export function getCatalogueAvailabilityLabel(record, today) {
  const freshness = getCatalogueFreshness(record, today);
  if (freshness.status === 'stale') return { status: 'stale', label: 'Stale — check the library catalogue' };
  if (freshness.status === 'unknown') return { status: 'unknown', label: 'Unknown — check the library catalogue' };
  const labels = {
    available: 'Reported available in linked catalogue — reconfirm before travel',
    reserved: 'Reported reserved — check current queue',
    'not-available': 'Reported not available',
    'reference-only': 'Reported for in-library reference',
    unknown: 'Availability not confirmed',
  };
  return { status: 'recent', label: labels[record.availability] || labels.unknown };
}

export function filterCatalogue(records, filters = {}) {
  const query = normaliseLibraryText(filters.query).toLowerCase();
  const libraryId = normaliseLibraryText(filters.libraryId);
  const formatId = normaliseLibraryText(filters.formatId);
  const language = normaliseLibraryText(filters.language).toLowerCase();
  const availability = normaliseLibraryText(filters.availability);
  return (records || []).filter((record) => {
    if (libraryId && record.libraryId !== libraryId) return false;
    if (formatId && !record.formats.includes(formatId)) return false;
    if (language && record.language.toLowerCase() !== language) return false;
    if (availability && getCatalogueAvailabilityLabel(record, filters.today).status !== availability) return false;
    if (query && ![record.title, record.author, record.language].join(' ').toLowerCase().includes(query)) return false;
    return true;
  });
}

export function validateBookRequest(input) {
  const errors = [];
  const libraryId = normaliseLibraryText(input?.libraryId);
  const title = normaliseLibraryText(input?.title);
  const author = normaliseLibraryText(input?.author);
  const requestType = normaliseLibraryText(input?.requestType);
  const formatId = normaliseLibraryText(input?.formatId);
  if (!getLibraryAuthority(libraryId)) errors.push('Choose a library authority.');
  if (title.length < 1 || title.length > 180) errors.push('Enter a title up to 180 characters.');
  if (author.length > 120) errors.push('Author must be 120 characters or fewer.');
  if (!['acquisition', 'accessible-format', 'reservation', 'availability-query'].includes(requestType)) errors.push('Choose a supported request type.');
  if (formatId && !ACCESSIBLE_FORMATS.some((item) => item.id === formatId)) errors.push('Choose a supported book format.');
  return errors.length ? { ok: false, errors } : {
    ok: true,
    draft: {
      id: 'book-request-' + Date.now(),
      libraryId,
      title,
      author,
      requestType,
      formatId,
      status: 'draft-not-submitted',
      notice: 'This local draft has not been sent to the library. Use the official request / reservation channel and do not include personal reading history.',
    },
  };
}

export function validateCatalogueCorrection(input) {
  const errors = [];
  const title = normaliseLibraryText(input?.title);
  const libraryId = normaliseLibraryText(input?.libraryId);
  const issueType = normaliseLibraryText(input?.issueType);
  const sourceUrl = normaliseLibraryText(input?.sourceUrl);
  const details = normaliseLibraryText(input?.details);
  if (title.length < 1 || title.length > 180) errors.push('Enter the catalogue title.');
  if (!getLibraryAuthority(libraryId)) errors.push('Choose a library authority.');
  if (!['wrong-availability', 'wrong-format', 'duplicate', 'wrong-edition', 'broken-link', 'other'].includes(issueType)) errors.push('Choose a correction reason.');
  if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) errors.push('Use an official HTTPS source link.');
  if (details.length < 10 || details.length > 500) errors.push('Describe the correction in 10 to 500 characters.');
  return errors.length ? { ok: false, errors } : {
    ok: true,
    draft: {
      id: 'catalogue-correction-' + Date.now(),
      title,
      libraryId,
      issueType,
      sourceUrl,
      details,
      status: 'draft-not-submitted',
      notice: 'This correction draft has not been sent to the library authority.',
    },
  };
}

export function getLibraryPrivacyNotice() {
  return 'This guide does not collect membership applications, identity proof, disability certificates, borrowed titles or reading history. Book-request and correction drafts stay in page memory and are not submitted automatically.';
}

export function getMembershipVariationNotice() {
  return 'Membership eligibility, proof, fee, deposit, loan count, renewal period and overdue charges vary by library authority and may change. Only rely on a current official membership notice for the selected library.';
}

export function getAccessibleRightsNotice() {
  return 'Accessible digital books may be restricted to eligible members and must not be shared or redistributed. Check the official library licence and eligibility rules before downloading or circulating a file.';
}

export function getCatalogueLimitNotice() {
  return 'This feature does not query library catalogues live. A title or format is shown only as a user-entered, source-linked catalogue reference with a check date; stale records must be rechecked in the library’s official OPAC.';
}
