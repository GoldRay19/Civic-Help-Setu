import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  SCHEMA_VERSION,
  buildJurisdictionKey,
  diffRecordVersions,
  findForbiddenKeys,
  findForbiddenOutOfScopePhrases,
  isOfficialGovernmentUrl,
  isScheduleApplicableToJurisdiction,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('schemas & jurisdiction boundary rules (#5597)', () => {
  it('builds deterministic jurisdiction keys across central, state, district, and municipal levels', () => {
    expect(buildJurisdictionKey({ level: 'central', stateCode: 'IN' })).toBe('in-central');
    expect(
      buildJurisdictionKey({
        level: 'municipal',
        stateCode: 'KA',
        district: 'Bengaluru Urban',
        unit: 'BBMP',
      })
    ).toBe('ka/bengaluru-urban/bbmp');
  });

  it('enforces jurisdiction boundaries without silently crossing states or municipalities', () => {
    const centralSchedule = {
      id: 'sched-central',
      jurisdictionId: 'jur-in-central',
      inheritsToChildUnits: true,
      applicableJurisdictionIds: ['jur-in-central'],
    };
    const centralMinistry = {
      id: 'jur-in-ministry-unit',
      parentJurisdictionId: 'jur-in-central',
      adoptedScheduleIds: [],
    };
    const stateMunicipality = {
      id: 'jur-ka-blr-bbmp',
      parentJurisdictionId: null,
      adoptedScheduleIds: [],
    };
    const adoptedStateBody = {
      id: 'jur-state-adopted',
      parentJurisdictionId: null,
      adoptedScheduleIds: ['sched-central'],
    };

    expect(isScheduleApplicableToJurisdiction(centralSchedule, centralMinistry)).toEqual({
      applicable: true,
      reason: 'parent_department_inheritance',
    });
    expect(isScheduleApplicableToJurisdiction(centralSchedule, stateMunicipality)).toEqual({
      applicable: false,
      reason: 'jurisdiction_boundary_mismatch',
    });
    expect(isScheduleApplicableToJurisdiction(centralSchedule, adoptedStateBody)).toEqual({
      applicable: true,
      reason: 'explicit_adoption_order',
    });
  });

  it('migrates legacy v0.9.0 records while keeping proposed and completed disposal distinct and unknown schedules unguessed', () => {
    const legacyProposed = migrateRecordToCurrentVersion({
      id: 'dn-leg-prop',
      schemaVersion: '0.9.0',
      entityType: 'destruction_notice',
      layer: 'official',
      disposalStatus: 'scheduled',
      sourceName: 'State Gazette',
      sourceUrl: 'https://darpg.gov.in/notice',
      publishedAt: '2025-01-01',
      retrievedAt: '2025-01-02',
      reviewedAt: '2025-01-02',
    });
    expect(legacyProposed.schemaVersion).toBe(SCHEMA_VERSION);
    expect(legacyProposed.disposalStage).toBe('proposed');
    expect(legacyProposed.disposalStatus).toBeUndefined();

    const legacyCompleted = migrateRecordToCurrentVersion({
      id: 'dn-leg-done',
      schemaVersion: '0.9.0',
      entityType: 'destruction_notice',
      layer: 'official',
      disposalStatus: 'destroyed',
      sourceName: 'State Gazette',
      sourceUrl: 'https://darpg.gov.in/cert',
      publishedAt: '2025-01-01',
      retrievedAt: '2025-01-02',
      reviewedAt: '2025-01-02',
    });
    expect(legacyCompleted.disposalStage).toBe('completed');

    const legacyUnknownSchedule = migrateRecordToCurrentVersion({
      id: 'sched-leg-unknown',
      schemaVersion: '0.9.0',
      entityType: 'retention_schedule',
      layer: 'public_submission',
      retentionYears: null,
      sourceName: 'Community Tip',
      publishedAt: '2025-01-01',
      retrievedAt: '2025-01-02',
      reviewedAt: '2025-01-02',
    });
    expect(legacyUnknownSchedule.dataLayer).toBe(DATA_LAYERS.COMMUNITY);
    expect(legacyUnknownSchedule.scheduleStatus).toBe('unknown');
    expect(legacyUnknownSchedule.retentionYears).toBeNull();
  });

  it('computes field-level diffs across schedule versions including nested provenance', () => {
    const v1 = {
      retentionYears: 5,
      effectiveFrom: '2019-05-01',
      provenance: { documentVersion: '1.0.0', lastVerifiedDate: '2019-05-15' },
    };
    const v2 = {
      retentionYears: 10,
      effectiveFrom: '2022-07-01',
      provenance: { documentVersion: '2.0.0', lastVerifiedDate: '2022-07-10' },
    };
    const diffs = diffRecordVersions(v1, v2);
    expect(diffs.map((d) => d.field)).toEqual([
      'retentionYears',
      'effectiveFrom',
      'provenance.documentVersion',
      'provenance.lastVerifiedDate',
    ]);
  });

  it('detects forbidden PII keys, out-of-scope keys/phrases, and non-official HTTP URLs', () => {
    expect(findForbiddenKeys({ patientName: 'Alice', nested: { aadhaarNumber: '1234' } })).toEqual([
      'patientName',
      'nested.aadhaarNumber',
    ]);
    expect(findForbiddenKeys({ officialEndorsement: true, legalDetermination: 'binding' })).toEqual([
      'officialEndorsement',
      'legalDetermination',
    ]);
    expect(
      findForbiddenOutOfScopePhrases(
        'This tool provides a legally binding determination automatically submitted to the government.'
      ).length
    ).toBeGreaterThanOrEqual(2);
    expect(isOfficialGovernmentUrl('https://darpg.gov.in/order.pdf')).toBe(true);
    expect(isOfficialGovernmentUrl('http://darpg.gov.in/order.pdf')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.com/order.pdf')).toBe(false);
  });
});
