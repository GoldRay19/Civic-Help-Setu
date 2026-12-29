import { describe, expect, it } from 'vitest';
import {
  buildAdminSourceDraft,
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  createLocalProgressNote,
  evaluateSourceStatus,
  filterAuthorityDirectory,
  formatProgressExport,
  getDaysSinceVerified,
  resolveLegalAidRoute,
  summarizeSourceAudit,
} from './engine.js';
import { OFFICIAL_SOURCES, ELIGIBILITY_RULES, FEE_AND_DEADLINE_RULES } from './catalog.js';
import { validateSourceRecord } from './schema.js';

describe('legalAidDlsaNavigator catalog integrity', () => {
  it('ensures every official source passes schema validation with HTTPS .gov.in/.nic.in URLs', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `${source.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('links every eligibility rule and fee/deadline rule to an existing official source', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const rule of ELIGIBILITY_RULES) {
      expect(sourceIds.has(rule.sourceId), rule.id).toBe(true);
      expect(rule.jurisdiction).toBeTruthy();
      expect(rule.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const item of FEE_AND_DEADLINE_RULES) {
      expect(sourceIds.has(item.sourceId), item.id).toBe(true);
      expect(item.jurisdiction).toBeTruthy();
      expect(item.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('freshness and status evaluation', () => {
  it('automatically promotes verified records older than 180 days to outdated', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'dl-nalsa-directory');
    const age = getDaysSinceVerified(delhiSource.lastVerifiedAt, '2026-12-29');
    expect(age).toBeGreaterThan(180);
    const evalResult = evaluateSourceStatus(delhiSource, { referenceDate: '2026-12-29' });
    expect(evalResult.status).toBe('outdated');
    expect(evalResult.badge).toBe('[OUTDATED]');
  });

  it('surfaces conflicting, incomplete, and unavailable statuses explicitly', () => {
    const mhMirror = OFFICIAL_SOURCES.find((s) => s.id === 'mh-nalsa-mirror');
    const tn = OFFICIAL_SOURCES.find((s) => s.id === 'tn-nalsa-contacts');
    const other = OFFICIAL_SOURCES.find((s) => s.id === 'india-gov-states');

    expect(evaluateSourceStatus(mhMirror).status).toBe('conflicting');
    expect(evaluateSourceStatus(tn).status).toBe('incomplete');
    expect(evaluateSourceStatus(other).status).toBe('unavailable');
    expect(evaluateSourceStatus(null).status).toBe('unavailable');
  });
});

describe('jurisdiction-aware routing', () => {
  it('routes Supreme Court matters to SCLSC and High Court matters to HCLSC', () => {
    const sc = resolveLegalAidRoute({ stateId: 'maharashtra', matterType: 'supreme_court' });
    expect(sc.targetTier).toBe('national');
    expect(sc.primaryAuthority).toContain('SCLSC');

    const hc = resolveLegalAidRoute({ stateId: 'karnataka', matterType: 'high_court' });
    expect(hc.targetTier).toBe('state');
    expect(hc.primaryAuthority).toContain('High Court Legal Services Committee');
  });

  it('routes pre-litigation to TLSC and custody to DLSA/Prison Clinic with urgent flag', () => {
    const pre = resolveLegalAidRoute({ stateId: 'kerala', matterType: 'pre_litigation' });
    expect(pre.targetTier).toBe('taluk');
    expect(pre.urgentCustodyAlert).toBe(false);

    const custody = resolveLegalAidRoute({
      stateId: 'maharashtra',
      matterType: 'custody_prison',
      eligibilityRuleId: 'sec_12_g_custody',
    });
    expect(custody.targetTier).toBe('district');
    expect(custody.urgentCustodyAlert).toBe(true);
    expect(custody.hasFreshnessWarning).toBe(true); // MH mirror flagged [CONFLICT]
  });

  it('shows income threshold warning only for Section 12(h) and unsure categories', () => {
    const woman = resolveLegalAidRoute({ eligibilityRuleId: 'sec_12_c_woman_child' });
    expect(woman.incomeWarning).toBeNull();

    const income = resolveLegalAidRoute({ eligibilityRuleId: 'sec_12_h_income' });
    expect(income.incomeWarning).toContain('Section 12(h)');

    const trafficking = resolveLegalAidRoute({ eligibilityRuleId: 'sec_12_b_trafficking_begar' });
    expect(trafficking.sensitiveSafetyAlert).toBe(true);
  });

  it('falls back transparently for unindexed states', () => {
    const other = resolveLegalAidRoute({ stateId: 'other', matterType: 'civil_family' });
    expect(other.hasFreshnessWarning).toBe(true);
    expect(other.coverageNote).toContain('[UNAVAILABLE]');
  });
});

describe('directory filtering and checklists', () => {
  it('filters directory by state, tier, freshness, and query', () => {
    const outdated = filterAuthorityDirectory({ freshness: 'outdated' });
    expect(outdated.length).toBeGreaterThanOrEqual(1);
    expect(outdated.every((d) => d.evaluation.status === 'outdated')).toBe(true);

    const none = filterAuthorityDirectory({ query: 'zzz-does-not-exist-xyz' });
    expect(none).toHaveLength(0);
  });

  it('tailors document checklist for income vs category rules and matter types', () => {
    const incomeDocs = buildDocumentChecklist({
      eligibilityRuleId: 'sec_12_h_income',
      matterType: 'supreme_court',
    });
    expect(incomeDocs.some((d) => d.id === 'doc-income-proof')).toBe(true);
    expect(incomeDocs.some((d) => d.id === 'doc-appeal-record')).toBe(true);
    expect(incomeDocs.some((d) => d.id === 'doc-category-proof')).toBe(false);

    const custodyDocs = buildDocumentChecklist({
      eligibilityRuleId: 'sec_12_g_custody',
      matterType: 'custody_prison',
    });
    expect(custodyDocs.some((d) => d.id === 'doc-custody-papers')).toBe(true);
    expect(custodyDocs.some((d) => d.id === 'doc-category-proof')).toBe(true);
  });
});

describe('progress notes, admin drafts, correction reports, and exports', () => {
  it('validates progress note inputs and redacts sensitive data automatically', () => {
    const invalid = createLocalProgressNote({
      label: 'a',
      stageId: '',
      noteText: 'hi',
      nextFollowUpDate: '2026-02-31',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(3);

    const valid = createLocalProgressNote({
      label: 'Bail follow-up',
      stageId: 'under_scrutiny',
      noteText: 'Called clerk 9876543210 ref LSAMS-2026-9988',
      nextFollowUpDate: '2027-01-10',
    });
    expect(valid.ok).toBe(true);
    expect(valid.note.noteText).not.toContain('9876543210');
    expect(valid.note.noteText).toContain('[REDACTED_PHONE]');
    expect(valid.note.noteText).toContain('[REDACTED_LEGAL_REF]');
    expect(valid.note.redactedFlags.length).toBeGreaterThanOrEqual(1);

    const txt = formatProgressExport([valid.note], 'txt');
    expect(txt).toContain('NOT an official LSAMS status record');
    const json = JSON.parse(formatProgressExport([valid.note], 'json'));
    expect(json.notes).toHaveLength(1);
  });

  it('audits catalog sources and validates admin draft updates', () => {
    const audit = summarizeSourceAudit();
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.outdated).toBeGreaterThanOrEqual(1);
    expect(audit.counts.conflicting).toBeGreaterThanOrEqual(1);
    expect(audit.counts.incomplete).toBeGreaterThanOrEqual(1);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(1);

    const badDraft = buildAdminSourceDraft({
      id: 'INVALID ID!',
      title: 'x',
      authority: '',
      tier: 'planet',
      jurisdiction: '',
      sourceUrl: 'http://example.com',
      lastVerifiedAt: 'not-a-date',
      ruleVersion: '',
      freshnessState: 'fresh',
      dataKind: 'guess',
    });
    expect(badDraft.ok).toBe(false);
    expect(badDraft.errors.length).toBeGreaterThanOrEqual(6);

    const goodDraft = buildAdminSourceDraft({
      id: 'mh-pune-dlsa-ref',
      title: 'Pune DLSA Directory Entry',
      authority: 'DLSA Pune',
      tier: 'district',
      jurisdiction: 'Maharashtra — Pune',
      sourceUrl: 'https://legalservices.maharashtra.gov.in/?ref=abc',
      lastVerifiedAt: '2026-12-29',
      ruleVersion: '2026.12',
      freshnessState: 'verified',
      dataKind: 'official_reference',
      notes: 'Verified official listing link.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.sourceUrl).toBe('https://legalservices.maharashtra.gov.in/');
  });

  it('blocks PII without echoing it in citizen correction report drafts', () => {
    const pii = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://nalsa.gov.in/directory/',
      summary: 'My phone is 9876543210 and email user@example.com please fix.',
    });
    expect(pii.ok).toBe(false);
    expect(pii.errors[0]).not.toContain('9876543210');
    expect(pii.errors[0]).not.toContain('user@example.com');

    const badUrl = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://unofficial-blog.example.com',
      summary: 'Please update the broken district directory link listed here.',
    });
    expect(badUrl.ok).toBe(false);

    const ok = buildCorrectionReportDraft({
      issueType: 'missing_district',
      geography: 'Assam — Kamrup',
      officialUrl: 'https://nalsa.gov.in/directory/',
      summary: 'District legal services authority listing needs to be indexed.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.draft.deliveryMode).toBe('LOCAL_UNSENT_DRAFT_ONLY');
  });
});
