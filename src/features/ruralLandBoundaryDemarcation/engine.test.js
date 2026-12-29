import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  buildDraftSummaryText,
  buildSafeCsvExport,
  buildSafeJsonExport,
  calculateVerifiedTimelineDate,
  createSanitizedCaseEntry,
  evaluateSourceQuality,
  filterSources,
  resolveDemarcationWorkflow,
} from './engine.js';
import { validateOfficialUrl } from './privacy.js';

describe('catalog integrity', () => {
  it('ensures every catalogued official source passes HTTPS allowlist validation and has lastVerifiedDate', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(20);
    for (const src of OFFICIAL_SOURCES) {
      expect(validateOfficialUrl(src.url).valid, `Invalid URL for ${src.id}: ${src.url}`).toBe(true);
      expect(src.jurisdiction).toBeTruthy();
      expect(src.authority).toBeTruthy();
      expect(src.lastVerifiedDate).toBe('2026-12-29');
    }
  });
});

describe('evaluateSourceQuality', () => {
  const base = {
    url: 'https://upbhulekh.gov.in/bhulekh/',
    lastVerifiedDate: '2026-12-29',
    catalogStatus: 'verified',
  };

  it('classifies verified, aging, stale, expired, conflicting, missing, and unavailable accurately', () => {
    expect(evaluateSourceQuality(base, '2026-12-29').status).toBe('verified');
    expect(evaluateSourceQuality(base, '2027-04-20').status).toBe('aging');
    expect(evaluateSourceQuality(base, '2027-08-01').status).toBe('stale');
    expect(evaluateSourceQuality(base, '2028-02-01').status).toBe('expired');
    expect(evaluateSourceQuality({ ...base, lastVerifiedDate: '2027-01-10' }, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceQuality({ ...base, catalogStatus: 'conflicting' }, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceQuality({ ...base, catalogStatus: 'unavailable' }, '2026-12-29').status).toBe('unavailable');
    expect(evaluateSourceQuality({ ...base, url: 'http://insecure.example' }, '2026-12-29').status).toBe('missing');
    expect(evaluateSourceQuality(null, '2026-12-29').status).toBe('missing');
  });
});

describe('jurisdiction routing & verified timelines', () => {
  it('captures statutory differences across UP, MP, KA, TN, MH, RJ, GJ, and OTHER fallback', () => {
    const up = resolveDemarcationWorkflow({ stateCode: 'UP' });
    expect(up.profile.timelines.find((t) => t.id === 'up-appeal')?.days).toBe(30);
    expect(up.profile.timelines.find((t) => t.id === 'up-disposal')?.days).toBe(90);

    const mp = resolveDemarcationWorkflow({ stateCode: 'MP' });
    expect(mp.profile.timelines.find((t) => t.id === 'mp-sdo-challenge')?.days).toBe(45);

    const ka = resolveDemarcationWorkflow({ stateCode: 'KA' });
    expect(ka.profile.timelines.find((t) => t.id === 'ka-first-appeal')?.days).toBe(60);
    expect(ka.profile.timelines.find((t) => t.id === 'ka-second-appeal')?.days).toBe(90);

    const tn = resolveDemarcationWorkflow({ stateCode: 'TN' });
    expect(tn.profile.timelines.find((t) => t.id === 'tn-appeal')?.days).toBe(30);

    const mh = resolveDemarcationWorkflow({ stateCode: 'MH' });
    expect(mh.profile.timelines.find((t) => t.id === 'mh-civil-suit')?.days).toBe(365);
    expect(mh.profile.timelines.find((t) => t.id === 'mh-dept-appeal')?.status).toBe('missing');

    const other = resolveDemarcationWorkflow({ stateCode: 'OTHER' });
    expect(other.verifiedTimelineCount).toBe(0);
    expect(other.uncertaintyFlags.some((f) => f.code === 'jurisdiction_unlisted')).toBe(true);
    expect(other.profile.fees.status).toBe('unavailable');
  });

  it('adds transparent uncertainty flags for conflicting maps, missing pages, and ex parte notices', () => {
    const plan = resolveDemarcationWorkflow({
      stateCode: 'UP',
      scenarioId: 'abadi_svamitva_discrepancy',
      recordCondition: 'conflicting_map_versions',
      noticeStatus: 'ex_parte_or_no_notice_alleged',
    });
    const codes = plan.uncertaintyFlags.map((f) => f.code);
    expect(codes).toContain('conflicting_records');
    expect(codes).toContain('possible_notice_defect');
    expect(codes).toContain('svamitva_scope');
    expect(plan.prioritizedChecklist[0].scenarios).toContain('abadi_svamitva_discrepancy');
  });

  it('computes illustrative calendar dates only for verified timelines with numeric day counts', () => {
    const verifiedTl = STATE_PROFILES.UP.timelines.find((t) => t.id === 'up-appeal');
    expect(calculateVerifiedTimelineDate(verifiedTl, '2026-12-01')).toMatchObject({
      computable: true,
      estimatedDate: '2026-12-31',
    });
    const missingTl = STATE_PROFILES.MH.timelines.find((t) => t.id === 'mh-dept-appeal');
    expect(calculateVerifiedTimelineDate(missingTl, '2026-12-01').computable).toBe(false);
    expect(calculateVerifiedTimelineDate(verifiedTl, '2026-02-30').computable).toBe(false);
  });
});

describe('filtering, sanitized entry creation, and exports', () => {
  it('filters sources by query and status', () => {
    const plan = resolveDemarcationWorkflow({ stateCode: 'UP' });
    expect(filterSources(plan.sources, { query: 'RCCMS' })).toHaveLength(1);
    expect(filterSources(plan.sources, { statusFilter: 'expired' })).toHaveLength(0);
  });

  it('creates redacted local entry and rejects invalid inputs', () => {
    const bad = createSanitizedCaseEntry({
      parcelAlias: 'x',
      stateCode: 'UP',
      eventDate: 'bad-date',
      maskedRef: '9876543210',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.parcelAlias).toBeTruthy();
    expect(bad.errors.eventDate).toBeTruthy();
    expect(bad.errors.maskedRef).toBeTruthy();

    const good = createSanitizedCaseEntry({
      parcelAlias: 'North Field A',
      stateCode: 'UP',
      scenarioId: 'disputed_measurement_objection',
      stage: 'objection_hearing_prep',
      eventDate: '2026-12-20',
      maskedRef: 'DEM-142',
      notes: 'Phone 9876543210 and owner: Suresh Verma',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.isIllustrativeSample).toBe(false);
    expect(good.entry.maskedRef).toBe('***142');
    expect(good.entry.notes).not.toContain('9876543210');
    expect(good.entry.notes).not.toContain('Suresh Verma');
    expect(good.entry.redactionApplied).toBe(true);

    const plan = resolveDemarcationWorkflow({ stateCode: 'UP' });
    const txt = buildDraftSummaryText(plan, [good.entry], ['ev-ror-certified']);
    expect(txt).toContain('NOT a government submission');
    expect(txt).toContain('***142');
    expect(txt).not.toContain('Suresh Verma');

    const json = JSON.parse(buildSafeJsonExport(plan, [good.entry], ['ev-ror-certified']));
    expect(json.jurisdiction.code).toBe('UP');
    expect(json.entries[0].maskedRef).toBe('***142');

    const csv = buildSafeCsvExport([
      { ...good.entry, notes: '=1+1 formula note' },
    ]);
    expect(csv).toContain('"\'=1+1 formula note"');
  });
});
