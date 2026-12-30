import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildCorrectionReportText,
  buildDocumentChecklist,
  buildDraftsCsv,
  buildExportSummary,
  computeFreshnessState,
  enrichSource,
  filterOfficialSources,
  getProcessStageDetails,
  resolveJurisdictionRoute,
  validateAuditDraft,
} from './engine.js';

const REF_DATE = '2026-12-30';

describe('computeFreshnessState', () => {
  it('marks fresh HTTPS sources within 180 days as verified', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src_central_harmonised_2021');
    const result = computeFreshnessState(src, REF_DATE);
    expect(result.status).toBe('verified');
    expect(result.hasSafeUrl).toBe(true);
    expect(result.ageDays).toBe(12);
  });

  it('marks sources older than 180 days as outdated', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src_state_kl_rtc');
    const result = computeFreshnessState(src, REF_DATE);
    expect(result.status).toBe('outdated');
    expect(result.ageDays).toBeGreaterThan(180);
    expect(result.reason).toContain('days ago');
  });

  it('preserves conflicting, incomplete, and unavailable statuses explicitly', () => {
    expect(
      computeFreshnessState(
        OFFICIAL_SOURCES.find((s) => s.id === 'src_central_legacy_2016'),
        REF_DATE,
      ).status,
    ).toBe('conflicting');

    expect(
      computeFreshnessState(
        OFFICIAL_SOURCES.find((s) => s.id === 'src_district_template_rto'),
        REF_DATE,
      ).status,
    ).toBe('incomplete');

    expect(
      computeFreshnessState(
        OFFICIAL_SOURCES.find((s) => s.id === 'src_local_ulb_shelter'),
        REF_DATE,
      ).status,
    ).toBe('unavailable');
  });

  it('downgrades future verification dates and missing URLs safely', () => {
    const futureResult = computeFreshnessState(
      {
        issuingAuthority: 'Test Authority',
        applicableGeography: 'Test',
        sourceUrl: 'https://depwd.gov.in/',
        lastVerifiedDate: '2027-02-01',
        declaredStatus: 'verified',
      },
      REF_DATE,
    );
    expect(futureResult.status).toBe('incomplete');

    const noUrlResult = computeFreshnessState(
      {
        issuingAuthority: 'Test Authority',
        applicableGeography: 'Test',
        sourceUrl: 'javascript:alert(1)',
        lastVerifiedDate: '2026-12-20',
        declaredStatus: 'verified',
      },
      REF_DATE,
    );
    expect(noUrlResult.status).toBe('unavailable');
    expect(noUrlResult.hasSafeUrl).toBe(false);

    expect(computeFreshnessState(null, REF_DATE).status).toBe('unavailable');
  });

  it('handles malformed calendar dates as outdated', () => {
    const result = computeFreshnessState(
      {
        issuingAuthority: 'Test',
        applicableGeography: 'Test',
        sourceUrl: 'https://depwd.gov.in/',
        lastVerifiedDate: '2026-02-30',
        declaredStatus: 'verified',
      },
      REF_DATE,
    );
    expect(result.status).toBe('outdated');
  });
});

