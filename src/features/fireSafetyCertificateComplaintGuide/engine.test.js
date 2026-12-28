import { describe, it, expect } from 'vitest';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildEscalationLadder,
  buildRedactedSummaryExport,
  evaluateSourceFreshness,
  filterSources,
  resolveAuthorityPathway,
  resolveProcessStages,
  summarizeSourceHealth,
  validateObservationNotes,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks verified records within 180 days as verified', () => {
    const res = evaluateSourceFreshness(
      { freshnessState: 'verified', lastVerifiedAt: '2026-10-01' },
      '2026-12-28',
    );
    expect(res.state).toBe('verified');
    expect(res.isStale).toBe(false);
    expect(res.badge.code).toBe('[VERIFIED]');
  });

  it('automatically marks records older than 180 days as outdated', () => {
    const res = evaluateSourceFreshness(
      { freshnessState: 'verified', lastVerifiedAt: '2026-03-01' },
      '2026-12-28',
    );
    expect(res.state).toBe('outdated');
    expect(res.isStale).toBe(true);
    expect(res.badge.code).toBe('[OUTDATED]');
    expect(res.ageDays).toBeGreaterThan(180);
  });

  it('preserves conflicting, incomplete, and unavailable states', () => {
    expect(
      evaluateSourceFreshness({ freshnessState: 'conflicting', lastVerifiedAt: '2026-12-28' }, '2026-12-28').badge.code,
    ).toBe('[CONFLICT]');
    expect(
      evaluateSourceFreshness({ freshnessState: 'incomplete', lastVerifiedAt: '2026-12-28' }, '2026-12-28').badge.code,
    ).toBe('[INCOMPLETE]');
    expect(
      evaluateSourceFreshness({ freshnessState: 'unavailable', lastVerifiedAt: null }, '2026-12-28').badge.code,
    ).toBe('[UNAVAILABLE]');
  });
});

describe('resolveAuthorityPathway', () => {
  it('routes Mumbai to local_body Mumbai Fire Brigade and exposes outdated freshness', () => {
    const pathway = resolveAuthorityPathway(
      {
        jurisdictionId: 'maharashtra_mumbai',
        goalId: 'verify_certificate',
        buildingCategoryId: 'business_office',
        recordStateId: 'unknown',
      },
      '2026-12-28',
    );
    expect(pathway.tierMeta.id).toBe('local_body');
    expect(pathway.primaryAuthorityName).toContain('Mumbai Fire Brigade');
    expect(pathway.provenance.sourceUrl).toBe('https://mahafireservice.gov.in/');
    expect(pathway.provenance.freshness.state).toBe('outdated');
    expect(pathway.fourTierBreakdown).toHaveLength(4);
  });

  it('routes Cantonment areas to central Cantonment Board with conflicting advisory', () => {
    const pathway = resolveAuthorityPathway({
      jurisdictionId: 'cantonment_area',
      goalId: 'file_inspection_complaint',
      buildingCategoryId: 'mixed_use',
      recordStateId: 'conflicting_records',
    });
    expect(pathway.tierMeta.id).toBe('central');
    expect(pathway.primaryAuthorityName).toContain('Cantonment Board');
    expect(pathway.advisories.some((a) => a.badge === '[CONFLICT]')).toBe(true);
    expect(pathway.advisories.some((a) => a.badge === '[MIXED-USE]')).toBe(true);
  });

  it('routes UP to district tier with incomplete advisory', () => {
    const pathway = resolveAuthorityPathway({
      jurisdictionId: 'uttar_pradesh',
      goalId: 'followup_stalled_complaint',
      recordStateId: 'not_found_online',
    });
    expect(pathway.tierMeta.id).toBe('district');
    expect(pathway.provenance.sourceUrl).toBe('https://pgportal.gov.in/');
    expect(pathway.advisories.some((a) => a.badge === '[INCOMPLETE]')).toBe(true);
    expect(pathway.advisories.some((a) => a.badge === '[NOT FOUND]')).toBe(true);
  });

  it('falls back safely for unknown / unlisted jurisdictions without throwing', () => {
    const pathway = resolveAuthorityPathway({
      jurisdictionId: 'non_existent_state',
      recordStateId: 'listed_expired_or_pending',
    });
    expect(pathway.jurisdiction.id).toBe('unlisted_state_district');
    expect(pathway.provenance.freshness.state).toBe('unavailable');
    expect(pathway.advisories.some((a) => a.badge === '[RENEWAL]')).toBe(true);
  });
});

