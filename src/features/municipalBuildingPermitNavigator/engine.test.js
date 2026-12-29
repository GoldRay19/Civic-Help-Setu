import { describe, expect, it } from 'vitest';
import {
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
} from './catalog.js';
import {
  buildInspectionChecklist,
  buildSafeExport,
  buildSourceUpdateDraft,
  decodeScrutinyRemarks,
  evaluateSourceFreshness,
  evaluateStageDependencies,
  filterOfficialSources,
  resolvePermitWorkflow,
} from './engine.js';
import { validateSourceRecord } from './schema.js';

describe('catalog integrity', () => {
  it('validates every record in OFFICIAL_SOURCES against schema rules', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateSourceRecord(source);
      expect(result.errors, `Source ${source.id} failed`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('has unique source IDs and unique jurisdiction IDs', () => {
    expect(new Set(OFFICIAL_SOURCES.map((s) => s.id)).size).toBe(OFFICIAL_SOURCES.length);
    expect(new Set(JURISDICTIONS.map((j) => j.id)).size).toBe(JURISDICTIONS.length);
  });

  it('surfaces all 7 freshness statuses transparently across the catalog', () => {
    const view = filterOfficialSources(OFFICIAL_SOURCES, { referenceDate: REFERENCE_DATE });
    expect(view.healthCounts.verified).toBeGreaterThan(0);
    expect(view.healthCounts.aging).toBeGreaterThan(0);
    expect(view.healthCounts.stale).toBeGreaterThan(0);
    expect(view.healthCounts.expired).toBeGreaterThan(0);
    expect(view.healthCounts.missing).toBeGreaterThan(0);
    expect(view.healthCounts.conflicting).toBeGreaterThan(0);
    expect(view.healthCounts.unavailable).toBeGreaterThan(0);
  });
});

describe('evaluateSourceFreshness', () => {
  const base = {
    id: 'test-src',
    sourceUrl: 'https://mcdonline.nic.in/',
    lastVerifiedDate: '2026-12-20',
    catalogStatus: 'active',
  };

  it('classifies verified, aging, stale, and expired windows accurately', () => {
    expect(evaluateSourceFreshness(base, '2026-12-29').status).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-08-20' }, '2026-12-29').status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-04-10' }, '2026-12-29').status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2025-11-15' }, '2026-12-29').status).toBe('expired');
  });

  it('flags future verification date as conflicting and blank/invalid URL as missing', () => {
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2027-01-05' }, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: '' }, '2026-12-29').status).toBe('missing');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: 'http://mcdonline.nic.in/' }, '2026-12-29').status).toBe('missing');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: 'https://evil.example.org/' }, '2026-12-29').status).toBe('missing');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-02-30' }, '2026-12-29').status).toBe('missing');
    expect(evaluateSourceFreshness({ ...base, catalogStatus: 'unavailable' }, '2026-12-29').status).toBe('unavailable');
  });
});

