import { describe, expect, it } from 'vitest';
import { RESOURCE_RECORDS } from './catalog.js';
import {
  buildHubViewModel,
  buildNormalizedReportDraft,
  buildReportExport,
  detectDuplicateReport,
  evaluateSourceFreshness,
  filterResources,
  resolveAuthorityRouting,
  validateDamageReportDraft,
} from './hubEngine.js';
import {
  applyLocationPrecision,
  csvEscapeCell,
  detectUnsafeEntrySignal,
  maskNoticeRef,
  redactSensitiveText,
  safeOfficialUrl,
} from './privacy.js';

const REF_DATE = '2026-12-30';

const validBaseForm = (overrides = {}) => ({
  buildingCategory: 'school_education',
  ownershipType: 'school_board_edu',
  hasOverlappingJurisdiction: false,
  stateCode: 'UK',
  precisionLevel: 'area_ward',
  districtOrCity: 'Dehradun',
  coarseLocation: 'Rajpur Road ward 12',
  latitude: '',
  longitude: '',
  observedDate: '2026-12-30',
  selectedChecklistIds: ['diagonal_cracks'],
  noVisibleDamageConfirmed: false,
  immediateHazardPresent: false,
  safeExteriorConfirmed: true,
  description: 'Crack visible on outer boundary wall from public footpath.',
  publicNoticeRef: 'UK/EDU/2026/99481',
  ...overrides,
});

describe('privacy & URL allowlisting', () => {
  it('allows only credential-free HTTPS URLs on official government domains', () => {
    expect(safeOfficialUrl('https://ndma.gov.in/Natural-Hazards/Earthquakes?utm=1#top')).toBe(
      'https://ndma.gov.in/Natural-Hazards/Earthquakes'
    );
    expect(safeOfficialUrl('https://seismo.gov.in/')).toBe('https://seismo.gov.in/');
    expect(safeOfficialUrl('https://www.bis.gov.in/')).toBe('https://www.bis.gov.in/');
    expect(safeOfficialUrl('http://ndma.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://user:pass@ndma.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://evil.example.com/ndma.gov.in')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
  });

  it('redacts personal identifiers, phones, unit numbers, PINs, and raw GPS coordinates', () => {
    const raw =
      'Name: Rajesh Kumar, phone 9876543210, email test@example.org, flat no. 402B, 248001, coords 30.3165, 78.0322, otp: 482913, aadhaar 2345 6789 0123';
    const clean = redactSensitiveText(raw);
    expect(clean).not.toContain('Rajesh Kumar');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.org');
    expect(clean).not.toContain('402B');
    expect(clean).not.toContain('248001');
    expect(clean).not.toContain('30.3165');
    expect(clean).not.toContain('78.0322');
    expect(clean).not.toContain('482913');
    expect(clean).not.toContain('2345 6789 0123');
    expect(clean).toContain('[REDACTED');
  });

  it('masks notice references and preserves already-masked values across edits', () => {
    expect(maskNoticeRef('MCD/2026/001234')).toBe('****1234');
    expect(maskNoticeRef('****1234')).toBe('****1234');
    expect(maskNoticeRef('AB')).toBe('****');
    expect(maskNoticeRef('')).toBe('');
  });

  it('detects unsafe entry or cordon bypass notes', () => {
    expect(detectUnsafeEntrySignal('I went inside the cracked basement to check columns').flagged).toBe(true);
    expect(detectUnsafeEntrySignal('Observed exterior wall crack from across the street').flagged).toBe(false);
  });

  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    expect(csvEscapeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvEscapeCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(csvEscapeCell('@import')).toBe('"\'@import"');
    expect(csvEscapeCell('Safe note')).toBe('"Safe note"');
  });
});

