import { describe, it, expect } from 'vitest';
import {
  calculateAgeDays,
  evaluateSourceStatus,
  resolveGuidancePlan,
  buildRedactedExport,
  buildCorrectionReportDraft,
} from './engine.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('hostel safety & complaint engine', () => {
  it('auto-promotes verified records older than 180 days to outdated', () => {
    expect(calculateAgeDays('2026-04-10', '2026-12-28')).toBeGreaterThan(180);
    const oldSource = OFFICIAL_SOURCES.find((s) => s.id === 'src_old_sanitation_snapshot');
    const evaluated = evaluateSourceStatus(oldSource, { referenceDate: '2026-12-28' });
    expect(evaluated.effectiveState).toBe('outdated');
    expect(evaluated.badgeLabel).toBe('[OUTDATED]');
    expect(evaluated.staleAutoPromoted).toBe(true);
  });

  it('surfaces conflicting, incomplete, unavailable, and outdated states transparently', () => {
    const plan = resolveGuidancePlan({
      stateId: 'unmapped_state_ut',
      issueCategoryId: 'building_water_sanitation',
    });
    const states = new Set(plan.allSources.map((s) => s.effectiveState));
    expect(states.has('verified')).toBe(true);
    expect(states.has('conflicting')).toBe(true);
    expect(states.has('incomplete')).toBe(true);
    expect(states.has('unavailable')).toBe(true);
    expect(states.has('outdated')).toBe(true);
    expect(plan.warnings.some((w) => w.code === 'unmapped_jurisdiction')).toBe(true);
  });

  it('reflects central, state, district, and urban vs rural local-body differences', () => {
    const urbanPlan = resolveGuidancePlan({
      stateId: 'maharashtra',
      areaType: 'urban',
      hostelTypeId: 'university_public_hostel',
    });
    const ruralPlan = resolveGuidancePlan({
      stateId: 'odisha',
      areaType: 'rural',
      hostelTypeId: 'residential_school_emrs',
      residentCategory: 'minor_school',
    });

    expect(urbanPlan.authorityMatrix.find((r) => r.tierId === 'local_body').authority).toContain(
      'Municipal Corporation'
    );
    expect(ruralPlan.authorityMatrix.find((r) => r.tierId === 'local_body').authority).toContain(
      'Gram Panchayat'
    );
    expect(ruralPlan.authorityMatrix.find((r) => r.tierId === 'central').authority).toContain(
      'Childline 1098'
    );
    expect(
      ruralPlan.escalationLadder.some((s) => s.title.includes('Childline 1098'))
    ).toBe(true);
  });

  it('bypasses local warden step and prioritizes emergency/confidential routes when flagged', () => {
    const plan = resolveGuidancePlan({
      stateId: 'delhi',
      issueCategoryId: 'ragging_harassment_threat',
      isImmediateDanger: true,
      isRetaliationRisk: true,
      prefersAnonymousRoute: true,
    });
    expect(plan.escalationLadder[0].level).toBe('Emergency Life-Safety');
    expect(plan.escalationLadder.some((s) => s.level === 'Anti-Ragging & Women Safety')).toBe(true);
    expect(plan.escalationLadder.some((s) => s.level === 'Step 1 — Local / Campus')).toBe(false);
    expect(plan.warnings.some((w) => w.code === 'immediate_danger')).toBe(true);
    expect(plan.warnings.some((w) => w.code === 'retaliation_protection')).toBe(true);
  });

  it('includes FSSAI Food Safety Connect for mess hygiene issues', () => {
    const plan = resolveGuidancePlan({
      stateId: 'karnataka',
      issueCategoryId: 'mess_food_hygiene',
    });
    expect(plan.escalationLadder.some((s) => s.officialUrl.includes('fssai.gov.in'))).toBe(true);
    expect(plan.checklist.some((d) => d.id === 'doc_medical_record_note')).toBe(true);
  });

  it('suggests escalation when status is overdue or days elapsed >= 15', () => {
    const overdue = resolveGuidancePlan({ currentStatusCode: 'overdue_no_response' });
    expect(overdue.statusInfo.escalationSuggested).toBe(true);

    const elapsed = resolveGuidancePlan({
      currentStatusCode: 'submitted_warden',
      daysSinceComplaint: '20',
    });
    expect(elapsed.statusInfo.escalationSuggested).toBe(true);
    expect(elapsed.warnings.some((w) => w.code === 'elapsed_follow_up_window')).toBe(true);
  });

  it('builds redacted TXT and JSON local exports without leaking sensitive text', () => {
    const plan = resolveGuidancePlan({
      stateId: 'uttar_pradesh',
      notes: 'Student: Test User phone 9876543210 Room 405B broken lock',
    });
    const txtExport = buildRedactedExport(plan, 'txt');
    const jsonExport = buildRedactedExport(plan, 'json');

    expect(txtExport.content).not.toContain('9876543210');
    expect(txtExport.content).not.toContain('405B');
    expect(txtExport.content).not.toContain('Test User');
    expect(txtExport.content).toContain('DISCLAIMER:');

    const parsed = JSON.parse(jsonExport.content);
    expect(parsed.redactedNotes).not.toContain('9876543210');
    expect(parsed.selection.state).toBe('Uttar Pradesh');
  });

  it('creates an unsent valid local correction draft when free of PII', () => {
    const result = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Tamil Nadu',
      officialUrl: 'https://tnadw.tn.gov.in/',
      summary: 'Updated state hostel inspection circular published for the 2026 academic cycle.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft.sent).toBe(false);
    expect(result.draft.officialUrl).toBe('https://tnadw.tn.gov.in/');
  });
});