describe('resolvePermitWorkflow branching & jurisdiction differences', () => {
  it('returns structured error for invalid jurisdiction, category, path, or date', () => {
    expect(resolvePermitWorkflow({ jurisdictionId: 'nope' }).ok).toBe(false);
    expect(resolvePermitWorkflow({ buildingCategoryId: 'spaceship' }).ok).toBe(false);
    expect(resolvePermitWorkflow({ applicationPath: 'auto_approve' }).ok).toBe(false);
    expect(resolvePermitWorkflow({ referenceDate: '2026-02-31' }).ok).toBe(false);
  });

  it('includes revised-drawings stage conditionally on deficiency or revised_plan path', () => {
    const cleanNew = resolvePermitWorkflow({ applicationPath: 'new_plan', hasDeficiencies: false });
    expect(cleanNew.stages.some((s) => s.id === 'revised-drawings')).toBe(false);

    const defNew = resolvePermitWorkflow({ applicationPath: 'new_plan', hasDeficiencies: true });
    expect(defNew.stages.some((s) => s.id === 'revised-drawings')).toBe(true);
    const sanction = defNew.stages.find((s) => s.id === 'sanction-commencement');
    expect(sanction.dependsOn).toContain('revised-drawings');

    const revPath = resolvePermitWorkflow({ applicationPath: 'revised_plan' });
    expect(revPath.stages.some((s) => s.id === 'revised-drawings')).toBe(true);
    expect(revPath.stages.some((s) => s.id === 'completion-occupancy')).toBe(false);
  });

  it('separates Mumbai IOD/CC commencement ambiguity, Gujarat BUP, Bengaluru conflict, and Panchayat missing status', () => {
    const mumbai = resolvePermitWorkflow({ jurisdictionId: 'mumbai-mcgm' });
    expect(mumbai.jurisdiction.localTerms.ambiguityWarning).toMatch(/Commencement Certificate/i);
    expect(mumbai.jurisdiction.localTerms.occupancyDoc).toMatch(/OC/);

    const gujarat = resolvePermitWorkflow({ jurisdictionId: 'gujarat-enagar' });
    expect(gujarat.jurisdiction.localTerms.occupancyDoc).toMatch(/BUP/);

    const blr = resolvePermitWorkflow({ jurisdictionId: 'bengaluru-gba' });
    expect(blr.jurisdiction.status).toBe('conflicting');
    expect(blr.dataHealth.conflicting).toBeGreaterThanOrEqual(1);

    const gp = resolvePermitWorkflow({ jurisdictionId: 'gram-panchayat-other' });
    expect(gp.jurisdiction.status).toBe('missing');
    expect(gp.dataHealth.missing).toBeGreaterThanOrEqual(1);
    expect(gp.fees.every((f) => f.publishedAmount === null && f.status === 'missing')).toBe(true);
  });

  it('enforces hard safety invariants and never marks approval/submission true', () => {
    const wf = resolvePermitWorkflow({ jurisdictionId: 'telangana-tgbpass' });
    expect(wf.safeguards.governmentAffiliated).toBe(false);
    expect(wf.safeguards.applicationSubmitted).toBe(false);
    expect(wf.safeguards.approvalGuaranteed).toBe(false);
    expect(wf.safeguards.livePortalConnected).toBe(false);
  });

  it('elevates fire consultant for high-rise/assembly and surfaces missing aviation overlay link', () => {
    const wf = resolvePermitWorkflow({
      buildingCategoryId: 'high-rise-assembly',
      overlays: ['aviation', 'heritage', 'fire_assembly'],
    });
    const fire = wf.certifications.find((c) => c.id === 'fire-mep-consultant');
    expect(fire.applicability).toBe('required');
    const aviation = wf.activeOverlays.find((o) => o.id === 'aviation');
    expect(aviation.source.freshness.status).toBe('missing');
  });

  it('detects blocked and out-of-order stage dependencies', () => {
    const wf = resolvePermitWorkflow({ applicationPath: 'new_plan' });
    const evaluated = evaluateStageDependencies(['completion-occupancy'], wf.stages);
    const oc = evaluated.find((s) => s.id === 'completion-occupancy');
    expect(oc.dependencyStatus).toBe('out_of_order');
    expect(oc.missingPrerequisites).toContain('stage-inspections');

    const first = evaluated.find((s) => s.id === 'jurisdiction-eligibility');
    expect(first.dependencyStatus).toBe('ready');
    const second = evaluated.find((s) => s.id === 'professional-design');
    expect(second.dependencyStatus).toBe('blocked');
  });
});

