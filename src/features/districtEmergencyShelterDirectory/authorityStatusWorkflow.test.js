import { describe, expect, it } from 'vitest';
import {
  SHELTER_STATUS_TTL_MS,
  checkShelterPublisherPermission,
  createCommunityShelterReport,
  findShelterDuplicateCandidates,
  publishAuthorityShelterConfirmation,
  rejectCommunityShelterReport,
  resolveCurrentShelterStatus,
} from './authorityStatusWorkflow.js';

const NOW = '2026-12-30T08:00:00.000Z';
const SCOPE = {
  stateId: 'odisha',
  districtId: 'balasore',
  authorityId: 'sdma-ddma',
};
const OWNER = {
  id: 'clerk-authority-owner-1',
  role: 'admin',
  shelterAuthorityIds: ['sdma-ddma'],
  shelterJurisdictions: ['odisha:balasore'],
};
const OFFICIAL_SHELTER = {
  id: 'od-bls-official-1',
  name: 'Coastal Relief Hall',
  stateId: 'odisha',
  districtId: 'balasore',
  dataKind: 'official_reference',
};

function publicationInput(overrides = {}) {
  return {
    ...SCOPE,
    facilityName: 'Coastal Relief Hall',
    openingStatus: 'open',
    capacityBand: 'space_available',
    services: {
      water: 'available',
      food: 'limited',
      sanitation: 'available',
      medical: 'not_reported',
      power: 'available',
    },
    accessibility: {
      stepFreeEntry: 'available',
      accessibleToilet: 'available',
      assistedEvacuation: 'not_reported',
      accessibleInformation: 'limited',
    },
    sourceTitle: 'OSDMA shelter activation bulletin',
    sourceUrl: 'https://www.osdma.org/shelter-locations/?utm_source=share#notice',
    ...overrides,
  };
}

