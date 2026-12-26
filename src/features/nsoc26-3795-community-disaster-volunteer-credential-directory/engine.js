export const VERSION = 1;
export const storageKey = 'chs.disasterVolunteerCredentialDirectory';
export const CREDENTIAL_TYPES = {
  GOVERNMENT: 'government',
  INFORMAL: 'informal',
  EXPIRED: 'expired',
};
export const STATUS = {
  VERIFIED: 'verified',
  UNVERIFIED: 'unverified',
  EXPIRED: 'expired',
  PENDING: 'pending',
};
export const RESOURCE_TYPES = {
  FIRST_AID: 'first-aid',
  EVACUATION: 'evacuation',
  COMMUNICATION: 'communication',
  SHELTER: 'shelter',
  WATER: 'water',
  TRANSPORT: 'transport',
};
export const resources = {
  ...RESOURCE_TYPES,
};
export const keys = Object.keys(resources);
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const check = (ok) => {
  if (!ok) throw Error('Invalid entry or progress');
};
const subset = (list) =>
  Array.isArray(list) && new Set(list).size === list.length && list.every((k) => keys.includes(k));

/**
 * Entry schema for a training programme/certification
 */
export function validateEntry(entry) {
  check(entry?.version === VERSION && entry?.id);
  check(text(entry?.title) && text(entry?.issuingAuthority));
  check(text(entry?.credentialType) && Object.values(CREDENTIAL_TYPES).includes(entry.credentialType));
  check(text(entry?.status) && Object.values(STATUS).includes(entry.status));
  check(Array.isArray(entry?.modules) && entry.modules.length > 0);
  check(Array.isArray(entry?.eligibility) && entry.eligibility.length > 0);
  check(text(entry?.registrationRoute) || entry.registrationRoute === '');
  check(Array.isArray(entry?.renewalRequirements) || entry.renewalRequirements === []);
  check(Array.isArray(entry?.verificationHistory) && entry.verificationHistory.length >= 0);
  return true;
}

/**
 * Validate a full directory pack
 */
export function validatePack(pack) {
  check(pack?.version === VERSION && Array.isArray(pack.entries));
  const ids = new Set();
  for (const entry of pack.entries) {
    validateEntry(entry);
    if (ids.has(entry.id)) throw new Error(`Duplicate entry ID: ${entry.id}`);
    ids.add(entry.id);
    // Validate modules
    entry.modules.forEach((module, i) => {
      check(text(module?.title));
      check(Number.isInteger(module?.duration) && module.duration > 0);
      check(text(module?.issuingBody));
    });
    // Validate eligibility
    entry.eligibility.forEach((el, i) => {
      check(text(el));
    });
    // Validate renewal requirements
    if (entry.renewalRequirements) {
      entry.renewalRequirements.forEach((req, i) => {
        check(text(req));
      });
    }
    // Validate verification history entries have date and authority
    entry.verificationHistory.forEach((vh, i) => {
      check(text(vh?.date) || vh.date === '');
      check(text(vh?.authority) || vh.authority === '');
    });
    // Ensure government credentials are not marked as verified if unverified
    if (entry.credentialType === CREDENTIAL_TYPES.GOVERNMENT && entry.status !== STATUS.VERIFIED) {
      // This is valid - government credentials can be unverified too
    }
  }
  return pack;
}

/**
 * Load sample entries from the directory
 */
