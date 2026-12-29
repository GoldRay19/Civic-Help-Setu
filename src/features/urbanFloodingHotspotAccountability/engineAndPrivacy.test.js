import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  DRAFT_WATERMARK,
  validateApproximateCoordinates,
  validateHotspotDraftRecord,
} from './schema.js';
import {
  escapeCsvCell,
  isAllowedOfficialUrl,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';
import {
  buildCorrectionReportDraft,
  buildRedactedDraftSummary,
  computeAccountabilitySummary,
  createLocalHotspotDraft,
  evaluateSourceFreshness,
  exportDraftsAsJson,
  exportRecordsAsCsv,
  filterDashboardRecords,
  getPublicDashboardRecords,
  resolveFloodingWorkflow,
} from './engine.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';

describe('privacy safeguards', () => {
  it('enforces strict HTTPS official-domain URL allowlist', () => {
    expect(isAllowedOfficialUrl('https://ndma.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://mcdonline.nic.in/')).toBe(true);
    expect(isAllowedOfficialUrl('http://ndma.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedOfficialUrl('https://ndma.gov.in.evil.example/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(sanitizeOfficialUrl('http://pgportal.gov.in/')).toBeNull();
  });

  it('redacts PII patterns including Aadhaar, PAN, phone, email, UPI, IFSC, vehicle, secret, exact GPS, exact address, and labeled name', () => {
    const sample =
      'Name: Test Resident, Aadhaar 2345 6789 0123, PAN ABCDE1234F, phone +91 9876543210, email citizen@example.com, UPI user@okicici, IFSC SBIN0001234, OTP: 481290, car MH12AB1234, coords 19.07612, 72.87789, Flat No. 4B';
    const result = redactSensitiveText(sample);
    expect(result.text).not.toContain('2345 6789 0123');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('citizen@example.com');
    expect(result.text).not.toContain('user@okicici');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('481290');
    expect(result.text).not.toContain('MH12AB1234');
    expect(result.text).not.toContain('19.07612');
    expect(result.text).not.toContain('Flat No. 4B');
    expect(result.text).not.toContain('Test Resident');
    expect(result.redactedFlags).toEqual(
      expect.arrayContaining([
        'email',
        'upi',
        'aadhaar',
        'pan',
        'ifsc',
        'phone',
        'secret_token',
        'vehicle_plate',
        'exact_gps',
        'exact_address',
        'private_name',
      ]),
    );
  });

  it('masks complaint/work-order references to a short suffix', () => {
    expect(maskReferenceCode('SWD-2026-4821')).toBe('XXXX-4821');
    expect(maskReferenceCode('XXXX-9910')).toBe('XXXX-9910');
    expect(maskReferenceCode('')).toBe('');
  });

  it('neutralizes spreadsheet formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('  -100')).toBe('"\'  -100"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });
});

describe('schema and coordinate validation', () => {
  it('allows blank coordinates, trims >3 decimals, and rejects out-of-India or partial pairs', () => {
    expect(validateApproximateCoordinates('', '')).toMatchObject({ valid: true, coords: null });
    expect(validateApproximateCoordinates('19.07649', '72.87781')).toEqual({
      valid: true,
      coords: { lat: 19.076, lon: 72.878 },
      precisionTrimmed: true,
      error: null,
    });
    expect(validateApproximateCoordinates('19.076', '')).toMatchObject({ valid: false });
    expect(validateApproximateCoordinates('51.507', '-0.127')).toMatchObject({ valid: false });
  });

  it('rejects records attempting to claim public visibility or government confirmation', () => {
    const check = validateHotspotDraftRecord({
      stateCode: 'MH',
      localityLabel: 'Public junction',
      category: 'surface_waterlogging',
      drainOwnership: 'municipal_ward',
      recurrence: 'first_time',
      severity: 'localized_nuisance',
      observedDate: DEFAULT_REFERENCE_DATE,
      localStatus: 'draft_local_only',
      isPublicView: true,
      officiallyConfirmed: true,
      submittedToGovernment: true,
    });
    expect(check.valid).toBe(false);
    expect(check.errors.join(' ')).toContain('officiallyConfirmed');
    expect(check.errors.join(' ')).toContain('submittedToGovernment');
    expect(check.errors.join(' ')).toContain('isPublicView');
  });
});

describe('source freshness and edge cases', () => {
  it('classifies verified, aging, stale, expired, conflicting, missing, unavailable, and future dates', () => {
    const base = {
      id: 'T-1',
      freshnessTier: 'municipal_grievance',
      url: 'https://ndma.gov.in/',
      catalogStatus: 'verified',
    };

    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, DEFAULT_REFERENCE_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-09-10' }, DEFAULT_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-01' }, DEFAULT_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2025-11-10' }, DEFAULT_REFERENCE_DATE).status).toBe('expired');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-02-01' }, DEFAULT_REFERENCE_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, catalogStatus: 'conflicting', lastVerifiedDate: '2026-12-20' }, DEFAULT_REFERENCE_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, catalogStatus: 'unavailable', lastVerifiedDate: '2026-12-20' }, DEFAULT_REFERENCE_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, url: 'http://evil.example/', lastVerifiedDate: '2026-12-20' }, DEFAULT_REFERENCE_DATE)).toMatchObject({
      status: 'missing',
      safeUrl: null,
    });
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: 'bad-date' }, DEFAULT_REFERENCE_DATE).status).toBe('missing');
  });
});