describe('location precision controls', () => {
  it('strips locality and coordinates in district_only mode', () => {
    const res = applyLocationPrecision({
      precisionLevel: 'district_only',
      districtOrCity: 'Shimla',
      coarseLocation: 'Mall Road flat 12',
      latitude: '31.1048',
      longitude: '77.1734',
    });
    expect(res.displayLocation).toBe('Shimla (district/city only)');
    expect(res.localityInput).toBe('');
    expect(res.coarseCoords).toBeNull();
    expect(res.displayLocation).not.toContain('Mall Road');
    expect(res.displayLocation).not.toContain('31.1048');
  });

  it('coarsens optional coordinates to 2 decimals (~1 km grid) and rejects invalid coordinates', () => {
    const ok = applyLocationPrecision({
      precisionLevel: 'approx_1km_grid',
      districtOrCity: 'Dehradun',
      coarseLocation: 'Near Parade Ground',
      latitude: '30.31654',
      longitude: '78.03219',
    });
    expect(ok.coordsValid).toBe(true);
    expect(ok.coarseCoords.lat).toBe(30.32);
    expect(ok.coarseCoords.lng).toBe(78.03);
    expect(ok.displayLocation).not.toContain('30.31654');

    const bad = applyLocationPrecision({
      precisionLevel: 'approx_1km_grid',
      districtOrCity: 'Dehradun',
      coarseLocation: 'Near Parade Ground',
      latitude: '95.0',
      longitude: '78.0',
    });
    expect(bad.coordsValid).toBe(false);
    expect(bad.coordsError).toContain('latitude');
  });

  it('does not fabricate a placeholder location when approx_1km_grid fields are blank', () => {
    const empty = applyLocationPrecision({
      precisionLevel: 'approx_1km_grid',
      districtOrCity: '',
      coarseLocation: '',
      latitude: '',
      longitude: '',
    });
    expect(empty.displayLocation).toBe('');
  });
});

describe('source freshness & catalog integrity', () => {
  it('verifies every catalog source URL is allowlisted HTTPS or null', () => {
    for (const record of RESOURCE_RECORDS) {
      if (record.sourceUrl !== null) {
        expect(safeOfficialUrl(record.sourceUrl), `bad URL in ${record.id}`).not.toBe('');
      }
      expect(record.issuingAuthority).toBeTruthy();
      expect(record.jurisdiction).toBeTruthy();
    }
  });

  it('classifies verified, aging, stale, conflicting, unavailable, incomplete, future_date, and invalid_url', () => {
    const base = {
      category: 'preparedness',
      sourceUrl: 'https://ndma.gov.in/',
      issuingAuthority: 'NDMA',
      jurisdiction: 'All India',
      lastVerifiedDate: '2026-12-30',
      verificationStatus: 'verified',
    };
    expect(evaluateSourceFreshness(base, REF_DATE).code).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-09-10' }, REF_DATE).code).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-05-10' }, REF_DATE).code).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'conflicting' }, REF_DATE).code).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, verificationStatus: 'unavailable' }, REF_DATE).code).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '' }, REF_DATE).code).toBe('incomplete');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-15' }, REF_DATE).code).toBe('future_date');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: 'https://untrusted.example.com/' }, REF_DATE).code).toBe('invalid_url');
  });

  it('builds view model flags for stale, conflicting, and unavailable sources and filters cleanly', () => {
    const vm = buildHubViewModel(RESOURCE_RECORDS, { referenceDate: REF_DATE });
    expect(vm.summary.hasStaleOrAging).toBe(true);
    expect(vm.summary.hasUnavailableSources).toBe(true);
    expect(vm.summary.hasConflictingGuidance).toBe(true);

    const disclosures = filterResources(vm.records, { category: 'disclosure' });
    expect(disclosures.some((d) => d.freshness.code === 'unavailable')).toBe(true);

    const none = filterResources(vm.records, { query: 'zzznonexistentquery999' });
    expect(none).toHaveLength(0);
  });
});

describe('ownership routing & unclear ownership', () => {
  it('routes unclear ownership to a conservative multi-step verification ladder without inventing contacts', () => {
    const routing = resolveAuthorityRouting({
      ownershipType: 'unclear_unknown',
      stateCode: 'DL',
      immediateHazardPresent: false,
    });
    expect(routing.isUnclear).toBe(true);
    expect(routing.primaryAuthority).toMatch(/unclear ownership/i);
    expect(routing.escalationSteps.length).toBeGreaterThanOrEqual(4);
    expect(routing.linkedResources.some((r) => r.id === 'igod-directory')).toBe(true);
    expect(routing.linkedResources.some((r) => r.id === 'sdma-dl')).toBe(true);
    expect(routing.uncertaintyNote).toMatch(/not guess/i);
  });

  it('treats overlapping jurisdiction as unclear and escalates immediate hazard to 112', () => {
    const routing = resolveAuthorityRouting({
      ownershipType: 'municipal_ulb',
      stateCode: 'MH',
      hasOverlappingJurisdiction: true,
      immediateHazardPresent: true,
    });
    expect(routing.isUnclear).toBe(true);
    expect(routing.emergencyDirective).toContain('112');
    expect(routing.linkedResources.some((r) => r.id === 'erss-112')).toBe(true);
    expect(routing.linkedResources.some((r) => r.id === 'sdma-mh')).toBe(true);
  });
});