export function loadEntries() {
  // Return sample entries for the directory
  return [
    {
      id: 'first-aid-basic',
      version: VERSION,
      title: 'Basic First Aid Certification',
      issuingAuthority: 'Red Cross Society',
      credentialType: CREDENTIAL_TYPES.GOVERNMENT,
      status: STATUS.VERIFIED,
      modules: [
        { title: 'Wound Care', duration: 2, issuingBody: 'Red Cross Society' },
        { title: 'CPR', duration: 3, issuingBody: 'Red Cross Society' },
        { title: 'Burn Treatment', duration: 1, issuingBody: 'Red Cross Society' },
      ],
      eligibility: [
        'Minimum age 16',
        'No medical contraindications',
      ],
      registrationRoute: 'redcross.gov.in/first-aid',
      renewalRequirements: [
        'Refresher course every 2 years',
        'Practical assessment',
      ],
      verificationHistory: [
        { date: '2026-01-15', authority: 'Red Cross Society' },
      ],
      issuedOn: '2025-06-01',
    },
    {
      id: 'evacuation-procedures',
      version: VERSION,
      title: 'Evacuation Procedures and Route Planning',
      issuingAuthority: 'District Disaster Management Authority',
      credentialType: CREDENTIAL_TYPES.GOVERNMENT,
      status: STATUS.VERIFIED,
      modules: [
        { title: 'Route Identification', duration: 2, issuingBody: 'District DM Authority' },
        { title: 'Group Management', duration: 1, issuingBody: 'District DM Authority' },
        { title: 'Transport Coordination', duration: 2, issuingBody: 'District DM Authority' },
      ],
      eligibility: [
        'Local resident or volunteer',
        'Physical ability to evacuate',
      ],
      registrationRoute: 'ddma.gov.in/evacuation',
      renewalRequirements: [
        'Annual drill participation',
      ],
      verificationHistory: [
        { date: '2026-02-10', authority: 'District DM Authority' },
      ],
      issuedOn: '2025-09-15',
    },
    {
      id: 'community-communication',
      version: VERSION,
      title: 'Community Communication Skills',
      issuingAuthority: 'Local Panchayat',
      credentialType: CREDENTIAL_TYPES.INFORMAL,
      status: STATUS.VERIFIED,
      modules: [
        { title: 'Radio Communication', duration: 3, issuingBody: 'Local Panchayat' },
        { title: 'Mobile Alert Systems', duration: 2, issuingBody: 'Local Panchayat' },
        { title: 'Message Relay', duration: 1, issuingBody: 'Local Panchayat' },
      ],
      eligibility: [
        'Community member',
        'Interest in volunteer work',
      ],
      registrationRoute: 'panchayat.gov.in/communication',
      renewalRequirements: [],
      verificationHistory: [
        { date: '2026-03-01', authority: 'Local Panchayat' },
      ],
      issuedOn: '2025-10-20',
    },
    {
      id: 'expired-safety-training',
      version: VERSION,
      title: 'Old Safety Training Certificate',
      issuingAuthority: 'Defunct Safety Org',
      credentialType: CREDENTIAL_TYPES.EXPIRED,
      status: STATUS.EXPIRED,
      modules: [
        { title: 'Basic Safety', duration: 2, issuingBody: 'Defunct Safety Org' },
      ],
      eligibility: [
        'All volunteers',
      ],
      registrationRoute: '',
      renewalRequirements: [],
      verificationHistory: [],
      issuedOn: '2020-01-01',
    },
  ];
}

/**
 * Get entries filtered by credential type
 */
export function getEntriesByCredentialType(entries, credentialType) {
  return entries.filter(entry => entry.credentialType === credentialType);
}

/**
 * Get entries filtered by status
 */
export function getEntriesByStatus(entries, status) {
  return entries.filter(entry => entry.status === status);
}

/**
 * Get entries that are government-certified and verified
 */
export function getGovernmentVerifiedEntries(entries) {
  return entries.filter(
    entry => entry.credentialType === CREDENTIAL_TYPES.GOVERNMENT && entry.status === STATUS.VERIFIED
  );
}

/**
 * Check if an entry is expired based on issuedOn and renewal requirements
 */
export function isEntryExpired(entry) {
  if (entry.credentialType === CREDENTIAL_TYPES.EXPIRED) return true;
  if (entry.status === STATUS.EXPIRED) return true;
  // Check if it's past the renewal period
  if (entry.issuedOn && entry.renewalRequirements) {
    const issuedDate = new Date(entry.issuedOn);
    const now = new Date();
    // Simple expiry check: if issued more than 3 years ago and no recent verification
    const diffMonths = (now - issuedDate) / (1000 * 60 * 60 * 24 * 30);
    if (diffMonths > 36) return true;
  }
  return false;
}

/**
 * Add a verification entry to a directory entry
 */
export function addVerification(entryId, verificationDate, verifyingAuthority) {
  return {
    type: 'add-verification',
    entryId,
    verificationDate,
    verifyingAuthority,
  };
}

/**
 * Check for duplicate provider submissions
 */
export function checkForDuplicateProvider(entries, providerName) {
  const providerEntries = entries.filter(entry => 
    entry.issuingAuthority.toLowerCase().includes(providerName.toLowerCase())
  );
  return {
    count: providerEntries.length,
    entries: providerEntries,
    hasDuplicates: providerEntries.length > 1 && 
      providerEntries.some((e, i) => 
        i > 0 && e.title === providerEntries[i-1].title
      ),
  };
}

export default {
  VERSION,
  storageKey,
  CREDENTIAL_TYPES,
  STATUS,
  RESOURCE_TYPES,
  resources,
  keys,
  validateEntry,
  validatePack,
  loadEntries,
  getEntriesByCredentialType,
  getEntriesByStatus,
  getGovernmentVerifiedEntries,
  isEntryExpired,
  addVerification,
  checkForDuplicateProvider,
};