describe('jurisdiction-aware routing', () => {
  it('surfaces conflicting multi-agency ownership for Delhi (MCD/PWD/DDA/I&FC)', () => {
    const plan = resolveFloodingWorkflow({ stateCode: 'DL', localBodyId: 'dl-mcd', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(plan.stateProfile.variationStatus).toBe('conflicting');
    expect(plan.uncertaintyFlags.some((f) => f.code === 'ownership_overlap')).toBe(true);
    expect(plan.tieredSources.local_body.some((s) => s.freshness.status === 'conflicting')).toBe(true);
    expect(plan.tieredSources.district.some((s) => s.id === 'UF-DL-DDMA-12')).toBe(true);
  });

  it('discloses missing local portal link for West Bengal instead of fabricating a URL', () => {
    const plan = resolveFloodingWorkflow({ stateCode: 'WB', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(plan.uncertaintyFlags.some((f) => f.code === 'missing_local_portal')).toBe(true);
    expect(plan.tieredSources.local_body[0].freshness.status).toBe('missing');
    expect(plan.tieredSources.local_body[0].freshness.safeUrl).toBeNull();
  });

  it('flags expired municipal source for Pune (PMC) and adds highway/rail institutional owners when selected', () => {
    const plan = resolveFloodingWorkflow({
      stateCode: 'MH',
      localBodyId: 'mh-pmc',
      category: 'corridor_highway_rail_flooding',
      drainOwnership: 'arterial_pwd_highway',
      severity: 'life_safety_hazard',
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(plan.tieredSources.local_body[0].freshness.status).toBe('expired');
    expect(plan.tieredSources.institutional.map((s) => s.id)).toEqual(
      expect.arrayContaining(['UF-INST-NHAI-20', 'UF-INST-RAIL-21']),
    );
    expect(plan.safetyBanner.urgent).toBe(true);
  });
});

describe('public vs private isolation, drafts, and exports', () => {
  it('keeps local drafts strictly excluded from public dashboard records', () => {
    const draftRes = createLocalHotspotDraft({
      stateCode: 'MH',
      localityLabel: 'Near bus depot culvert',
      summaryNote: 'Phone 9876543210 water stood 2 hours',
      ticketRef: 'BMC-991122',
      approxLat: '19.07645',
      approxLon: '72.87749',
    });
    expect(draftRes.valid).toBe(true);
    expect(draftRes.draft.isPublicView).toBe(false);
    expect(draftRes.draft.officiallyConfirmed).toBe(false);
    expect(draftRes.draft.submittedToGovernment).toBe(false);
    expect(draftRes.draft.maskedRef).toBe('XXXX-1122');
    expect(draftRes.draft.summaryNote).not.toContain('9876543210');

    const publicRecords = getPublicDashboardRecords(DEFAULT_REFERENCE_DATE);
    expect(publicRecords.every((r) => r.isPublicView === true && r.isIllustrativeSample === true)).toBe(true);
    expect(publicRecords.some((r) => r.id === draftRes.draft.id)).toBe(false);

    const summary = computeAccountabilitySummary(publicRecords);
    expect(summary.total).toBe(publicRecords.length);
    expect(summary.byFreshness.conflicting).toBeGreaterThan(0);
    expect(summary.byFreshness.missing).toBeGreaterThan(0);
    expect(summary.byFreshness.expired).toBeGreaterThan(0);

    const filteredEmpty = filterDashboardRecords(publicRecords, { search: 'zzz-no-match-zzz' });
    expect(filteredEmpty).toHaveLength(0);
  });

  it('watermarks text/JSON exports and neutralizes CSV formulas', () => {
    const plan = resolveFloodingWorkflow({ stateCode: 'TN', localBodyId: 'tn-gcc' });
    const draftRes = createLocalHotspotDraft({
      stateCode: 'TN',
      localityLabel: '=HYPERLINK("http://evil") drain corner',
      summaryNote: 'Stagnant rain runoff',
    });
    const text = buildRedactedDraftSummary(draftRes.draft, plan);
    expect(text).toContain(DRAFT_WATERMARK);
    expect(text).toContain('https://chennaicorporation.gov.in/');

    const json = JSON.parse(exportDraftsAsJson([draftRes.draft], DEFAULT_REFERENCE_DATE));
    expect(json.notice).toBe(DRAFT_WATERMARK);
    expect(json.records[0].isPublicView).toBe(false);

    const csv = exportRecordsAsCsv([draftRes.draft]);
    expect(csv).toContain('"\'=HYPERLINK');
  });

  it('validates correction drafts and rejects unallowlisted URLs', () => {
    const bad = buildCorrectionReportDraft({
      sourceId: 'UF-MH-BMC-10',
      issueType: 'outdated_link_or_date',
      proposedUrl: 'https://unofficial-blog.example/drain',
      description: 'Portal moved to a different unofficial page.',
    });
    expect(bad.valid).toBe(false);

    const good = buildCorrectionReportDraft({
      sourceId: 'UF-MH-BMC-10',
      issueType: 'outdated_link_or_date',
      proposedUrl: 'https://portal.mcgm.gov.in/',
      description: 'Use updated HTTPS portal root. Email: test@example.com',
    });
    expect(good.valid).toBe(true);
    expect(good.draft.submittedToServer).toBe(false);
    expect(good.draft.description).not.toContain('test@example.com');
  });
});

describe('storage recovery and fallback', () => {
  it('recovers from corrupt JSON and falls back to memory when storage throws on write', () => {
    const corruptStorage = {
      getItem: () => '{broken json',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const loaded = loadWorkflowState(corruptStorage);
    expect(loaded.recoveredFromCorruption).toBe(true);
    expect(loaded.state.localDrafts).toEqual([]);

    const saved = saveWorkflowState(
      { checkedPrepIds: ['prep-landmark'], localDrafts: [], correctionDrafts: [] },
      corruptStorage,
    );
    expect(saved.mode).toBe('memory');
    expect(saved.saved).toBe(false);
    clearWorkflowState(corruptStorage);
  });
});
