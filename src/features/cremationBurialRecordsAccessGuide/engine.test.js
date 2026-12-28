import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildRedactedSummary,
  daysSinceIso,
  evaluateSourceStatus,
  filterSources,
  getEscalationRoutes,
  getProcessStagesWithProvenance,
  resolveAuthorityPathway,
  summarizeDataHealth,
  validateEnquiryDraft,
} from './engine.js';

describe('cremationBurialRecordsAccessGuide engine', () => {
  it('calculates ISO date age and flags outdated (>180 days), conflicting, unavailable, and incomplete entries', () => {
    expect(daysSinceIso('2026-12-01', '2026-12-28')).toBe(27);
    expect(daysSinceIso('invalid', '2026-12-28')).toBeNull();

    const outdated = OFFICIAL_SOURCES.find((s) => s.id === 'demo-outdated-rule');
    const conflicting = OFFICIAL_SOURCES.find((s) => s.id === 'demo-conflicting-custody');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'demo-unavailable-portal');
    const incomplete = OFFICIAL_SOURCES.find((s) => s.id === 'demo-incomplete-notice');
    const fresh = OFFICIAL_SOURCES.find((s) => s.id === 'src-crs');

    expect(evaluateSourceStatus(outdated).badge).toBe('[OUTDATED]');
    expect(evaluateSourceStatus(conflicting).badge).toBe('[CONFLICT]');
    expect(evaluateSourceStatus(unavailable).badge).toBe('[UNAVAILABLE]');
    expect(evaluateSourceStatus(incomplete).badge).toBe('[INCOMPLETE]');
    expect(evaluateSourceStatus(fresh).badge).toBe('[VERIFIED]');
  });

  it('routes central, state, district, and local-body variations accurately', () => {
    const delhi = resolveAuthorityPathway({
      stateId: 'delhi',
      managingBody: 'municipal_corp',
      recordType: 'cremation_slip',
      registerStatus: 'recent_within_1yr',
    });
    expect(delhi.provenance.sourceUrl).toBe('https://mcdonline.nic.in/portal');
    expect(delhi.primaryTier).toBe('local_body');

    const cantt = resolveAuthorityPathway({
      stateId: 'delhi',
      managingBody: 'cantonment',
      recordType: 'burial_register',
    });
    expect(cantt.provenance.sourceUrl).toBe('https://cantt.gov.in/');
    expect(cantt.primaryAuthority).toContain('Cantonment Board');

    const waqf = resolveAuthorityPathway({
      stateId: 'maharashtra',
      managingBody: 'waqf_or_trust',
      recordType: 'burial_register',
    });
    expect(waqf.provenance.sourceUrl).toBe('https://waqf.gov.in/');

    const upRural = resolveAuthorityPathway({
      stateId: 'uttar_pradesh',
      managingBody: 'gram_panchayat',
      recordType: 'land_vs_register',
    });
    expect(upRural.primaryTier).toBe('district');
    expect(upRural.separationWarning).toContain('does NOT prove land title');
    expect(upRural.secondaryAuthorities.some((a) => a.includes('Bhulekh'))).toBe(true);
  });

  it('surfaces incomplete, conflicting, and unavailable uncertainty flags transparently', () => {
    const unlisted = resolveAuthorityPathway({
      stateId: 'national_generic',
      managingBody: 'unsure',
      recordType: 'death_cert_link',
      registerStatus: 'record_missing_or_denied',
    });
    const codes = unlisted.uncertaintyFlags.map((f) => f.code);
    expect(codes).toContain('incomplete');
    expect(codes).toContain('conflicting');
    expect(codes).toContain('unavailable');
    expect(unlisted.separationWarning).toContain('RBD Act, 1969');
  });

  it('tailors document checklists by record type, managing body, and archive status', () => {
    const basic = buildDocumentChecklist({
      recordType: 'cremation_slip',
      managingBody: 'municipal_corp',
      registerStatus: 'recent_within_1yr',
    });
    expect(basic.some((i) => i.id === 'doc-archived-transfer')).toBe(false);
    expect(basic.some((i) => i.id === 'doc-cantt-office')).toBe(false);

    const archivedCantt = buildDocumentChecklist({
      recordType: 'land_vs_register',
      managingBody: 'cantonment',
      registerStatus: 'older_archived',
    });
    expect(archivedCantt.some((i) => i.id === 'doc-archived-transfer')).toBe(true);
    expect(archivedCantt.some((i) => i.id === 'doc-cantt-office')).toBe(true);
    expect(archivedCantt.some((i) => i.id === 'doc-land-separation')).toBe(true);
  });

  it('enriches process stages and escalation ladder with provenance and jurisdiction rules', () => {
    const stages = getProcessStagesWithProvenance();
    expect(stages).toHaveLength(5);
    stages.forEach((s) => {
      expect(s.provenance.sourceUrl).toMatch(/^https:\/\//);
      expect(s.provenance.ruleVersion).toBeTruthy();
      expect(s.provenance.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    const upEscalation = getEscalationRoutes({ stateId: 'uttar_pradesh', managingBody: 'municipal_corp' });
    expect(upEscalation.find((r) => r.level === 4).provenance.sourceUrl).toBe('https://jansunwai.up.nic.in/');
    expect(upEscalation.find((r) => r.level === 5).note).toContain('State RTI');

    const canttEscalation = getEscalationRoutes({ stateId: 'delhi', managingBody: 'cantonment' });
    expect(canttEscalation.find((r) => r.level === 5).note).toContain('rtionline.gov.in');
  });

  it('filters sources and summarizes data health across official and demo entries', () => {
    const health = summarizeDataHealth();
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.demoCount).toBe(4);
    expect(health.officialCount).toBe(OFFICIAL_SOURCES.length - 4);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);

    const onlyDemo = filterSources(OFFICIAL_SOURCES, { dataKind: 'illustrative_demo' });
    expect(onlyDemo).toHaveLength(4);
    expect(filterSources(OFFICIAL_SOURCES, { query: 'bbmp' })).toHaveLength(1);
  });

  it('redacts sensitive details in enquiry summaries and correction report drafts', () => {
    const badDraft = validateEnquiryDraft({
      notes: 'Call 9876543210 OTP: 482913 deceased name: Sample Person',
      files: [{ name: 'scan.pdf' }],
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.length).toBeGreaterThan(0);
    expect(badDraft.sensitiveIssues.length).toBeGreaterThan(0);

    const summary = buildRedactedSummary({
      inputs: { stateId: 'delhi', managingBody: 'municipal_corp', recordType: 'cremation_slip' },
      checkedDocIds: ['doc-facility-id'],
      draft: {
        facilityLabel: 'Zone B Facility',
        notes: 'Contact 9876543210 or mail test@example.org IFSC SBIN0001234',
        attachments: ['secret.jpg'],
      },
    });
    expect(summary.officialStatus).toBe('local_preparation_guide_not_submitted');
    expect(summary.notes).not.toContain('9876543210');
    expect(summary.notes).not.toContain('test@example.org');
    expect(summary.notes).not.toContain('SBIN0001234');
    expect(summary.redactedFields).toContain('attachments');

    const badCorr = buildCorrectionReportDraft({ issueType: 'outdated_url', geography: '', summary: 'short' });
    expect(badCorr.ok).toBe(false);

    const goodCorr = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Delhi MCD Ward',
      officialUrl: 'https://mcdonline.nic.in/portal',
      summary: 'Updated portal notice path reported; call 9876543210 for reference.',
    });
    expect(goodCorr.ok).toBe(true);
    expect(goodCorr.payload.summary).not.toContain('9876543210');
  });
});
