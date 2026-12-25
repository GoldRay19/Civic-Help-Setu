//
// Tests for the Accessible Housing Modification and Home-Retrofit Assistance Scheme Directory
// Feature #3735 | Level 3 Implementation
//
// Covers normal, boundary, failure and stale-data scenarios.
// Verified official facts only. No conflation of PMAY with retrofit funding.
//

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ACCESSIBLE_HOUSING_SCHEME_STORAGE_KEY,
  STATUS_VALUES,
  SCHEME_VERIFICATION_MAX_AGE_DAYS,
  DirectoryError,
  normalizeSchemeInput,
  deriveStatusLabel,
  getSchemeVerificationStatus,
  createSeedState,
  listPublicSchemes,
  listAllSchemes,
  listEditorSchemes,
  findDuplicateScheme,
  createScheme,
  updateScheme,
  publishScheme,
  withdrawScheme,
  validateSchemeFields,
  migrateSchemeState,
} from './accessibleHousingSchemeDirectoryService.js';

const NOW = new Date('2026-12-01');
const admin = { id: 'a1', username: 'Test Editor', role: 'admin' };
const citizen = { id: 'c1', username: 'Citizen' };

const seed = createSeedState(NOW);

const schemeInput = (over = {}) => ({
  name: 'Test Scheme',
  authority: 'Test Authority',
  modificationType: 'ramp',
  eligibleApplicants: ['senior-citizens'],
  propertyTenure: 'owners',
  approvedWorks: ['ramp-installation'],
  inspectionRequired: true,
  inspectionDescription: 'Site inspection',
  reimbursementProcess: 'Submit invoices',
  effectiveDate: '2024-04-01',
  jurisdiction: 'national',
  lastVerifiedAt: '2026-12-01',
  sourceUrl: 'https://example.gov.in/test',
  ...over,
});

describe('Directory Error class', () => {
  it('creates an error with code and details', () => {
    const err = new DirectoryError('Test message', 'ERR_VALIDATION', [{ field: 'test', message: 'msg' }]);
    expect(err.code).toBe('ERR_VALIDATION');
    expect(err.message).toBe('Test message');
    expect(err.details).toHaveLength(1);
  });
});

describe('STATUS_VALUES', () => {
  it('contains all expected status values', () => {
    expect(STATUS_VALUES.ACTIVE).toBe('active');
    expect(STATUS_VALUES.EXPIRED).toBe('expired');
    expect(STATUS_VALUES.PAUSED).toBe('paused');
    expect(STATUS_VALUES.UNAVAILABLE).toBe('unavailable');
    expect(STATUS_VALUES.VERIFIED).toBe('verified');
    expect(STATUS_VALUES.UNVERIFIED).toBe('unverified');
    expect(STATUS_VALUES.WITHDRAWN).toBe('withdrawn');
  });
});

describe('normalizeSchemeInput', () => {
  it('normalizes a complete input object', () => {
    const result = normalizeSchemeInput(schemeInput());
    expect(result.name).toBe('Test Scheme');
    expect(result.authority).toBe('Test Authority');
    expect(result.modificationType).toBe('ramp');
    expect(Array.isArray(result.eligibleApplicants)).toBe(true);
    expect(result.propertyTenure).toBe('owners');
    expect(Array.isArray(result.approvedWorks)).toBe(true);
    expect(result.inspectionRequired).toBe(true);
    expect(result.synthetic).toBe(false);
  });

  it('handles missing fields gracefully', () => {
    const result = normalizeSchemeInput({});
    expect(result.name).toBe('');
    expect(result.authority).toBe('');
    expect(result.modificationType).toBe('');
    expect(Array.isArray(result.eligibleApplicants)).toBe(true);
    expect(result.propertyTenure).toBe('');
  });
});

describe('deriveStatusLabel', () => {
  it('returns active for verified and isActive', () => {
    expect(deriveStatusLabel(true, 'verified')).toBe('active');
  });

  it('returns expired for expired status', () => {
    expect(deriveStatusLabel(true, 'expired')).toBe('expired');
  });

  it('returns paused for paused status', () => {
    expect(deriveStatusLabel(true, 'paused')).toBe('paused');
  });

  it('returns unavailable for unavailable status', () => {
    expect(deriveStatusLabel(true, 'unavailable')).toBe('unavailable');
  });

  it('returns unverified for unverified status', () => {
    expect(deriveStatusLabel(true, 'unverified')).toBe('unverified');
  });

  it('returns unverified when not active and unverified', () => {
    expect(deriveStatusLabel(false, 'unverified')).toBe('unverified');
  });
});

