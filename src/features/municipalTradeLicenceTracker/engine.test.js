import { describe, it, expect } from 'vitest';
import {
  buildGrievanceDraftText,
  buildTradeLicencePlan,
  computeRenewalReminders,
  evaluateSourceFreshness,
  exportPlanAsCsv,
  exportPlanAsJson,
  exportPlanAsText,
  exportRenewalAsIcs,
} from './engine.js';
import { OFFICIAL_SOURCES, SAMPLE_SCENARIOS } from './catalog.js';

const REF_DATE = '2026-12-30';

describe('municipalTradeLicenceTracker engine', () => {
  it('routes every catalog official source through valid HTTPS .gov.in / .nic.in domains', () => {
    for (const src of OFFICIAL_SOURCES) {
      const evaluated = evaluateSourceFreshness(src, { referenceDate: REF_DATE });
      expect(evaluated.safeUrl).toMatch(/^https:\/\/[a-z0-9.-]+\.(gov|nic)\.in/);
      expect(['verified', 'outdated', 'incomplete', 'conflicting', 'unavailable']).toContain(
        evaluated.computedStatus,
      );
    }
  });

  it('branches documents and conditional approvals by business category and premises flags', () => {
    const retail = buildTradeLicencePlan(
      {
        stateId: 'delhi_nct',
        businessCategory: 'general_retail',
        occupancyType: 'owned',
        areaBand: 'under_500_sqft',
        workflowGoal: 'new_application',
      },
      { referenceDate: REF_DATE },
    );
    expect(retail.triggers.fire).toBe(false);
    expect(retail.triggers.food).toBe(false);
    expect(retail.triggers.pollution).toBe(false);
    expect(retail.documents.some((d) => d.id === 'doc_prev_licence')).toBe(false);
    expect(retail.documents.some((d) => d.id === 'doc_occupancy_owned')).toBe(true);

    const bakery = buildTradeLicencePlan(
      {
        stateId: 'karnataka_bengaluru',
        businessCategory: 'food_hospitality',
        occupancyType: 'rented',
        areaBand: '500_to_2500_sqft',
        workflowGoal: 'annual_renewal',
        usesInstalledPower: true,
      },
      { referenceDate: REF_DATE },
    );
    expect(bakery.triggers.food).toBe(true);
    expect(bakery.triggers.fire).toBe(true);
    expect(bakery.triggers.power).toBe(true);
    expect(bakery.documents.some((d) => d.id === 'doc_fssai')).toBe(true);
    expect(bakery.documents.some((d) => d.id === 'doc_fire_noc')).toBe(true);
    expect(bakery.documents.some((d) => d.id === 'doc_structural_hp')).toBe(true);
    expect(bakery.documents.some((d) => d.id === 'doc_prev_licence')).toBe(true);
    expect(bakery.documents.some((d) => d.id === 'doc_occupancy_rented')).toBe(true);

    const chem = buildTradeLicencePlan(
      {
        stateId: 'maharashtra_mumbai',
        businessCategory: 'hazardous_chemical',
        occupancyType: 'rented',
        areaBand: 'over_2500_sqft',
        workflowGoal: 'conditional_approval',
      },
      { referenceDate: REF_DATE },
    );
    expect(chem.triggers.fire).toBe(true);
    expect(chem.triggers.pollution).toBe(true);
    expect(chem.warnings.some((w) => w.code === 'SAFETY_CLEARANCE_REQUIRED')).toBe(true);
    expect(chem.conditions.some((c) => c.id === 'cond_fire_haz')).toBe(true);
    expect(chem.conditions.some((c) => c.id === 'cond_spcb_haz')).toBe(true);
  });

  it('never invents flat nationwide rupee fees and keeps official fee amount null', () => {
    const plan = buildTradeLicencePlan(
      { stateId: 'tamil_nadu_chennai', businessCategory: 'general_retail' },
      { referenceDate: REF_DATE },
    );
    expect(plan.feeReference.amountInr).toBeNull();
    expect(plan.feeReference.mythWarning).toMatch(/no nationwide flat fee/i);
    expect(plan.meta.liveIntegration).toBe(false);
  });

  it('flags outdated, unavailable, and conflicting sources honestly', () => {
    const outdatedPlan = buildTradeLicencePlan(
      { stateId: 'telangana_hyderabad' },
      { referenceDate: REF_DATE },
    );
    expect(outdatedPlan.flags.hasOutdatedSource).toBe(true);
    expect(outdatedPlan.warnings.some((w) => w.code === 'SOURCE_OUTDATED')).toBe(true);

    const unlistedPlan = buildTradeLicencePlan(
      { stateId: 'other_unlisted' },
      { referenceDate: REF_DATE },
    );
    expect(unlistedPlan.flags.hasUnavailableSource).toBe(true);
    expect(unlistedPlan.warnings.some((w) => w.code === 'SOURCE_UNAVAILABLE')).toBe(true);
    expect(unlistedPlan.jurisdiction.timelineSummary).toMatch(/Not specified/i);

    const simulated = buildTradeLicencePlan(
      {
        stateId: 'delhi_nct',
        simulateOutdatedSources: true,
        simulateUnavailableSources: true,
      },
      { referenceDate: REF_DATE },
    );
    expect(simulated.flags.hasOutdatedSource || simulated.flags.hasUnavailableSource).toBe(true);
    expect(simulated.sources.every((s) => s.computedStatus === 'unavailable')).toBe(true);

    const conflicting = evaluateSourceFreshness(
      {
        id: 'src_conflict',
        authority: 'Test ULB',
        jurisdiction: 'Test',
        url: 'https://mcdonline.nic.in',
        lastVerifiedAt: '2026-11-05',
        status: 'conflicting',
      },
      { referenceDate: REF_DATE },
    );
    expect(conflicting.computedStatus).toBe('conflicting');
    expect(conflicting.badge).toBe('[CONFLICTING]');
  });

  it('computes renewal reminders across on-track, open window, urgent, overdue, leap-year, and invalid dates', () => {
    const onTrack = computeRenewalReminders('2027-06-30', REF_DATE);
    expect(onTrack.available).toBe(true);
    expect(onTrack.urgency).toBe('on_track');

    const windowOpen = computeRenewalReminders('2027-03-15', REF_DATE);
    expect(windowOpen.urgency).toBe('window_open');

    const urgent = computeRenewalReminders('2027-01-15', REF_DATE);
    expect(urgent.urgency).toBe('urgent');

    const overdue = computeRenewalReminders('2026-12-01', REF_DATE);
    expect(overdue.urgency).toBe('overdue');
    expect(overdue.daysRemaining).toBe(-29);

    const leap = computeRenewalReminders('2028-02-29', '2028-02-01');
    expect(leap.available).toBe(true);
    expect(leap.daysRemaining).toBe(28);
    expect(leap.latePenaltyStartDate).toBe('2028-03-01');

    const invalid = computeRenewalReminders('2026-02-30', REF_DATE);
    expect(invalid.available).toBe(false);
    expect(invalid.urgency).toBe('unknown');
  });

  it('tracks deficiency notices and flags overdue notice responses', () => {
    const plan = buildTradeLicencePlan(
      {
        stateId: 'delhi_nct',
        workflowGoal: 'deficiency_notice',
        noticeIssuedDate: '2026-11-01',
        noticeDueDate: '2026-12-10',
      },
      {
        referenceDate: REF_DATE,
        deficiencies: [
          { id: 'd1', code: 'A1', summary: 'Submit owner NOC', dueDate: '2026-12-10', status: 'open' },
          { id: 'd2', code: 'A2', summary: 'Attach tax receipt', dueDate: '2026-12-10', status: 'resolved_on_portal' },
        ],
      },
    );
    expect(plan.deficiencySummary.total).toBe(2);
    expect(plan.deficiencySummary.open).toBe(1);
    expect(plan.deficiencySummary.resolved).toBe(1);
    expect(plan.deficiencySummary.overdueCount).toBe(1);
    expect(plan.warnings.some((w) => w.code === 'DEFICIENCY_OVERDUE')).toBe(true);
  });

  it('builds traceable 4-level grievance path and includes Sakala for Karnataka', () => {
    const kaPlan = buildTradeLicencePlan(
      { stateId: 'karnataka_bengaluru', maskedReferenceHint: 'BBMP-99887766' },
      { referenceDate: REF_DATE },
    );
    expect(kaPlan.grievanceLadder).toHaveLength(4);
    expect(kaPlan.grievanceLadder[2].url).toBe('https://sakala.kar.nic.in');
    expect(kaPlan.grievanceLadder[3].url).toBe('https://pgportal.gov.in');

    const draft = buildGrievanceDraftText(
      kaPlan,
      'Delay since Nov. Call me at 9876543210 or mail shop@example.com GSTIN 29ABCDE1234F1Z5',
    );
    expect(draft).toContain('****7766');
    expect(draft).not.toContain('99887766');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('shop@example.com');
    expect(draft).not.toContain('29ABCDE1234F1Z5');
    expect(draft).toContain('[REDACTED_PHONE]');
    expect(draft).toContain('[REDACTED_EMAIL]');
    expect(draft).toContain('[REDACTED_GSTIN]');
  });

  it('produces safe text, JSON, ICS, and formula-injection-neutralized CSV exports', () => {
    const plan = buildTradeLicencePlan(
      {
        stateId: 'delhi_nct',
        expiryDate: '2027-03-31',
        maskedReferenceHint: 'MCD-55443322',
      },
      { referenceDate: REF_DATE },
    );
    const txt = exportPlanAsText(plan);
    expect(txt).toContain('****3322');
    expect(txt).not.toContain('55443322');
    expect(txt).toContain('Live Integration: false');

    const json = JSON.parse(exportPlanAsJson(plan));
    expect(json.liveIntegration).toBe(false);
    expect(json.maskedReferenceHint).toBe('****3322');

    const ics = exportRenewalAsIcs(plan);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270331');
    expect(ics).toContain('END:VCALENDAR');

    const csv = exportPlanAsCsv({
      ...plan,
      documents: [{ id: 'x', label: '=HYPERLINK("http://evil")', tier: 'mandatory', role: 'applicant_preparation', checked: false, note: '+SUM(A1:A2)' }],
    });
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain(`"'+SUM(A1:A2)"`);
  });

  it('validates all illustrative sample scenarios contain zero real personal identifiers', () => {
    expect(SAMPLE_SCENARIOS.length).toBeGreaterThanOrEqual(3);
    for (const sample of SAMPLE_SCENARIOS) {
      expect(sample.dataKind).toBe('illustrative_sample');
      const serialized = JSON.stringify(sample);
      expect(serialized).not.toMatch(/\b[A-Z]{5}\d{4}[A-Z]\b/);
      expect(serialized).not.toMatch(/\b\d{4}\s?\d{4}\s?\d{4}\b/);
      expect(serialized).not.toMatch(/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    }
  });
});