describe('resolveJurisdictionRoute', () => {
  it('returns all 4 authority tiers with provenance metadata for every state profile', () => {
    for (const st of STATE_PROFILES) {
      const route = resolveJurisdictionRoute(
        { stateId: st.id, transportMode: 'bus_stop_shelter' },
        REF_DATE,
      );
      expect(route.authorities.map((a) => a.level)).toEqual([
        'local',
        'district',
        'state',
        'central',
      ]);
      route.authorities.forEach((tier) => {
        expect(tier.source).toBeTruthy();
        expect(tier.source.issuingAuthority).toBeTruthy();
        expect(tier.source.applicableGeography).toBeTruthy();
        expect(tier.source.ruleVersion).toBeTruthy();
        expect(tier.source.lastVerifiedDate).toBeTruthy();
      });
    }
  });

  it('routes Railways to RailMadad, DRM, and CCPD rather than RTO', () => {
    const route = resolveJurisdictionRoute(
      { stateId: 'maharashtra', transportMode: 'rail_station_coach' },
      REF_DATE,
    );
    expect(route.authorities[0].body).toContain('Station Master');
    expect(route.authorities[0].source.id).toBe('src_central_railmadad');
    expect(route.authorities[1].body).toContain('DRM');
    expect(route.authorities[3].source.id).toBe('src_central_ccpd');
  });

  it('surfaces DTC/GNCTD split-ownership conflict warning in Delhi', () => {
    const route = resolveJurisdictionRoute(
      { stateId: 'delhi', transportMode: 'city_bus_fleet' },
      REF_DATE,
    );
    expect(route.authorities[0].source.id).toBe('src_state_dl_dtc');
    expect(route.authorities[2].source.id).toBe('src_state_dl_discom');
    expect(route.reliabilityAlerts.some((a) => a.severity === 'conflicting')).toBe(true);
  });

  it('surfaces MTC Chennai source for Tamil Nadu city bus fleet', () => {
    const route = resolveJurisdictionRoute(
      { stateId: 'tamil_nadu', transportMode: 'city_bus_fleet' },
      REF_DATE,
    );
    expect(route.authorities[0].source.id).toBe('src_state_tn_mtc');
    expect(route.authorities[2].source.id).toBe('src_state_tn_scpd');
  });

  it('surfaces outdated alert for Kerala and incomplete alert for Other State/UT', () => {
    const klRoute = resolveJurisdictionRoute({ stateId: 'kerala' }, REF_DATE);
    expect(klRoute.reliabilityAlerts.some((a) => a.severity === 'outdated')).toBe(true);

    const otherRoute = resolveJurisdictionRoute({ stateId: 'unknown_state_code' }, REF_DATE);
    expect(otherRoute.state.id).toBe('other_incomplete');
    expect(otherRoute.reliabilityAlerts.some((a) => a.severity === 'incomplete')).toBe(true);
  });

  it('handles rural, private contracted, unknown owner, safety hazard, and prior ref flags', () => {
    const route = resolveJurisdictionRoute(
      {
        stateId: 'karnataka',
        areaType: 'rural_block',
        operatorType: 'private_contracted',
        urgency: 'active_hazard',
        hasPreviousRef: true,
        disagreementObserved: true,
      },
      REF_DATE,
    );
    expect(route.authorities[0].body).toContain('Gram Panchayat');
    expect(route.authorities[1].role).toContain('RTO');
    expect(route.primaryTierOrder).toBe('district_or_state');
    expect(route.reliabilityAlerts.some((a) => a.severity === 'safety')).toBe(true);
    expect(route.reliabilityAlerts.some((a) => a.severity === 'conflicting')).toBe(true);
  });
});

