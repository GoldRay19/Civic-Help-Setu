import { describe, expect, it } from 'vitest';
import { DEFAULT_REFERENCE_DATE, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildPathwayPlan,
  evaluateSourceFreshness,
  exportLocalNotesCsv,
  exportLocalNotesJson,
  exportPathwaySummaryText,
  filterOfficialSources,
  summarizeSourceHealth,
  validateLocalNoteDraft,
} from './engine.js';

describe('source freshness evaluation (#6953)', () => {
  it('flags verified, aging, stale (>180d), incomplete, conflicting, and unavailable entries accurately', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);

    const agingSample = evaluateSourceFreshness(
      {
        sourceUrl: 'https://pgportal.gov.in/',
        lastVerifiedDate: '2026-09-01',
        declaredStatus: 'verified',
      },
      '2026-12-28',
    );
    expect(agingSample.status).toBe('aging');
    expect(agingSample.needsCaution).toBe(true);

    const blocked = evaluateSourceFreshness(
      { sourceUrl: 'http://pgportal.gov.in/', lastVerifiedDate: '2026-12-20' },
      '2026-12-28',
    );
    expect(blocked.status).toBe('unavailable');
    expect(blocked.safeUrl).toBeNull();
  });

  it('filters sources by state, tier, status, and keyword deterministically', () => {
    const staleOnly = filterOfficialSources(
      OFFICIAL_SOURCES,
      { status: 'stale' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(staleOnly.some((s) => s.id === 'up-bhulekh')).toBe(true);

    const centralOnly = filterOfficialSources(
      OFFICIAL_SOURCES,
      { tier: 'central', query: 'rlda' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(centralOnly.some((s) => s.id === 'central-rlda')).toBe(true);

    const empty = filterOfficialSources(
      OFFICIAL_SOURCES,
      { query: 'nonexistent-portal-999' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(empty).toHaveLength(0);
  });
});

describe('jurisdiction-aware pathway routing (#6953)', () => {
  it('routes central corridor land to central authorities with relevant statutory portals', () => {
    const plan = buildPathwayPlan({
      stateCode: 'KA',
      landCategoryId: 'central_corridor',
      localBodyType: 'municipal_corporation',
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(plan.primaryTier).toBe('central');
    expect(plan.primaryAuthority).toContain('Central Land Custodian');
    expect(plan.relevantSources.some((s) => s.id === 'central-morth')).toBe(true);
    expect(plan.relevantSources.some((s) => s.id === 'central-rlda')).toBe(true);
  });

  it('represents state, district, and local-body differences plus data-quality alerts', () => {
    const upPlan = buildPathwayPlan({
      stateCode: 'UP',
      landCategoryId: 'village_commons',
      localBodyType: 'gram_panchayat',
    });
    expect(upPlan.primaryTier).toBe('local_body');
    expect(upPlan.primaryAuthority).toContain('Gram Sabha');
    expect(upPlan.dataQualityAlerts.some((a) => a.status === 'stale')).toBe(true);

    const dlPlan = buildPathwayPlan({
      stateCode: 'DL',
      landCategoryId: 'municipal_public_space',
      localBodyType: 'municipal_corporation',
    });
    expect(dlPlan.dataQualityAlerts.some((a) => a.status === 'conflicting')).toBe(true);

    const mpPlan = buildPathwayPlan({
      stateCode: 'MP',
      landCategoryId: 'revenue_govt_land',
    });
    expect(mpPlan.dataQualityAlerts.some((a) => a.status === 'incomplete')).toBe(true);

    const odPlan = buildPathwayPlan({
      stateCode: 'OD',
      landCategoryId: 'revenue_govt_land',
    });
    expect(odPlan.dataQualityAlerts.some((a) => a.status === 'unavailable')).toBe(true);
  });

  it('handles urgent safety hazard, record mismatch, and anonymous guidance flags', () => {
    const plan = buildPathwayPlan({
      stateCode: 'TN',
      landCategoryId: 'municipal_public_space',
      issueTypeId: 'urgent_hazard',
      hasRecordMismatch: true,
      preferAnonymous: true,
    });
    expect(plan.isUrgent).toBe(true);
    expect(plan.safetyNotice).toContain('112');
    expect(plan.showMismatchGuidance).toBe(true);
    expect(plan.primaryTier).toBe('district');
    expect(plan.privacyGuidance).toContain('Anonymous');
    expect(plan.recommendedDocuments.some((d) => d.id === 'doc-rti-draft')).toBe(true);
  });
});

describe('local note validation, correction drafts, and exports (#6953)', () => {
  it('validates duplicate references, future dates, and redacts sensitive text in saved notes', () => {
    const badFuture = validateLocalNoteDraft(
      {
        maskedRef: 'REV-****-101',
        shortTitle: 'Test record check',
        notedDate: '2027-01-01',
      },
      [],
      '2026-12-28',
    );
    expect(badFuture.valid).toBe(false);

    const valid = validateLocalNoteDraft(
      {
        maskedRef: 'REV-****-101',
        stateCode: 'MH',
        shortTitle: 'Check plot boundary',
        factualNotes: 'owner: Private Name, phone 9876543210, office confirmed pending survey.',
        notedDate: '2026-12-20',
      },
      [],
      '2026-12-28',
    );
    expect(valid.valid).toBe(true);
    expect(valid.redactedKeys).toContain('party_name');
    expect(valid.redactedKeys).toContain('phone');
    expect(valid.note.factualNotes).not.toContain('9876543210');
    expect(valid.note.officiallyConfirmed).toBe(false);

    const duplicate = validateLocalNoteDraft(
      {
        maskedRef: 'rev-****-101',
        shortTitle: 'Duplicate ref',
        notedDate: '2026-12-21',
      },
      [valid.note],
      '2026-12-28',
    );
    expect(duplicate.valid).toBe(false);
  });

  it('builds redacted local-only correction drafts and validates suggested HTTPS URL', () => {
    const badUrl = buildCorrectionReportDraft({
      sourceId: 'up-bhulekh',
      description: 'Portal URL redirected to a new domain.',
      suggestedUrl: 'http://insecure.example.com',
    });
    expect(badUrl.valid).toBe(false);

    const good = buildCorrectionReportDraft({
      sourceId: 'up-bhulekh',
      issueType: 'outdated_url',
      suggestedUrl: 'https://upbhulekh.gov.in/',
      description: 'Updated circular checked; contact complainant: Hidden Person.',
    });
    expect(good.valid).toBe(true);
    expect(good.hadSensitiveData).toBe(true);
    expect(good.report.transmitted).toBe(false);
    expect(good.report.description).not.toContain('Hidden Person');
  });

  it('exports formula-safe CSV, redacted JSON, and offline plain-text summary packet', () => {
    const notes = [
      {
        id: 'n1',
        maskedRef: 'REV-****-101',
        stateCode: 'MH',
        districtLabel: '=DANGEROUS()',
        landCategoryId: 'revenue_govt_land',
        stageId: 'record_lookup',
        shortTitle: 'Check @SUM(1,2)',
        factualNotes: 'email user@example.org',
        notedDate: '2026-12-20',
        provenance: 'user_entered',
        isIllustrativeSample: false,
        officiallyConfirmed: false,
      },
    ];
    const csv = exportLocalNotesCsv(notes);
    expect(csv).toContain('"\'=DANGEROUS()"');
    expect(csv).not.toContain('user@example.org');

    const json = JSON.parse(exportLocalNotesJson(notes));
    expect(json.entries[0].officiallyConfirmed).toBe(false);
    expect(json.entries[0].factualNotes).toContain('[REDACTED-EMAIL]');

    const text = exportPathwaySummaryText(buildPathwayPlan({ stateCode: 'MH' }));
    expect(text).toContain('NOT A GOVERNMENT SERVICE');
    expect(text).toContain('Mahabhumi');
  });
});
