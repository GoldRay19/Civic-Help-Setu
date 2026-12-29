import { describe, expect, it } from 'vitest';
import {
  buildAdminAuditCsv,
  buildDuplicateReportDraft,
  buildExportJson,
  buildExportText,
  computeSourceKpis,
  evaluateAllSources,
  resolvePensionWorkflow,
} from './engine.js';

describe('resolvePensionWorkflow branching and provenance', () => {
  it('routes central NSAP duplicate record with authorities, checklist, and sources', () => {
    const plan = resolvePensionWorkflow({
      jurisdictionId: 'central_nsap',
      schemeId: 'ignoaps_old_age',
      issueTrack: 'duplicate_record',
      holdReasonId: 'duplicate_flag',
      duplicateScenarioId: 'self_duplicate_entry',
    });
    expect(plan.ok).toBe(true);
    expect(plan.authorities.some((a) => a.id === 'auth_local_nodal')).toBe(true);
    expect(plan.authorities.some((a) => a.id === 'auth_cpgrams')).toBe(true);
    expect(plan.checklist.some((c) => c.id === 'doc_epfo_ppo')).toBe(false);
    expect(plan.activeSources.length).toBeGreaterThan(0);
  });

  it('routes EPFO EPS-95 to EPFiGMS and includes PPO checklist item', () => {
    const plan = resolvePensionWorkflow({
      jurisdictionId: 'maharashtra',
      schemeId: 'epfo_eps95',
      issueTrack: 'pension_hold_resolution',
      holdReasonId: 'life_certificate_missing',
    });
    expect(plan.ok).toBe(true);
    expect(plan.authorities.some((a) => a.id === 'auth_epfo')).toBe(true);
    expect(plan.authorities.some((a) => a.id === 'auth_local_nodal')).toBe(false);
    expect(plan.checklist.some((c) => c.id === 'doc_epfo_ppo')).toBe(true);
    expect(plan.checklist.some((c) => c.id === 'doc_life_cert_receipt')).toBe(true);
  });

  it('shows UNAVAILABLE transparency warning for other_state_ut', () => {
    const plan = resolvePensionWorkflow({
      jurisdictionId: 'other_state_ut',
      schemeId: 'state_social_pension',
      issueTrack: 'identity_bank_correction',
    });
    expect(plan.ok).toBe(true);
    expect(plan.jurisdiction.stateVariationTag).toBe('UNAVAILABLE');
    expect(plan.warnings.some((w) => w.tag === 'UNAVAILABLE')).toBe(true);
  });

  it('handles state-specific portals across Maharashtra, UP, Karnataka, Tamil Nadu, and Delhi', () => {
    const expectedUrls = {
      maharashtra: 'https://sas.mahait.org/',
      uttar_pradesh: 'https://sspy-up.gov.in/',
      karnataka: 'https://sevasindhu.karnataka.gov.in/',
      tamil_nadu: 'https://www.tnesevai.tn.gov.in/',
      delhi_nct: 'https://edistrict.delhigovt.nic.in/',
    };
    for (const [jur, url] of Object.entries(expectedUrls)) {
      const plan = resolvePensionWorkflow({ jurisdictionId: jur });
      expect(plan.jurisdiction.safeLocalPortalUrl).toBe(url);
      expect(plan.jurisdiction.stateVariationTag).toBe('STATE_VARIES');
    }
  });

  it('flags immediate escalation for prolonged hold or wrong Aadhaar linkage', () => {
    const wrongLink = resolvePensionWorkflow({
      duplicateScenarioId: 'wrong_aadhaar_or_bank_link',
    });
    expect(wrongLink.escalateImmediately).toBe(true);
    expect(wrongLink.warnings.some((w) => w.level === 'alert')).toBe(true);

    const longHold = resolvePensionWorkflow({ monthsOnHold: 4 });
    expect(longHold.escalateImmediately).toBe(true);
  });

  it('computes past-due SLA target dates and marks promotional fees EXPIRED after validUntil', () => {
    const plan = resolvePensionWorkflow(
      { submissionDate: '2026-11-01' },
      { asOfDate: '2027-01-05' }
    );
    const cpgrams = plan.deadlines.find((d) => d.id === 'dl_cpgrams_disposal');
    expect(cpgrams.targetDate).toBe('2026-11-22');
    expect(cpgrams.isPastDue).toBe(true);

    const emailFee = plan.fees.find((f) => f.id === 'fee_uidai_email_promo');
    expect(emailFee.isExpired).toBe(true);
    expect(emailFee.effectiveTag).toBe('EXPIRED');
  });

  it('returns validation failure object for invalid inputs without throwing', () => {
    const bad = resolvePensionWorkflow({
      jurisdictionId: 'invalid',
      submissionDate: '2026-02-31',
      monthsOnHold: -3,
    });
    expect(bad.ok).toBe(false);
    expect(bad.validation.fieldErrors.jurisdictionId).toBeTruthy();
    expect(bad.validation.fieldErrors.submissionDate).toBeTruthy();
    expect(bad.validation.fieldErrors.monthsOnHold).toBeTruthy();
  });

  it('downgrades stale verified sources after 90 days and applies admin overrides', () => {
    const staleSources = evaluateAllSources({}, '2027-06-01');
    const nsap = staleSources.find((s) => s.id === 'src_nsap_portal');
    expect(nsap.isStale).toBe(true);
    expect(nsap.effectiveTag).toBe('UNVERIFIED');

    const overridden = evaluateAllSources(
      {
        src_nsap_portal: {
          tag: 'CONFLICTING',
          lastVerified: '2027-05-25',
          url: 'https://nsap.nic.in/',
          reviewerNote: 'Checking circular update',
        },
      },
      '2027-06-01'
    );
    const nsapOv = overridden.find((s) => s.id === 'src_nsap_portal');
    expect(nsapOv.overridden).toBe(true);
    expect(nsapOv.effectiveTag).toBe('CONFLICTING');

    const kpis = computeSourceKpis(overridden);
    expect(kpis.total).toBe(overridden.length);
    expect(kpis.overridden).toBe(1);
    expect(kpis.conflicting).toBeGreaterThanOrEqual(1);
  });

  it('redacts PII in duplicate report draft, text export, JSON export, and audit CSV', () => {
    const plan = resolvePensionWorkflow({ duplicateScenarioId: 'self_duplicate_entry' });
    const dupDraft = buildDuplicateReportDraft(plan, 'OTP 112233 and PPO AB9876543');
    expect(dupDraft).not.toContain('112233');
    expect(dupDraft).not.toContain('AB9876543');

    const txt = buildExportText(plan, { notes: 'Phone 9876543210 A/C 12345678901234' });
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('12345678901234');

    const json = JSON.parse(buildExportJson(plan, { notes: 'IFSC SBIN0001234' }));
    expect(json.redactedNotes).not.toContain('SBIN0001234');

    const csv = buildAdminAuditCsv([
      { timestamp: '2026-12-29', action: 'override', target: 'src_nsap_portal', detail: '=SUM(A1:A2)' },
    ]);
    expect(csv).toContain("\"'=SUM(A1:A2)\"");
  });
});
