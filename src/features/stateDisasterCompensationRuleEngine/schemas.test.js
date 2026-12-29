import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  JURISDICTION_LEVELS,
  PROGRAMME_KINDS,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  checkJurisdictionBoundary,
  compareSemver,
  createProvenance,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
  sha256Hex,
  validateEntity,
} from './schemas.js';
import { createInitialDataset } from './dataset.js';

describe('schemas v1.0.0 (#5625)', () => {
  it('computes standard FIPS 180-4 SHA-256 vectors', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('validates real calendar dates and semver comparisons', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(compareSemver('1.10.0', '1.2.0')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.9.0', '1.0.0')).toBe(-1);
  });

  it('validates all reusable entity schemas in the initial dataset (except intentional incomplete demo)', () => {
    const ds = createInitialDataset();
    for (const auth of ds.authorities) {
      expect(validateEntity(auth).valid).toBe(true);
    }
    for (const jur of ds.jurisdictions) {
      expect(validateEntity(jur).valid).toBe(true);
    }
    for (const prog of ds.programmes) {
      expect(validateEntity(prog).valid).toBe(true);
      expect([PROGRAMME_KINDS.PROGRAMME, PROGRAMME_KINDS.FACILITY]).toContain(prog.kind);
    }
    for (const ep of ds.effectivePeriods) {
      expect(validateEntity(ep).valid).toBe(true);
    }
    for (const doc of ds.documents) {
      if (doc.id === 'doc-missing-prov-demo') {
        expect(validateEntity(doc).valid).toBe(false);
      } else {
        expect(validateEntity(doc).valid).toBe(true);
      }
    }
    for (const ar of ds.appealRoutes) {
      expect(validateEntity(ar).valid).toBe(true);
    }
    for (const st of ds.statuses) {
      if (st.id === 'st-missing-prov-demo') {
        expect(validateEntity(st).valid).toBe(false);
      } else {
        expect(validateEntity(st).valid).toBe(true);
      }
    }
    for (const rv of ds.ruleVersions) {
      if (rv.id === 'rule-missing-prov-demo') {
        expect(validateEntity(rv).valid).toBe(false);
      } else {
        expect(validateEntity(rv).valid).toBe(true);
      }
    }
  });

  it('rejects HTTP URLs, non-official domains, timestamp inversion, and forbidden PII/out-of-scope fields', () => {
    const badAuth = sealRecord({
      id: 'auth-bad',
      entityType: ENTITY_TYPES.AUTHORITY,
      name: 'Unofficial Blog',
      jurisdictionLevel: JURISDICTION_LEVELS.STATE,
      officialPortalUrl: 'http://example.com/',
      aadhaar: '123456789012',
      entitlementDecision: 'eligible',
      provenance: createProvenance({
        sourceName: 'Blog',
        sourceUrl: 'https://unofficial-blog.example/order',
        referenceNumber: 'X-1',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T00:00:00Z',
        lastVerifiedDate: '2026-12-10',
        documentVersion: '1.0.0',
        retrievalStatus: RETRIEVAL_STATUSES.AVAILABLE,
      }),
    });
    const res = validateEntity(badAuth);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('aadhaar'))).toBe(true);
    expect(res.errors.some((e) => e.includes('entitlementDecision'))).toBe(true);
    expect(res.errors.some((e) => e.includes('.gov.in'))).toBe(true);
    expect(res.errors.some((e) => e.includes('retrievedAt cannot precede'))).toBe(true);
  });

  it('forward-migrates legacy v0.9.0 records without fabricating missing URLs or dates', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      id: 'doc-legacy-1',
      entityType: ENTITY_TYPES.DOCUMENT,
      logicalSeriesId: 'series-legacy-1',
      documentType: 'government_order',
      title: 'Legacy Notice',
      referenceNumber: 'LEG-01',
      authorityId: 'auth-mha-dm',
      jurisdictionId: 'jur-in',
      programmeId: 'prog-sdrf-immediate',
      effectivePeriodId: 'ep-mha-2024-open',
      sourceName: 'MHA Archive',
      sourceUrl: '',
      publishedDate: '',
      fetchedAt: '',
      verifiedDate: '',
      version: '0.9.0',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.migrated).toBe(true);
    expect(migrated.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.record.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(migrated.record.provenance.sourceUrl).toBe('');
    expect(migrated.record.provenance.lastVerifiedDate).toBe('');
  });

  it('checks hierarchical jurisdiction boundaries', () => {
    const ds = createInitialDataset();
    const jurMap = new Map(ds.jurisdictions.map((j) => [j.id, j]));
    const mha = ds.authorities.find((a) => a.id === 'auth-mha-dm');
    const odisha = ds.authorities.find((a) => a.id === 'auth-od-rdm');
    const puri = jurMap.get('jur-in-od-puri');
    const varanasi = jurMap.get('jur-in-up-vns');

    expect(checkJurisdictionBoundary(mha, varanasi, jurMap).aligned).toBe(true);
    expect(checkJurisdictionBoundary(odisha, puri, jurMap).aligned).toBe(true);
    expect(checkJurisdictionBoundary(odisha, varanasi, jurMap).aligned).toBe(false);
  });
});