describe('incomplete submission validation & duplicate report detection', () => {
  it('rejects incomplete submissions with field-level actionable errors', () => {
    const result = validateDamageReportDraft(
      {
        buildingCategory: '',
        ownershipType: '',
        stateCode: '',
        precisionLevel: 'area_ward',
        districtOrCity: '',
        coarseLocation: '',
        observedDate: '2027-01-05',
        selectedChecklistIds: [],
        noVisibleDamageConfirmed: false,
        safeExteriorConfirmed: false,
      },
      { referenceDate: REF_DATE }
    );
    expect(result.isValid).toBe(false);
    expect(result.errors.buildingCategory).toBeTruthy();
    expect(result.errors.ownershipType).toBeTruthy();
    expect(result.errors.stateCode).toBeTruthy();
    expect(result.errors.coarseLocation).toBeTruthy();
    expect(result.errors.observedDate).toContain(REF_DATE);
    expect(result.errors.checklist).toBeTruthy();
    expect(result.errors.safeExteriorConfirmed).toBeTruthy();
  });

  it('accepts valid complete report, masks ref, redacts PII, and emits unsafe-entry warning', () => {
    const result = validateDamageReportDraft(
      validBaseForm({
        description: 'Went inside the cracked basement; contact 9876543210',
      }),
      { referenceDate: REF_DATE }
    );
    expect(result.isValid).toBe(true);
    expect(result.normalized.publicNoticeRefMasked).toBe('****9481');
    expect(result.normalized.description).not.toContain('9876543210');
    expect(result.normalized.isLocalDraftOnly).toBe(true);
    expect(result.normalized.transmitted).toBe(false);
    expect(result.normalized.isStructuralAssessment).toBe(false);
    expect(result.normalized.certifiesBuildingSafe).toBe(false);
    expect(result.warnings.some((w) => w.includes('112'))).toBe(true);
    expect(result.warnings.some((w) => w.includes('redacted'))).toBe(true);
  });

  it('detects exact duplicates, possible duplicates, and allows distinct incidents', () => {
    const first = buildNormalizedReportDraft(validBaseForm(), { referenceDate: REF_DATE });

    const exact = buildNormalizedReportDraft(
      validBaseForm({ description: 'Same crack re-noted from road' }),
      { referenceDate: REF_DATE }
    );
    expect(detectDuplicateReport(exact, [first]).status).toBe('exact');

    const possible = buildNormalizedReportDraft(
      validBaseForm({
        observedDate: '2026-12-28',
        selectedChecklistIds: ['falling_parapet_facade'],
      }),
      { referenceDate: REF_DATE }
    );
    expect(detectDuplicateReport(possible, [first]).status).toBe('possible');

    const distinct = buildNormalizedReportDraft(
      validBaseForm({
        districtOrCity: 'Haridwar',
        coarseLocation: 'BHEL Sector 4 gate',
        observedDate: '2026-12-20',
      }),
      { referenceDate: REF_DATE }
    );
    expect(detectDuplicateReport(distinct, [first]).status).toBe('none');
  });

  it('exports TXT, CSV, and JSON marked local-only and non-certified without forbidden keys', () => {
    const draft = buildNormalizedReportDraft(
      validBaseForm({ description: '=SUM(1,2) crack near gate' }),
      { referenceDate: REF_DATE }
    );

    const txt = buildReportExport([draft], 'txt', { referenceDate: REF_DATE });
    expect(txt).toContain('NOT a structural assessment');
    expect(txt).toContain('NOT transmitted');

    const csv = buildReportExport([draft], 'csv', { referenceDate: REF_DATE });
    expect(csv).toContain('"\'=SUM(1,2) crack near gate"');
    expect(csv).toContain('"No (local draft only)"');

    const json = JSON.parse(buildReportExport([draft], 'json', { referenceDate: REF_DATE }));
    expect(json.transmitted).toBe(false);
    expect(json.isStructuralAssessment).toBe(false);
    expect(json.certifiesBuildingSafe).toBe(false);
    expect(json.reports[0]).not.toHaveProperty('rawLatitude');
    expect(json.reports[0]).not.toHaveProperty('phone');
  });
});