describe('authority-scoped shelter status workflow (#8010)', () => {
  it('allows only an assigned admin source owner to publish within assigned authority and district', () => {
    expect(checkShelterPublisherPermission({ actor: OWNER, ...SCOPE })).toBe('ok');
    expect(checkShelterPublisherPermission({ actor: null, ...SCOPE })).toBe('unauthenticated');
    expect(
      checkShelterPublisherPermission({ actor: { ...OWNER, role: 'citizen' }, ...SCOPE }),
    ).toBe('forbidden');
    expect(
      checkShelterPublisherPermission({
        actor: { ...OWNER, shelterJurisdictions: ['kerala:wayanad'] },
        ...SCOPE,
      }),
    ).toBe('forbidden');
    expect(
      checkShelterPublisherPermission({
        actor: { ...OWNER, shelterAuthorityIds: ['health-medical'] },
        ...SCOPE,
      }),
    ).toBe('forbidden');
  });

  it('keeps community reports unverified and hidden until an authority owner publishes a sourced confirmation', () => {
    const reportResult = createCommunityShelterReport(
      {
        facilityName: 'Coastal Relief Hall',
        ...SCOPE,
        openingStatus: 'closed',
        capacityBand: 'full',
      },
      { shelters: [OFFICIAL_SHELTER], now: NOW },
    );
    expect(reportResult.ok).toBe(true);
    expect(reportResult.report.verificationStatus).toBe('unverified');
    expect(reportResult.report.publicVisibility).toBe('hidden_until_authority_review');
    expect(reportResult.report.duplicateCandidateIds).toEqual([OFFICIAL_SHELTER.id]);
    expect(reportResult.report).not.toHaveProperty('reporterName');
    expect(reportResult.report).not.toHaveProperty('residentCount');

    const publishResult = publishAuthorityShelterConfirmation(
      publicationInput({ reviewedReportId: reportResult.report.id }),
      {
        actor: OWNER,
        shelters: [OFFICIAL_SHELTER],
        reports: [reportResult.report],
        now: NOW,
      },
    );
    expect(publishResult.ok).toBe(true);
    expect(publishResult.publication.verificationStatus).toBe('verified');
    expect(publishResult.publication.sourceUrl).toBe('https://www.osdma.org/shelter-locations/');
    expect(publishResult.state.reports[0].verificationStatus).toBe('verified');
    expect(publishResult.state.auditEvents[0]).toMatchObject({
      action: 'status.published',
      actorId: OWNER.id,
      facilityId: OFFICIAL_SHELTER.id,
    });
    expect(resolveCurrentShelterStatus(publishResult.state.publications, OFFICIAL_SHELTER.id, NOW).state).toBe(
      'current',
    );
  });

  it('rejects unauthorised publishing, non-official sources, and sensitive facility labels', () => {
    const unauthorized = publishAuthorityShelterConfirmation(publicationInput(), {
      actor: { id: 'citizen-1', role: 'citizen' },
      now: NOW,
    });
    expect(unauthorized.ok).toBe(false);
    expect(unauthorized.errors.join(' ')).toContain('not assigned as a shelter source owner');

    const unsafeSource = publishAuthorityShelterConfirmation(
      publicationInput({ sourceUrl: 'https://example.com/status' }),
      { actor: OWNER, now: NOW },
    );
    expect(unsafeSource.ok).toBe(false);
    expect(unsafeSource.errors.join(' ')).toContain('verified official shelter source');

    const sensitiveName = createCommunityShelterReport(
      {
        facilityName: 'Coastal Relief Hall 9876543210',
        ...SCOPE,
        openingStatus: 'open',
        capacityBand: 'unknown',
      },
      { now: NOW },
    );
    expect(sensitiveName.ok).toBe(false);
    expect(sensitiveName.errors.join(' ')).toContain('personal or contact details');
  });

  it('requires canonical selection when duplicate official facilities match the same name and jurisdiction', () => {
    const duplicates = [
      OFFICIAL_SHELTER,
      { ...OFFICIAL_SHELTER, id: 'od-bls-official-duplicate' },
    ];
    const candidates = findShelterDuplicateCandidates(
      {
        facilityName: 'Coastal-Relief Hall',
        stateId: 'odisha',
        districtId: 'balasore',
      },
      { shelters: duplicates },
    );
    expect(candidates.map((item) => item.id)).toEqual([
      OFFICIAL_SHELTER.id,
      'od-bls-official-duplicate',
    ]);

    const unresolved = publishAuthorityShelterConfirmation(publicationInput(), {
      actor: OWNER,
      shelters: duplicates,
      now: NOW,
    });
    expect(unresolved.ok).toBe(false);
    expect(unresolved.code).toBe('duplicate_facility');

    const reconciled = publishAuthorityShelterConfirmation(
      publicationInput({ canonicalFacilityId: OFFICIAL_SHELTER.id }),
      { actor: OWNER, shelters: duplicates, now: NOW },
    );
    expect(reconciled.ok).toBe(true);
    expect(reconciled.publication.facilityId).toBe(OFFICIAL_SHELTER.id);
    expect(reconciled.state.publications).toHaveLength(1);
  });

  it('suppresses conflicting authority updates and expires stale status instead of showing it as current', () => {
    const initial = publishAuthorityShelterConfirmation(publicationInput(), {
      actor: OWNER,
      shelters: [OFFICIAL_SHELTER],
      now: NOW,
    });
    const conflict = publishAuthorityShelterConfirmation(
      publicationInput({ openingStatus: 'closed', capacityBand: 'full' }),
      {
        actor: OWNER,
        shelters: [OFFICIAL_SHELTER],
        publications: initial.state.publications,
        now: NOW,
      },
    );
    expect(conflict.ok).toBe(true);
    expect(conflict.publication.verificationStatus).toBe('conflicting');
    const conflictView = resolveCurrentShelterStatus(
      conflict.state.publications,
      OFFICIAL_SHELTER.id,
      NOW,
    );
    expect(conflictView.state).toBe('conflicting');
    expect(conflictView.current).toBeNull();

    const expiryView = resolveCurrentShelterStatus(
      initial.state.publications,
      OFFICIAL_SHELTER.id,
      new Date(Date.parse(NOW) + SHELTER_STATUS_TTL_MS).toISOString(),
    );
    expect(expiryView.state).toBe('expired');
    expect(expiryView.current).toBeNull();
    expect(expiryView.history).toHaveLength(1);
  });

  it('keeps rejection in the audit log without promoting the community report', () => {
    const report = createCommunityShelterReport(
      {
        facilityName: 'Coastal Relief Hall',
        ...SCOPE,
        openingStatus: 'unknown',
        capacityBand: 'unknown',
      },
      { now: NOW },
    ).report;
    const state = { publications: [], reports: [report], auditEvents: [] };
    const denied = rejectCommunityShelterReport(state, report.id, {
      actor: { ...OWNER, shelterJurisdictions: ['kerala:wayanad'] },
      authorityId: SCOPE.authorityId,
      now: NOW,
    });
    expect(denied.ok).toBe(false);

    const rejected = rejectCommunityShelterReport(state, report.id, {
      actor: OWNER,
      authorityId: SCOPE.authorityId,
      now: NOW,
    });
    expect(rejected.ok).toBe(true);
    expect(rejected.state.reports[0].verificationStatus).toBe('rejected');
    expect(rejected.state.auditEvents[0].action).toBe('community_report.rejected');
  });
});
