import { describe, expect, it } from 'vitest';
import {
  buildJurisdictionKey,
  computeDataState,
  evaluateJurisdictionBoundary,
  findForbiddenClaimKeys,
  findForbiddenClaimPhrases,
  isEffectiveOnDate,
  validateUserConfirmedHandoff,
} from './models.js';

describe('grievanceTransferContinuityGraph models (#5598)', () => {
  it('builds deterministic lowercase jurisdiction keys', () => {
    expect(
      buildJurisdictionKey({
        stateCode: 'MH',
        district: 'Pune',
        zoneOrBlock: 'Nagar Road Zone',
        wardOrSubdivision: 'Ward 14 Kharadi',
      })
    ).toBe('mh/pune/nagar-road-zone/ward-14-kharadi');
  });

  it('evaluates internal, cross-jurisdiction, and overlapping boundary handoffs', () => {
    const jurisdictions = new Map([
      [
        'jur-a',
        {
          id: 'jur-a',
          name: 'Ward 14',
          stateCode: 'MH',
          district: 'Pune',
          jurisdictionLevel: 'ward_or_subdivision',
          boundaryPrecision: 'exact_boundary',
          jurisdictionKey: 'mh/pune/z1/w14',
        },
      ],
      [
        'jur-b',
        {
          id: 'jur-b',
          name: 'GNCTD PWD',
          stateCode: 'DL',
          district: 'South Delhi',
          jurisdictionLevel: 'state',
          boundaryPrecision: 'cross_jurisdiction',
          jurisdictionKey: 'dl/south-delhi/gnctd/pwd',
        },
      ],
      [
        'jur-c',
        {
          id: 'jur-c',
          name: 'Mahadevapura Buffer',
          stateCode: 'KA',
          district: 'Bengaluru Urban',
          jurisdictionLevel: 'municipal_or_block',
          boundaryPrecision: 'overlapping_ambiguous',
          jurisdictionKey: 'ka/bengaluru-urban/mahadevapura/buffer',
        },
      ],
    ]);

    const internal = evaluateJurisdictionBoundary(
      { jurisdictionId: 'jur-a' },
      { jurisdictionId: 'jur-a' },
      jurisdictions
    );
    expect(internal.status).toBe('exact_boundary');
    expect(internal.boundaryCrossed).toBe(false);

    const cross = evaluateJurisdictionBoundary(
      { jurisdictionId: 'jur-a' },
      { jurisdictionId: 'jur-b' },
      jurisdictions
    );
    expect(cross.status).toBe('cross_jurisdiction');
    expect(cross.boundaryCrossed).toBe(true);
    expect(cross.sameState).toBe(false);

    const ambiguous = evaluateJurisdictionBoundary(
      { jurisdictionId: 'jur-a' },
      { jurisdictionId: 'jur-c' },
      jurisdictions
    );
    expect(ambiguous.status).toBe('overlapping_ambiguous');
    expect(ambiguous.verificationRequired).toBe(true);
  });

  it('evaluates effective date ranges and data states (current, stale, conflicting, unavailable)', () => {
    expect(isEffectiveOnDate({ effectiveFrom: '2026-04-01', effectiveTo: '2026-09-30' }, '2026-06-01')).toBe(
      true
    );
    expect(isEffectiveOnDate({ effectiveFrom: '2026-04-01', effectiveTo: '2026-09-30' }, '2026-10-01')).toBe(
      false
    );

    expect(
      computeDataState({ lastVerifiedDate: '2026-12-10' }, { referenceDate: '2026-12-26', staleAfterDays: 90 })
    ).toBe('current');
    expect(
      computeDataState({ lastVerifiedDate: '2026-06-15' }, { referenceDate: '2026-12-26', staleAfterDays: 90 })
    ).toBe('stale');
    expect(
      computeDataState({ lastVerifiedDate: '2026-12-10', hasConflict: true }, { referenceDate: '2026-12-26' })
    ).toBe('conflicting');
    expect(
      computeDataState(
        { lastVerifiedDate: '2026-12-20', sourceStatus: 'unavailable' },
        { referenceDate: '2026-12-26' }
      )
    ).toBe('unavailable');
    expect(computeDataState({ provenance: 'community', lastVerifiedDate: '2026-12-20' })).toBe('unverified');
  });

  it('requires timestamped and user-confirmed handoff edges', () => {
    const unconfirmed = validateUserConfirmedHandoff({
      fromDepartmentId: 'd1',
      toDepartmentId: 'd2',
      transferredAt: '2026-12-10T10:00:00+05:30',
      confirmedByUser: false,
      confirmedAt: '2026-12-10T11:00:00+05:30',
    });
    expect(unconfirmed.valid).toBe(false);

    const reversedTimes = validateUserConfirmedHandoff({
      fromDepartmentId: 'd1',
      toDepartmentId: 'd2',
      transferredAt: '2026-12-10T12:00:00+05:30',
      confirmedByUser: true,
      confirmedAt: '2026-12-10T11:00:00+05:30',
    });
    expect(reversedTimes.valid).toBe(false);

    const valid = validateUserConfirmedHandoff({
      fromDepartmentId: 'd1',
      toDepartmentId: 'd2',
      transferredAt: '2026-12-10T10:00:00+05:30',
      confirmedByUser: true,
      confirmedAt: '2026-12-10T10:30:00+05:30',
    });
    expect(valid.valid).toBe(true);
  });

  it('detects prohibited claims of official case system access, endorsement, or legal determinations', () => {
    expect(findForbiddenClaimKeys({ nested: { govSystemAccess: true, officialEndorsement: 'yes' } })).toEqual([
      'nested.govSystemAccess',
      'nested.officialEndorsement',
    ]);
    expect(
      findForbiddenClaimPhrases('Provides direct access to government case systems and legally binding determination.')
        .length
    ).toBeGreaterThan(0);
  });
});
