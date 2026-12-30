// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import IrrigationWuaServiceDisputeGuide from './IrrigationWuaServiceDisputeGuide.jsx';
import guide from '../../data/nsoc26-guides/irrigation-water-user-association-service-dispute-guide.js';
import {
  SAMPLE_NOTICE_SCENARIOS,
  STATE_WUA_SOURCES,
  assessAssociationCoverageGap,
  assessDocumentChecklist,
  assessFeeDisclosure,
  buildWuaDisputeDraft,
  detectConflictingScheduleNotices,
  identifyResponsibleAuthority,
  searchStateSources,
  validateOfficialSourceUrl,
} from './irrigation-wua-service-tools.js';

describe('irrigation-wua-service-tools', () => {
  describe('association coverage gaps', () => {
    it('reports no major gap when coverage and governance checks pass', () => {
      const result = assessAssociationCoverageGap({
        wuaExists: true,
        committeeActive: true,
        electionCurrent: true,
        outletIncluded: true,
        tailEndMapped: true,
        tenantRecognised: true,
        memberRollPublished: true,
        jurisdictionClear: true,
      });

      expect(result.hasGap).toBe(false);
      expect(result.hasHighSeverityGap).toBe(false);
      expect(result.gapCount).toBe(0);
    });

    it('flags unformed WUA, lapsed elections, and excluded tail-end outlets as high-severity gaps', () => {
      const unformed = assessAssociationCoverageGap({ wuaExists: false });
      expect(unformed.hasHighSeverityGap).toBe(true);
      expect(unformed.gaps.map((g) => g.id)).toContain('no_wua');
      expect(unformed.recommendedAuthority).toMatch(/Executive Engineer/i);

      const lapsedAndTailEnd = assessAssociationCoverageGap({
        wuaExists: true,
        committeeActive: false,
        electionCurrent: false,
        outletIncluded: false,
        tailEndMapped: false,
      });
      const ids = lapsedAndTailEnd.gaps.map((g) => g.id);
      expect(ids).toEqual(
        expect.arrayContaining(['inactive_committee', 'lapsed_election', 'outlet_excluded', 'tail_end_gap'])
      );
    });

    it('flags tenant recognition, missing member roll, and unclear jurisdiction as medium-severity gaps', () => {
      const result = assessAssociationCoverageGap({
        tenantRecognised: false,
        memberRollPublished: false,
        jurisdictionClear: false,
      });
      expect(result.hasGap).toBe(true);
      expect(result.hasHighSeverityGap).toBe(false);
      expect(result.gaps.map((g) => g.id)).toEqual(
        expect.arrayContaining(['unclear_jurisdiction', 'missing_member_roll', 'tenant_gap'])
      );
    });

    it('bypasses inactive or unformed WUAs when routing authority', () => {
      const active = identifyResponsibleAuthority({
        issueType: 'missed_turn',
        scope: 'single_outlet',
        wuaStatus: 'active',
        daysUnresolved: 0,
      });
      expect(active.bypassedWua).toBe(false);
      expect(active.primary.id).toBe('wua');

      const missing = identifyResponsibleAuthority({
        issueType: 'missed_turn',
        scope: 'single_outlet',
        wuaStatus: 'unformed',
        daysUnresolved: 0,
      });
      expect(missing.bypassedWua).toBe(true);
      expect(missing.primary.id).toBe('section_officer');

      const structural = identifyResponsibleAuthority({
        issueType: 'structural_damage',
        scope: 'single_outlet',
        wuaStatus: 'active',
      });
      expect(structural.primary.id).toBe('executive_engineer');

      const staleEscalation = identifyResponsibleAuthority({
        issueType: 'missed_turn',
        scope: 'single_outlet',
        wuaStatus: 'active',
        daysUnresolved: 30,
      });
      expect(staleEscalation.primary.id).toBe('executive_engineer');
      expect(staleEscalation.escalationPath.some((tier) => tier.id === 'statutory_grievance')).toBe(true);
    });
  });

  describe('conflicting schedule notices', () => {
    it('detects contradictory open/closed status, authority mismatch, and missing cancellation', () => {
      const report = detectConflictingScheduleNotices(SAMPLE_NOTICE_SCENARIOS.conflicting_pair.notices);
      expect(report.hasConflict).toBe(true);
      expect(report.hasHighConflict).toBe(true);
      const types = report.conflicts.map((c) => c.type);
      expect(types).toContain('status_conflict');
      expect(types).toContain('authority_mismatch');
      expect(types).toContain('superseded_without_cancellation');
      expect(report.warnings.map((w) => w.type)).toContain('unverified_authority');
      expect(report.controllingNoticeHint).toMatch(/N-101/);
    });

    it('detects discharge mismatch and superseded overlapping notice without cancellation', () => {
      const report = detectConflictingScheduleNotices(
        SAMPLE_NOTICE_SCENARIOS.superseded_and_unsigned.notices
      );
      expect(report.hasConflict).toBe(true);
      expect(report.hasHighConflict).toBe(false);
      const types = report.conflicts.map((c) => c.type);
      expect(types).toContain('discharge_mismatch');
      expect(types).toContain('superseded_without_cancellation');
    });

    it('does not flag sequential non-overlapping rotation notices or different canals', () => {
      const sequential = detectConflictingScheduleNotices(SAMPLE_NOTICE_SCENARIOS.sequential_clean.notices);
      expect(sequential.hasConflict).toBe(false);
      expect(sequential.warnings).toHaveLength(0);

      const differentCanals = detectConflictingScheduleNotices([
        { ...SAMPLE_NOTICE_SCENARIOS.conflicting_pair.notices[0], canalId: 'Minor-1' },
        { ...SAMPLE_NOTICE_SCENARIOS.conflicting_pair.notices[1], canalId: 'Minor-9', signed: true },
      ]);
      expect(differentCanals.hasConflict).toBe(false);
    });

    it('suppresses overlap conflict when the newer notice explicitly cancels the older notice ID', () => {
      const report = detectConflictingScheduleNotices([
        {
          id: 'N-1',
          canalId: 'Minor-4',
          outletScope: 'All outlets',
          authorityLevel: 'executive_engineer',
          issuerName: 'EE',
          status: 'open',
          startDate: '2026-12-01',
          endDate: '2026-12-06',
          discharge: '2.0 cusec',
          issuedDate: '2026-11-25',
          signed: true,
          cancelsNoticeId: '',
        },
        {
          id: 'N-2',
          canalId: 'Minor-4',
          outletScope: 'All outlets',
          authorityLevel: 'executive_engineer',
          issuerName: 'EE',
          status: 'closed',
          startDate: '2026-12-01',
          endDate: '2026-12-06',
          discharge: '0 cusec',
          issuedDate: '2026-11-28',
          signed: true,
          cancelsNoticeId: 'N-1',
        },
      ]);
      expect(report.hasConflict).toBe(false);
    });

    it('flags invalid date range and missing issue date', () => {
      const report = detectConflictingScheduleNotices([
        {
          id: 'N-BAD',
          canalId: 'Minor-5',
          outletScope: 'Outlet 2',
          authorityLevel: 'wua',
          issuerName: 'WUA',
          status: 'open',
          startDate: '2026-12-10',
          endDate: '2026-12-05',
          discharge: '1.5 cusec',
          issuedDate: '',
          signed: true,
        },
      ]);
      expect(report.hasConflict).toBe(true);
      expect(report.conflicts.map((c) => c.type)).toContain('invalid_window');
      expect(report.warnings.map((w) => w.type)).toContain('missing_issue_date');
    });
  });

  describe('fees, state sources, URL validation, checklist, and drafts', () => {
    it('identifies missing fee disclosures including duplicate billing checks', () => {
      const incomplete = assessFeeDisclosure({ feeType: 'wua_om_levy', tariffPublished: true });
      expect(incomplete.compliant).toBe(false);
      expect(incomplete.gaps.length).toBeGreaterThanOrEqual(5);

      const statutory = assessFeeDisclosure({
        feeType: 'water_rate',
        tariffPublished: true,
        officialReceiptIssued: true,
        payeeIsOfficialAccount: true,
        accountsDisclosed: true,
        noDuplicateStateBill: true,
        paymentDateRecorded: true,
      });
      expect(statutory.compliant).toBe(true);
    });

    it('filters state-specific WUA sources and validates official URLs safely', () => {
      expect(searchStateSources('Pani Panchayat').map((s) => s.id)).toContain('odisha');
      expect(searchStateSources('', 'Maharashtra')).toHaveLength(1);
      expect(STATE_WUA_SOURCES.every((s) => s.portalUrl.startsWith('https://'))).toBe(true);

      expect(validateOfficialSourceUrl('https://wr.maharashtra.gov.in/').isGovDomain).toBe(true);
      expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
      expect(validateOfficialSourceUrl('https://user:pass@example.gov.in/').valid).toBe(false);
    });

    it('computes checklist completion and builds a privacy-aware dispute draft', () => {
      expect(assessDocumentChecklist(guide.checklist, ['wua-doc-canal-outlet', 'wua-doc-rotation-notices'])).toEqual({
        total: guide.checklist.length,
        completed: 2,
        percent: 20,
      });

      const draft = buildWuaDisputeDraft({
        state: 'Odisha',
        canalAndOutlet: 'Minor-3 / Outlet-8',
        authorityTarget: 'Executive Engineer',
      });
      expect(draft).toContain('To: Executive Engineer');
      expect(draft).toContain('Minor-3 / Outlet-8');
      expect(draft).toMatch(/Do not include Aadhaar/i);
    });
  });
});