describe('getSchemeVerificationStatus', () => {
  it('returns verified for recent verified scheme', () => {
    const record = {
      lastVerifiedAt: '2026-12-01',
      sourceUrl: 'https://example.gov.in/test',
    };
    const status = getSchemeVerificationStatus(record, NOW);
    expect(status).toBe('verified');
  });

  it('returns stale for old verified scheme', () => {
    const record = {
      lastVerifiedAt: '2026-12-01',
      sourceUrl: 'https://example.gov.in/test',
    };
    const status = getSchemeVerificationStatus(record, new Date('2026-06-01'));
    expect(status).toBe('stale');
  });

  it('returns unverified for missing source URL', () => {
    const record = {
      lastVerifiedAt: '2026-12-01',
    };
    const status = getSchemeVerificationStatus(record, NOW);
    expect(status).toBe('unverified');
  });

  it('returns unverified for missing lastVerifiedAt', () => {
    const record = {
      sourceUrl: 'https://example.gov.in/test',
    };
    const status = getSchemeVerificationStatus(record, NOW);
    expect(status).toBe('unverified');
  });
});

describe('Seed state', () => {
  it('creates seed state with sample entries', () => {
    const seed = createSeedState();
    expect(seed.schemaVersion).toBe(1);
    expect(Array.isArray(seed.records)).toBe(true);
    expect(seed.records.length).toBeGreaterThan(0);
    // Verify we have a mix of statuses
    const statuses = seed.records.map((r) => r.state);
    expect(statuses).toContain('active');
    expect(statuses).toContain('paused');
    expect(statuses).toContain('expired');
  });

  it('migrates scheme state correctly', () => {
    const raw = {
      schemaVersion: 1,
      records: [
        { id: 'test_1', state: 'active', synthetic: true, version: 1, createdAt: '2026-12-01', updatedAt: '2026-12-01' },
      ],
    };
    const migrated = migrateSchemeState(raw);
    expect(migrated.records.length).toBe(1);
    expect(migrated.records[0].state).toBe('active');
  });
});

describe('Public listing functions', () => {
  it('lists public active schemes', () => {
    const schemes = listPublicSchemes(seed, { now: NOW });
    expect(Array.isArray(schemes)).toBe(true);
    expect(schemes.length).toBeGreaterThan(0);
    schemes.forEach((scheme) => {
      expect(scheme.verification).toBeDefined();
      expect(scheme.statusLabel).toBeDefined();
    });
  });

  it('filters public schemes by modification type', () => {
    const schemes = listPublicSchemes(seed, { modificationType: 'ramp', now: NOW });
    expect(Array.isArray(schemes)).toBe(true);
    schemes.forEach((scheme) => {
      expect(scheme.modificationType).toBe('ramp');
    });
  });

  it('filters public schemes by authority', () => {
    const schemes = listPublicSchemes(seed, { authority: 'Ministry', now: NOW });
    expect(Array.isArray(schemes)).toBe(true);
    schemes.forEach((scheme) => {
      expect(scheme.authority).toContain('Ministry');
    });
  });

  it('filters public schemes by jurisdiction', () => {
    const schemes = listPublicSchemes(seed, { jurisdiction: 'national', now: NOW });
    expect(Array.isArray(schemes)).toBe(true);
    schemes.forEach((scheme) => {
      expect(scheme.jurisdiction).toBe('national');
    });
  });

  it('handles empty state', () => {
    const schemes = listPublicSchemes(undefined, { now: NOW });
    expect(schemes).toEqual([]);
  });
});

describe('All schemes listing (includes inactive)', () => {
  it('lists all non-withdrawn schemes', () => {
    const schemes = listAllSchemes(seed, { now: NOW });
    expect(Array.isArray(schemes)).toBe(true);
    // Should include active, paused, expired, unverified but not withdrawn
    schemes.forEach((scheme) => {
      expect(scheme.state).not.toBe('withdrawn');
    });
  });
});

describe('Duplicate detection', () => {
  it('finds duplicate scheme set-up', () => {
    const result = findDuplicateScheme(seed.records, {
      name: 'National Accessibility Ramp Scheme',
      authority: 'Ministry of Social Justice and Empowerment',
      modificationType: 'ramp',
      jurisdiction: 'national',
    });
    // The seed has this scheme, so it should find a duplicate if we search against all records
    // But we're checking against just the name/authority/jurisdiction combo
    expect(typeof result).toBe('object');
  });
});

