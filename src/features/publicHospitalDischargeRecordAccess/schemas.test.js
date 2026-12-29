import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  SCHEMA_VERSION,
  daysBetweenIsoDates,
  evaluateSourceHealth,
  isValidIsoDate,
  migrateStoragePayload,
  validateDraftRecord,
  validateSourceRecord,
} from './schemas.js';

const REF_DATE = '2026-12-29';

describe('date helpers', () => {
  it('validates strict calendar dates and rejects invalid overflow dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('computes whole-day differences deterministically', () => {
    expect(daysBetweenIsoDates('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysBetweenIsoDates('2026-12-30', '2026-12-29')).toBe(-1);
    expect(daysBetweenIsoDates('bad', '2026-12-29')).toBeNull();
  });
});

describe('evaluateSourceHealth precedence', () => {
  const healthyBase = {
    id: 'src-1',
    title: 'Sample Official Portal',
    issuingAuthority: 'MoHFW',
    jurisdiction: 'All India',
    canonicalUrl: 'https://mohfw.gov.in',
    lastVerifiedDate: '2026-12-20',
    status: 'verified',
  };

  it('marks recently verified official sources healthy', () => {
    const health = evaluateSourceHealth(healthyBase, REF_DATE);
    expect(health.state).toBe('healthy');
    expect(health.isTrustworthyForAction).toBe(true);
    expect(health.isOfficialFact).toBe(false);
    expect(health.dataLayer).toBe(DATA_LAYERS.DERIVED_INDICATOR);
  });

  it('flags 61-90 day old sources as review_due_soon and >90 days as stale', () => {
    expect(
      evaluateSourceHealth({ ...healthyBase, lastVerifiedDate: '2026-10-20' }, REF_DATE).state,
    ).toBe('review_due_soon');
    const stale = evaluateSourceHealth({ ...healthyBase, lastVerifiedDate: '2026-07-01' }, REF_DATE);
    expect(stale.state).toBe('stale');
    expect(stale.isTrustworthyForAction).toBe(false);
  });

  it('flags future verification dates as review_due_soon (clock skew)', () => {
    const future = evaluateSourceHealth({ ...healthyBase, lastVerifiedDate: '2027-01-10' }, REF_DATE);
    expect(future.state).toBe('review_due_soon');
    expect(future.isTrustworthyForAction).toBe(false);
  });

  it('enforces missing_provenance > conflicting > unavailable > stale precedence', () => {
    expect(
      evaluateSourceHealth(
        {
          ...healthyBase,
          canonicalUrl: 'http://example.com',
          status: 'conflicting',
        },
        REF_DATE,
      ).state,
    ).toBe('missing_provenance');

    expect(
      evaluateSourceHealth(
        {
          ...healthyBase,
          status: 'conflicting',
          lastVerifiedDate: '2026-01-01',
          conflicts: [{ sourceLabel: 'A', claim: '1' }],
        },
        REF_DATE,
      ).state,
    ).toBe('conflicting');

    expect(
      evaluateSourceHealth(
        {
          ...healthyBase,
          status: 'unavailable',
          lastVerifiedDate: '2026-01-01',
        },
        REF_DATE,
      ).state,
    ).toBe('unavailable');
  });

  it('validates complete source records', () => {
    expect(validateSourceRecord(healthyBase, REF_DATE).valid).toBe(true);
    const bad = validateSourceRecord({ ...healthyBase, canonicalUrl: 'http://mohfw.gov.in' }, REF_DATE);
    expect(bad.valid).toBe(false);
    expect(bad.health.state).toBe('missing_provenance');
  });
});

describe('validateDraftRecord', () => {
  it('accepts clean non-clinical administrative drafts', () => {
    const res = validateDraftRecord(
      {
        serviceTypeId: 'discharge_summary',
        requesterRoleId: 'patient_self',
        facilityTierId: 'district_hospital',
        departmentId: 'mrd',
        statusId: 'preparing',
        referenceAlias: 'WARD-B-DEC',
        eventDate: '2026-12-10',
        requestDate: '2026-12-15',
        localNote: 'Check page 2 of 2 is stamped at counter.',
      },
      REF_DATE,
    );
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects reversed dates, credentials, and embedded file uploads', () => {
    const reversed = validateDraftRecord(
      {
        serviceTypeId: 'investigation_report',
        requesterRoleId: 'patient_self',
        eventDate: '2026-12-20',
        requestDate: '2026-12-15',
      },
      REF_DATE,
    );
    expect(reversed.valid).toBe(false);
    expect(reversed.errors.some((e) => e.includes('earlier'))).toBe(true);

    const withUpload = validateDraftRecord(
      {
        serviceTypeId: 'discharge_summary',
        requesterRoleId: 'patient_self',
        fileData: 'data:application/pdf;base64,JVBERi0x',
        localNote: 'otp=456789',
      },
      REF_DATE,
    );
    expect(withUpload.valid).toBe(false);
    expect(withUpload.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('warns on future dates and possible clinical content in notes', () => {
    const res = validateDraftRecord(
      {
        serviceTypeId: 'discharge_summary',
        requesterRoleId: 'patient_self',
        eventDate: '2027-01-05',
        requestDate: '2027-01-06',
        localNote: 'Patient diagnosed with anemia, Hb 8.2',
      },
      REF_DATE,
    );
    expect(res.valid).toBe(true);
    expect(res.warnings.some((w) => w.toLowerCase().includes('future'))).toBe(true);
    expect(res.warnings.some((w) => w.toLowerCase().includes('clinical'))).toBe(true);
  });
});

describe('migrateStoragePayload', () => {
  it('migrates legacy 0.9.0 drafts without inventing missing provenance', () => {
    const migrated = migrateStoragePayload({
      drafts: [
        {
          id: 'OLD-1',
          serviceType: 'lab_reports',
          requesterRole: 'authorized_representative',
          referenceAlias: 'LEGACY-LAB',
          eventDate: 'bad-date',
        },
        null,
        { id: 'BAD-2', serviceType: 'unknown_service' },
      ],
    });
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migrated).toBe(true);
    expect(migrated.droppedCount).toBe(2);
    expect(migrated.drafts).toHaveLength(1);
    expect(migrated.drafts[0].serviceTypeId).toBe('investigation_report');
    expect(migrated.drafts[0].eventDate).toBe('');
    expect(migrated.drafts[0].submittedToGovernment).toBe(false);
    expect(migrated.drafts[0].containsClinicalRecords).toBe(false);
  });
});