describe('IrrigationWuaServiceDisputeGuide UI', () => {
  afterEach(cleanup);

  it('renders the guide, authority finder, and jurisdiction notice', () => {
    render(<IrrigationWuaServiceDisputeGuide guide={guide} />);
    expect(screen.getByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getByText(/Jurisdiction & privacy notice/i)).toBeTruthy();
    expect(screen.getByText(/Primary authority to approach:/i)).toBeTruthy();
  });

  it('shows conflicting schedule notices and updates when switching to sequential scenario', () => {
    render(<IrrigationWuaServiceDisputeGuide guide={guide} />);
    fireEvent.click(screen.getByRole('button', { name: 'Schedule notice checker' }));
    expect(screen.getByText(/conflict\(s\) detected \(high severity\)/i)).toBeTruthy();
    expect(screen.getByText(/status_conflict|marks .* as "open"/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load: Non-conflicting sequential rotation/i }));
    expect(screen.getByText(/No conflicts detected across the entered notices/i)).toBeTruthy();
  });

  it('updates WUA coverage gap findings and fallback authority interactively', () => {
    render(<IrrigationWuaServiceDisputeGuide guide={guide} />);
    fireEvent.click(screen.getByRole('button', { name: 'Coverage gaps' }));
    expect(screen.getByText(/No major WUA coverage gap flagged/i)).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText(/A registered Water User Association exists for this canal\/minor/i)
    );
    expect(screen.getByText(/Significant coverage gap/i)).toBeTruthy();
    expect(screen.getByText(/No Water User Association constituted/i)).toBeTruthy();
  });

  it('filters state sources, tracks document checklist progress, and builds dispute draft', () => {
    render(<IrrigationWuaServiceDisputeGuide guide={guide} />);
    fireEvent.click(screen.getByRole('button', { name: 'State sources & checklist' }));
    fireEvent.change(screen.getByLabelText(/Search Act, local WUA name, or department/i), {
      target: { value: 'Pani Panchayat' },
    });
    expect(
      screen.getByText(new RegExp(`Showing 1 of ${STATE_WUA_SOURCES.length} statutory`, 'i'))
    ).toBeTruthy();
    expect(screen.getByText(/Odisha Pani Panchayat Act, 2002/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(new RegExp(guide.checklist[0].label, 'i')));
    expect(screen.getByText(/1 \/ 10 items checked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Disputes & draft' }));
    fireEvent.change(screen.getByLabelText(/Canal \/ distributary \/ outlet/i), {
      target: { value: 'Minor-7 / Outlet-4' },
    });
    expect(screen.getByText(/Canal \/ Distributary \/ Outlet: Minor-7 \/ Outlet-4/i)).toBeTruthy();
  });
});
