import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  SCHEMA_VERSION,
  assertNoForbiddenDecisionClaims,
  checkJurisdictionBoundary,
  compareSemver,
  computeRecordHash,
  createProvenance,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
} from './schemas.js';

describe('schemas: normalization, versioning, jurisdiction boundaries & out-of-scope guards (#5601)', () => {
  it('computes deterministic SHA-256 content hashes independent of key order and archivedHistory', () => {
    const recA = {
      id: 'work-1',
      entityType: ENTITY_TYPES.SANCTIONED_WORK,
      sanctionedAmountInr: 1500000,
      provenance: createProvenance({
        sourceName: 'State Portal',
        sourceUrl: 'https://education.maharashtra.gov.in/',
        lastVerifiedDate: '2026-12-15',
      }),
      archivedHistory: [],
    };
    const recB = {
      archivedHistory: [{ id: 'old-v0' }],
      provenance: createProvenance({
        lastVerifiedDate: '2026-12-15',
        sourceUrl: 'https://education.maharashtra.gov.in/',
        sourceName: 'State Portal',
      }),
      sanctionedAmountInr: 1500000,
      entityType: ENTITY_TYPES.SANCTIONED_WORK,
      id: 'work-1',
    };

    expect(computeRecordHash(recA)).toBe(computeRecordHash(recB));
    expect(sealRecord(recA).provenance.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('migrates legacy 0.9.0 records to 1.0.0 without fabricating missing financial values', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      id: 'work-legacy-01',
      entityType: ENTITY_TYPES.SANCTIONED_WORK,
      sourceName: 'OSEPA Portal',
      sourceUrl: 'https://osepa.odisha.gov.in/',
      publishedAt: '2026-04-01',
      lastVerifiedDate: '2026-12-01',
      sanctionedAmountInr: 1200000,
      releasedAmountInr: null,
    };
    const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(legacy);
    expect(migrated).toBe(true);
    expect(fromVersion).toBe('0.9.0');
    expect(toVersion).toBe(SCHEMA_VERSION);
    expect(record.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(record.releasedAmountInr).toBeNull();
    expect(record.provenance.sourceUrl).toBe('https://osepa.odisha.gov.in/');
  });

  it('validates jurisdiction boundaries across district, statewide, cross-state, and cross-district cases', () => {
    const puneSchoolJur = {
      stateCode: 'MH',
      district: 'Pune',
      jurisdictionKey: 'mh/pune/haveli_block',
    };
    const puneDistrictAuth = {
      stateCode: 'MH',
      district: 'Pune',
      jurisdictionScope: 'district',
      coveredDistricts: ['Pune'],
    };
    const stateAuth = {
      stateCode: 'MH',
      district: 'Statewide',
      jurisdictionScope: 'state',
    };
    const karnatakaAuth = {
      stateCode: 'KA',
      district: 'Kolar',
      jurisdictionScope: 'district',
    };
    const nagpurAuth = {
      stateCode: 'MH',
      district: 'Nagpur',
      jurisdictionScope: 'district',
      coveredDistricts: ['Nagpur'],
    };

    expect(
      checkJurisdictionBoundary({ schoolJurisdiction: puneSchoolJur, authority: puneDistrictAuth })
        .withinBoundary,
    ).toBe(true);
    expect(
      checkJurisdictionBoundary({ schoolJurisdiction: puneSchoolJur, authority: stateAuth })
        .withinBoundary,
    ).toBe(true);

    const crossState = checkJurisdictionBoundary({
      schoolJurisdiction: puneSchoolJur,
      authority: karnatakaAuth,
    });
    expect(crossState.withinBoundary).toBe(false);
    expect(crossState.boundaryStatus).toBe('cross_state_authority_mismatch');

    const crossDistrict = checkJurisdictionBoundary({
      schoolJurisdiction: puneSchoolJur,
      authority: nagpurAuth,
    });
    expect(crossDistrict.withinBoundary).toBe(false);
    expect(crossDistrict.boundaryStatus).toBe('cross_district_authority_mismatch');

    const authorizedInterDistrict = checkJurisdictionBoundary({
      schoolJurisdiction: puneSchoolJur,
      authority: nagpurAuth,
      authorizedCrossDistrictTransfer: true,
    });
    expect(authorizedInterDistrict.withinBoundary).toBe(true);
    expect(authorizedInterDistrict.boundaryStatus).toBe('authorized_inter_district');
  });

  it('rejects forbidden out-of-scope decision keys and endorsement patterns', () => {
    expect(() =>
      assertNoForbiddenDecisionClaims({ legalDetermination: 'guilty' }),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenDecisionClaims({ note: 'This report is officially endorsed by Ministry.' }),
    ).toThrow(/Out-of-scope claim pattern/);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
  });
});