describe('checklists, filtering, validation, and exports', () => {
  it('tailors document checklist items based on mode and escalation flags', () => {
    const base = buildDocumentChecklist({ transportMode: 'pedestrian_last_mile' });
    const withEscalation = buildDocumentChecklist({
      transportMode: 'city_bus_fleet',
      hasPreviousRef: true,
      disagreementObserved: true,
    });
    expect(base.some((i) => i.id === 'doc_boarding_record')).toBe(false);
    expect(base.some((i) => i.id === 'doc_prior_acknowledgement')).toBe(false);
    expect(withEscalation.some((i) => i.id === 'doc_boarding_record')).toBe(true);
    expect(withEscalation.some((i) => i.id === 'doc_prior_acknowledgement')).toBe(true);
    expect(withEscalation.some((i) => i.id === 'doc_rti_questions')).toBe(true);
  });

  it('filters official sources accurately and returns empty array for no match', () => {
    expect(filterOfficialSources({ status: 'outdated' }, REF_DATE).length).toBeGreaterThan(0);
    expect(filterOfficialSources({ level: 'local', status: 'unavailable' }, REF_DATE)).toHaveLength(1);
    expect(filterOfficialSources({ query: 'nonexistent-xyz-999' }, REF_DATE)).toEqual([]);
  });

  it('falls back safely when looking up unknown stage', () => {
    expect(getProcessStageDetails('missing_stage').step).toBe(1);
  });

  it('validates draft fields, future date rejection, and detects sensitive content', () => {
    const invalid = validateAuditDraft(
      {
        shortTitle: 'Hi',
        generalLandmark: 'A',
        observedDate: '2027-01-15',
        factualObservation: 'Too short',
        publicLocationConfirmed: false,
        excludeSensitiveDataConfirmed: false,
      },
      REF_DATE,
    );
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.shortTitle).toBeTruthy();
    expect(invalid.errors.generalLandmark).toBeTruthy();
    expect(invalid.errors.observedDate).toContain('future');
    expect(invalid.errors.factualObservation).toBeTruthy();
    expect(invalid.errors.publicLocationConfirmed).toBeTruthy();
    expect(invalid.errors.excludeSensitiveDataConfirmed).toBeTruthy();

    const validWithPii = validateAuditDraft(
      {
        shortTitle: 'Broken ramp near market bus stop',
        generalLandmark: 'Main Market Bus Shelter north side',
        observedDate: '2026-12-20',
        factualObservation: 'Wheelchair ramp blocked; call 9876543210 for details.',
        publicLocationConfirmed: true,
        excludeSensitiveDataConfirmed: true,
      },
      REF_DATE,
    );
    expect(validWithPii.isValid).toBe(true);
    expect(validWithPii.sensitiveFindings).toContain('phone number');
  });

  it('builds private and public-redacted summaries without leaking exact dates or PII', () => {
    const route = resolveJurisdictionRoute({ stateId: 'maharashtra' }, REF_DATE);
    const draft = {
      id: 'd1',
      shortTitle: 'Ramp blocked',
      generalLandmark: 'Central Bus Stop near park',
      observedDate: '2026-12-19',
      factualObservation: 'Ramp blocked; Aadhaar 1234 5678 9012 and mail user@example.org',
      stateId: 'maharashtra',
      areaType: 'metro_city',
      transportMode: 'bus_stop_shelter',
      barrierCategory: 'step_free_access',
      stage: 'audit_observed',
    };

    const publicText = buildExportSummary(draft, route, ['doc_general_location'], 'public_redacted');
    expect(publicText).toContain('NOT PUBLISHED AUTOMATICALLY');
    expect(publicText).toContain('2026-12');
    expect(publicText).not.toContain('2026-12-19');
    expect(publicText).not.toContain('1234 5678 9012');
    expect(publicText).not.toContain('user@example.org');

    const privateText = buildExportSummary(draft, route, ['doc_general_location'], 'private_local');
    expect(privateText).toContain('DOCUMENT PREPARATION CHECKLIST');
    expect(privateText).toContain('- [x] General landmark & transit mode note');
    expect(privateText).not.toContain('1234 5678 9012');
  });

  it('neutralizes CSV formula injection in exported drafts and scrubs correction reports', () => {
    const csv = buildDraftsCsv([
      {
        id: 'd-csv',
        shortTitle: '=HYPERLINK("https://evil.example")',
        generalLandmark: '+SUM(1,2)',
        observedDate: '2026-12-15',
        factualObservation: 'Test observation text',
      },
    ]);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"\'+SUM(1,2)"');

    const src = enrichSource('src_state_kl_rtc', REF_DATE);
    const report = buildCorrectionReportText(
      src,
      'outdated',
      'Updated link; contact test@example.org or 9876543210',
    );
    expect(report).toContain('src_state_kl_rtc');
    expect(report).toContain('#6897, #6917');
    expect(report).not.toContain('test@example.org');
    expect(report).not.toContain('9876543210');
  });

  it('routes Kerala city buses to outdated KSRTC, flags rural metro mismatch, enforces 180-day boundary, and sanitizes export dates', () => {
    const klBus = resolveJurisdictionRoute(
      { stateId: 'kerala', transportMode: 'city_bus_fleet' },
      REF_DATE,
    );
    expect(klBus.authorities[0].source.id).toBe('src_state_kl_rtc');
    expect(klBus.authorities[0].source.freshness.status).toBe('outdated');
    expect(klBus.reliabilityAlerts.some((a) => a.severity === 'outdated')).toBe(true);

    const ruralMetro = resolveJurisdictionRoute(
      { stateId: 'maharashtra', areaType: 'rural_block', transportMode: 'metro_rapid_transit' },
      REF_DATE,
    );
    expect(
      ruralMetro.reliabilityAlerts.some((a) => /metro corridor vs rural boundary/i.test(a.title)),
    ).toBe(true);

    const baseSrc = {
      issuingAuthority: 'Test Authority',
      applicableGeography: 'All of India',
      sourceUrl: 'https://depwd.gov.in/',
      declaredStatus: 'verified',
    };
    expect(
      computeFreshnessState({ ...baseSrc, lastVerifiedDate: '2026-07-03' }, '2026-12-30').status,
    ).toBe('verified');
    expect(
      computeFreshnessState({ ...baseSrc, lastVerifiedDate: '2026-07-02' }, '2026-12-30').status,
    ).toBe('outdated');

    const privatePacket = buildExportSummary(
      {
        id: 'd-unsanitized',
        shortTitle: 'Platform gap',
        generalLandmark: 'Station north entry',
        observedDate: 'bad-date; 9876543210',
        factualObservation: 'Gap wider than expected at platform edge.',
      },
      klBus,
      [],
      'private_local',
    );
    expect(privatePacket).toContain('#6897, #6917');
    expect(privatePacket).toContain('Observation Date: Not provided');
    expect(privatePacket).not.toContain('9876543210');
  });
});