describe('scrutiny remarks, inspection checklist, filtering, draft & exports', () => {
  it('matches scrutiny remarks, redacts PII, and flags risky approval wording', () => {
    const decoded = decodeScrutinyRemarks(
      'Setback objection for owner: Test Person phone 9800000001; agent said guaranteed approval'
    );
    expect(decoded.hasMatches).toBe(true);
    expect(decoded.requiresRevisedDrawings).toBe(true);
    expect(decoded.redactionOccurred).toBe(true);
    expect(decoded.sanitizedQueryPreview).not.toContain('9800000001');
    expect(decoded.riskyPhrases.length).toBeGreaterThan(0);
    expect(decoded.complianceConfirmed).toBe(false);
    expect(decoded.approvalGuaranteed).toBe(false);
  });

  it('handles unmatched scrutiny text honestly', () => {
    const decoded = decodeScrutinyRemarks('miscellaneous clerical remark xyz');
    expect(decoded.hasMatches).toBe(false);
    expect(decoded.advisory).toMatch(/No preset remark category matched/i);
  });

  it('tailors inspection checklist for fire, rera, and heritage overlays', () => {
    const list = buildInspectionChecklist({
      applicationPath: 'occupancy_certificate',
      buildingCategoryId: 'multi-storey-commercial',
      overlays: ['fire_assembly', 'rera_project', 'heritage'],
    });
    expect(list.some((i) => i.id === 'insp-fire-noc-final')).toBe(true);
    expect(list.some((i) => i.id === 'insp-rera-disclosure')).toBe(true);
    expect(list.some((i) => i.id === 'insp-heritage-compliance')).toBe(true);
  });

  it('filters official sources by jurisdiction scope, status, and search query', () => {
    const res = filterOfficialSources(OFFICIAL_SOURCES, {
      jurisdictionId: 'mumbai-mcgm',
      searchQuery: 'autodcr',
    });
    expect(res.items).toHaveLength(1);
    expect(res.items[0].id).toBe('mumbai-mcgm-autodcr');

    const empty = filterOfficialSources(OFFICIAL_SOURCES, { searchQuery: 'zzzz-not-found-999' });
    expect(empty.items).toHaveLength(0);
  });

  it('builds a valid LOCAL_UNSENT_DRAFT and rejects invalid host/future date', () => {
    const bad = buildSourceUpdateDraft({
      authority: 'Test Authority',
      jurisdiction: 'Delhi',
      title: 'Fake Link',
      sourceUrl: 'https://mcdonline.nic.in.evil.org/',
      ruleVersion: 'v1',
      lastVerifiedDate: '2027-01-01',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const good = buildSourceUpdateDraft({
      authority: 'Municipal Corporation of Delhi',
      jurisdiction: 'Delhi (MCD wards)',
      title: 'MCD OBPS Notice',
      sourceUrl: 'https://mcdonline.nic.in/',
      ruleVersion: 'MCD-2026-r2',
      lastVerifiedDate: '2026-12-28',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.mode).toBe('LOCAL_UNSENT_DRAFT');
    expect(good.draft.sentToServer).toBe(false);
  });

  it('exports safe JSON, TXT, and CWE-1236-protected CSV stripping upload keys', () => {
    const wf = resolvePermitWorkflow({ jurisdictionId: 'delhi-mcd' });
    const notes = [
      {
        title: '=HYPERLINK("https://evil.example","Click")',
        stageId: 'scrutiny-queries',
        maskedReference: 'PLAN-2026-XX',
        targetDate: '2026-12-30',
        summary: 'Call 9800000002 about BP-2026-12345',
        file: { name: 'secret.pdf' },
        base64: 'AAAA',
      },
    ];
    const csv = buildSafeExport({ format: 'csv', workflow: wf, notes });
    expect(csv.content).toContain(`"'=HYPERLINK`);
    expect(csv.content).not.toContain('9800000002');
    expect(csv.content).not.toContain('BP-2026-12345');
    expect(csv.content).not.toContain('secret.pdf');

    const json = JSON.parse(buildSafeExport({ format: 'json', workflow: wf, notes }).content);
    expect(json.notGovernmentPortal).toBe(true);
    expect(json.applicationSubmitted).toBe(false);
    expect(json.localNotes[0].file).toBeUndefined();
    expect(json.localNotes[0].summary).not.toContain('9800000002');

    const txt = buildSafeExport({ format: 'txt', workflow: wf, notes }).content;
    expect(txt).toContain('Not a government portal');
  });
});