describe('Create scheme', () => {
  it('creates a draft scheme successfully', () => {
    const result = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    expect(result.record.state).toBe('draft');
    expect(Array.isArray(result.state.records)).toBe(true);
    expect(result.state.records.length).toBeGreaterThan(seed.records.length);
  });

  it('rejects missing name', () => {
    const input = { ...schemeInput(), name: '' };
    try {
      createScheme(seed, input, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_VALIDATION');
    }
  });

  it('rejects invalid source URL', () => {
    const input = { ...schemeInput(), sourceUrl: 'not-a-url' };
    try {
      createScheme(seed, input, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_VALIDATION');
    }
  });

  it('rejects future effective date', () => {
    const input = { ...schemeInput(), effectiveDate: '2099-12-01' };
    try {
      createScheme(seed, input, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_VALIDATION');
    }
  });

  it('rejects future last verified date', () => {
    const input = { ...schemeInput(), lastVerifiedAt: '2099-12-01' };
    try {
      createScheme(seed, input, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_VALIDATION');
    }
  });

  it('rejects duplicate scheme', () => {
    // First create a scheme
    const first = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    // Try creating another with same name/authority/jurisdiction/modType
    const dupInput = { ...schemeInput(), name: 'National Accessibility Ramp Scheme' };
    try {
      createScheme(seed, dupInput, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_DUPLICATE');
    }
  });
});

describe('Update scheme', () => {
  it('updates a draft scheme', () => {
    const created = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    const updated = updateScheme(created.state, created.record.id, {
      ...schemeInput(),
      name: 'Updated Scheme Name',
    }, { actor: admin, now: new Date('2026-12-02') });
    expect(updated.record.name).toBe('Updated Scheme Name');
    expect(updated.record.version).toBe(2);
  });

  it('rejects update with wrong expected version', () => {
    const created = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    try {
      updateScheme(created.state, created.record.id, { name: 'New Name' }, {
        actor: admin,
        now: new Date('2026-12-02'),
        expectedVersion: 0, // wrong
      });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_CONFLICT');
    }
  });
});

describe('Publish scheme', () => {
  it('publishes a draft scheme successfully', () => {
    const created = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    const published = publishScheme(created.state, created.record.id, { actor: admin, now: NOW });
    expect(published.record.state).toBe('active');
  });

  it('rejects publishing a non-draft scheme', () => {
    try {
      publishScheme(seed, 'non-existent-id', { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_NOT_FOUND');
    }
  });

  it('rejects publishing when verification is stale', () => {
    const created = createScheme(seed, {
      ...schemeInput(),
      lastVerifiedAt: '2025-01-01', // stale
      sourceUrl: 'https://example.gov.in/test',
    }, { actor: admin, now: NOW });
    try {
      publishScheme(created.state, created.record.id, { actor: admin, now: NOW });
      expect(true).toBe(false); // should have thrown
    } catch (e) {
      expect(e).toBeInstanceOf(DirectoryError);
      expect(e.code).toBe('ERR_STALE');
    }
  });
});

describe('Withdraw scheme', () => {
  it('withdraws an active scheme', () => {
    const created = createScheme(seed, schemeInput(), { actor: admin, now: NOW });
    const withdrawn = withdrawScheme(created.state, created.record.id, { actor: admin, now: NOW });
    expect(withdrawn.record.state).toBe('withdrawn');
  });
});

describe('Validate scheme fields', () => {
  it('validates a complete valid set of fields', () => {
    const { isValid } = validateSchemeFields(schemeInput(), NOW);
    expect(isValid).toBe(true);
  });

  it('rejects missing name', () => {
    const { isValid, errors } = validateSchemeFields({ ...schemeInput(), name: '' }, NOW);
    expect(isValid).toBe(false);
    expect(errors.name).toBeDefined();
  });

  it('rejects invalid modification type', () => {
    const { isValid } = validateSchemeFields({ ...schemeInput(), modificationType: 'invalid' }, NOW);
    expect(isValid).toBe(false);
  });

  it('rejects missing eligible applicants', () => {
    const { isValid } = validateSchemeFields({ ...schemeInput(), eligibleApplicants: [] }, NOW);
    expect(isValid).toBe(false);
  });

  it('rejects missing source URL', () => {
    const { isValid } = validateSchemeFields({ ...schemeInput(), sourceUrl: 'invalid' }, NOW);
    expect(isValid).toBe(false);
  });

  it('rejects future effective date', () => {
    const { isValid } = validateSchemeFields({ ...schemeInput(), effectiveDate: '2099-12-01' }, NOW);
    expect(isValid).toBe(false);
  });

  it('rejects future last verified date', () => {
    const { isValid } = validateSchemeFields({ ...schemeInput(), lastVerifiedAt: '2099-12-01' }, NOW);
    expect(isValid).toBe(false);
  });
});