describe('checklist, stages, escalation, and sources', () => {
  it('includes Form B checklist item only for Maharashtra', () => {
    const mh = buildDocumentChecklist({ goalId: 'verify_certificate', jurisdictionId: 'maharashtra_mumbai' });
    const dl = buildDocumentChecklist({ goalId: 'verify_certificate', jurisdictionId: 'delhi_nct' });
    expect(mh.some((i) => i.id === 'doc_form_b_awareness')).toBe(true);
    expect(dl.some((i) => i.id === 'doc_form_b_awareness')).toBe(false);
  });

  it('returns 5 process stages and 4 escalation levels with clean provenance context', () => {
    const stages = resolveProcessStages('karnataka_bengaluru');
    expect(stages).toHaveLength(5);
    expect(stages[1].jurisdictionContext).toContain('Fire Clearance Certificate');

    const ladder = buildEscalationLadder('delhi_nct');
    expect(ladder).toHaveLength(4);
    expect(ladder[3].portalUrl).toBe('https://pgportal.gov.in/');
  });

  it('filters sources accurately and summarizes catalog health', () => {
    const health = summarizeSourceHealth('2026-12-28');
    expect(health.total).toBeGreaterThan(10);
    expect(health.illustrativeDemo).toBe(2);
    expect(health.outdated).toBeGreaterThanOrEqual(5);
    expect(health.conflicting).toBeGreaterThanOrEqual(2);

    const centralOnly = filterSources({ tier: 'central' }, '2026-12-28');
    expect(centralOnly.every((s) => s.tier === 'central')).toBe(true);

    const empty = filterSources({ query: 'zzzz-no-such-authority-xyz' }, '2026-12-28');
    expect(empty).toHaveLength(0);
  });
});

describe('redaction, export, and correction report drafts', () => {
  it('flags and redacts sensitive observation notes', () => {
    const check = validateObservationNotes(
      'Call 9876543210 or email citizen@example.com about FSC/2025/DL/12345 at Flat B-402 OTP 123456',
    );
    expect(check.hasSensitive).toBe(true);
    expect(check.redactedText).not.toContain('9876543210');
    expect(check.redactedText).not.toContain('citizen@example.com');
    expect(check.redactedText).not.toContain('FSC/2025/DL/12345');
    expect(check.redactedText).not.toContain('B-402');
    expect(check.redactedText).not.toContain('123456');
  });

  it('exports redacted .txt and .json summaries stripping disallowed uploads', () => {
    const txt = buildRedactedSummaryExport(
      {
        jurisdictionId: 'delhi_nct',
        goalId: 'file_inspection_complaint',
        checkedIds: ['doc_building_identifier'],
        notes: 'Contact 9876543210 near main market exit',
        attachment: { name: 'secret.pdf', size: 1200, type: 'application/pdf' },
      },
      'txt',
    );
    expect(txt).toContain('NOT a government filing');
    expect(txt).toContain('Dial 101');
    expect(txt).not.toContain('9876543210');

    const json = JSON.parse(
      buildRedactedSummaryExport({ jurisdictionId: 'delhi_nct', notes: 'PAN ABCDE1234F' }, 'json'),
    );
    expect(json.redactedNotes).not.toContain('ABCDE1234F');
    expect(json.redactedNotes).toContain('[REDACTED_PAN]');
  });

  it('validates correction reports and generates local redacted drafts', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'x',
      officialUrl: 'http://insecure.com',
      summary: 'too short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.geography).toBeTruthy();
    expect(bad.errors.officialUrl).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();

    const good = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Bengaluru, Karnataka',
      officialUrl: 'https://ksfes.karnataka.gov.in/',
      summary: 'Portal path updated for FCC renewal check. Do not call 9876543210.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.status).toBe('LOCAL_UNSENT_DRAFT');
    expect(good.draft.redactionApplied).toBe(true);
    expect(good.draft.summary).not.toContain('9876543210');
  });
});
