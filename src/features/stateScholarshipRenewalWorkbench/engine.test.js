import { describe, expect, it } from 'vitest';
import { SCHEME_CATALOG } from './catalog.js';
import {
  NON_SUBMISSION_DISCLAIMER,
  analyzeChronology,
  buildJsonExport,
  buildSourcesCsv,
  buildTextSummary,
  buildWorkflowGuidance,
  collectSourceRegister,
  computeAttendanceAssessment,
  computeChecklistProgress,
  evaluateFreshness,
  filterSchemes,
} from './engine.js';

const NOW = '2026-12-29T00:00:00Z';

describe('engine (#6440)', () => {
  it('evaluates current, stale, unavailable, conflicting, unverified, superseded, and future dates accurately', () => {
    const byId = Object.fromEntries(SCHEME_CATALOG.map((s) => [s.id, s]));

    expect(evaluateFreshness(byId['nsp-central-renewal'], { now: NOW }).status).toBe('current');
    expect(evaluateFreshness(byId['up-scholarship-renewal'], { now: NOW }).status).toBe('stale');
    expect(evaluateFreshness(byId['br-pms-post-matric'], { now: NOW }).status).toBe('unavailable');
    expect(evaluateFreshness(byId['od-state-scholarship'], { now: NOW }).status).toBe('conflicting');
    expect(evaluateFreshness(byId['ts-epass-post-matric'], { now: NOW }).status).toBe('unverified');

    expect(
      evaluateFreshness(
        { declaredStatus: 'superseded', lastVerifiedAt: '2026-12-01' },
        { now: NOW }
      ).status
    ).toBe('superseded');

    expect(
      evaluateFreshness(
        { declaredStatus: 'current', lastVerifiedAt: '2027-06-01' },
        { now: NOW }
      ).status
    ).toBe('unverified');
  });

  it('filters schemes across state, freshness status, department, and search query', () => {
    expect(filterSchemes(SCHEME_CATALOG, { state: 'Karnataka', now: NOW })).toHaveLength(1);
    expect(filterSchemes(SCHEME_CATALOG, { status: 'stale', now: NOW }).map((s) => s.id)).toEqual([
      'up-scholarship-renewal',
    ]);
    expect(
      filterSchemes(SCHEME_CATALOG, { status: 'unavailable', now: NOW }).map((s) => s.id)
    ).toEqual(['br-pms-post-matric']);
    expect(filterSchemes(SCHEME_CATALOG, { departmentQuery: 'Tribal', now: NOW }).length).toBeGreaterThanOrEqual(2);
    expect(filterSchemes(SCHEME_CATALOG, { searchQuery: 'zzz-no-match', now: NOW })).toHaveLength(0);
  });

  it('computes informational attendance shortfall without claiming eligibility', () => {
    const nsp = SCHEME_CATALOG.find((s) => s.id === 'nsp-central-renewal');

    const empty = computeAttendanceAssessment(nsp, {});
    expect(empty.status).toBe('empty');
    expect(empty.advisoryOnly).toBe(true);

    const invalid = computeAttendanceAssessment(nsp, { attendedClasses: '160', totalClasses: '150' });
    expect(invalid.status).toBe('invalid');

    const below = computeAttendanceAssessment(nsp, {
      attendedClasses: '102',
      totalClasses: '150',
      exceptionReason: 'medical',
      hasMedicalCert: false,
      hasHoiLetter: false,
    });
    expect(below.status).toBe('below_reference');
    expect(below.currentPercent).toBe(68);
    expect(below.shortfallClasses).toBe(11);
    expect(below.advisoryOnly).toBe(true);

    const packetReady = computeAttendanceAssessment(nsp, {
      attendedClasses: '102',
      totalClasses: '150',
      exceptionReason: 'medical',
      hasMedicalCert: true,
      hasHoiLetter: false,
    });
    expect(packetReady.status).toBe('exception_packet_started');

    const meetsCustom = computeAttendanceAssessment(nsp, {
      attendedClasses: '60',
      totalClasses: '100',
      customThreshold: '50',
    });
    expect(meetsCustom.status).toBe('meets_reference');
    expect(meetsCustom.usingCustomThreshold).toBe(true);
  });

  it('produces prioritized guidance across renewal, attendance, institute, bank, correction, and stale sources', () => {
    const up = SCHEME_CATALOG.find((s) => s.id === 'up-scholarship-renewal');
    const freshness = evaluateFreshness(up, { now: NOW });
    const guide = buildWorkflowGuidance(
      up,
      {
        isSameCourse: 'no',
        attendanceBand: 'below_threshold',
        instituteStatus: 'pending',
        bankStatus: 'unmapped',
        applicationStatus: 'defective',
      },
      freshness
    );

    expect(guide.isEligibilityDetermination).toBe(false);
    expect(guide.disclaimer).toBe(NON_SUBMISSION_DISCLAIMER);
    expect(guide.actions.some((a) => a.title.includes('Verify live circular'))).toBe(true);
    expect(guide.actions.some((a) => a.title.includes('Fresh vs Renewal'))).toBe(true);
    expect(guide.actions.some((a) => a.title.includes('bank/DBT'))).toBe(true);
    expect(guide.primaryAuthority.jurisdictionLevel).toBe('bank_agency');

    const nsp = SCHEME_CATALOG.find((s) => s.id === 'nsp-central-renewal');
    const rejectedGuide = buildWorkflowGuidance(nsp, { applicationStatus: 'rejected' });
    expect(rejectedGuide.recommendedTrack).toBe('rejection_correction');
    expect(rejectedGuide.primaryAuthority.level).toBe(2);
  });

  it('tracks checklist completion and detects chronology ordering/duplicates', () => {
    const nsp = SCHEME_CATALOG[0];
    const progress = computeChecklistProgress(nsp, ['nsp-rd-1', 'nsp-ae-1']);
    expect(progress.completed).toBe(2);
    expect(progress.byTrack.renewal_deadlines.completed).toBe(1);
    expect(progress.percent).toBeGreaterThan(0);

    const analysis = analyzeChronology([
      { date: '2026-11-10', stage: 'renewal_deadlines', summary: 'Submitted' },
      { date: '2026-11-01', stage: 'renewal_deadlines', summary: 'Checked notice' },
      { date: '2026-11-01', stage: 'renewal_deadlines', summary: 'Checked notice' },
    ]);
    expect(analysis.sorted[0].date).toBe('2026-11-01');
    expect(analysis.warnings.some((w) => w.includes('Duplicate'))).toBe(true);
    expect(analysis.warnings.some((w) => w.includes('added after'))).toBe(true);
  });

  it('exports privacy-safe text, structured JSON with segregated origins, and formula-safe CSV', () => {
    const scheme = SCHEME_CATALOG.find((s) => s.id === 'br-pms-post-matric');
    const freshness = evaluateFreshness(scheme, { now: NOW });
    const progress = computeChecklistProgress(scheme, ['br-rd-1']);
    const attendanceAssessment = computeAttendanceAssessment(scheme, {});
    const guidance = buildWorkflowGuidance(scheme, {}, freshness);

    const params = {
      scheme,
      freshness,
      caseAlias: 'SAMPLE-1234 5678 9012',
      progress,
      attendanceAssessment,
      guidance,
      chronology: [{ date: '2026-12-01', stage: 'renewal_deadlines', summary: 'email a@b.com', referenceAlias: 'TKT-1' }],
      notes: 'Account No 987654321098',
    };

    const text = buildTextSummary(params);
    expect(text).toContain('official_source_reference');
    expect(text).toContain('user_entered');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('987654321098');
    expect(text).not.toContain('a@b.com');

    const json = JSON.parse(buildJsonExport(params));
    expect(json.officialReference.origin).toBe('official_source_reference');
    expect(json.officialReference.officiallyConfirmedSubmission).toBe(false);
    expect(json.userPreparation.origin).toBe('user_entered');
    expect(json.userPreparation.officiallyConfirmed).toBe(false);
    expect(json.userPreparation.notes).not.toContain('987654321098');

    const register = collectSourceRegister(SCHEME_CATALOG, { now: NOW });
    expect(register.length).toBeGreaterThanOrEqual(10);
    const csv = buildSourcesCsv([
      {
        id: 'test',
        label: '=EVIL()',
        authority: 'Auth',
        jurisdiction: 'State',
        url: 'https://scholarships.gov.in/',
        lastVerifiedAt: '2026-12-29',
        freshness: { status: 'current' },
        linkedSchemes: ['NSP'],
        note: 'ok',
      },
    ]);
    expect(csv).toContain('"\'=EVIL()"');
  });
});
