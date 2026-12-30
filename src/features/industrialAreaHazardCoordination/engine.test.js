import { describe, expect, it } from 'vitest';
import {
  buildMinimizedSummaryCsv,
  canPerform,
  computeAggregateSummary,
  createInitialState,
  escalateReport,
  evaluateEscalation,
  findDuplicateCandidates,
  getPublicReports,
  hasProhibitedInstructions,
  linkDuplicate,
  moderateReport,
  neutralizeCsvCell,
  publishAdvisory,
  redactReporterPii,
  referReport,
  routeReport,
  saveWorkspaceState,
  submitReport,
  unlinkDuplicate,
  updateVerification,
  upsertRoutingRule,
  validateOfficialSourceUrl,
} from './engine.js';

const NOW = '2026-12-30T17:30:00.000Z';

describe('configurable jurisdiction routing', () => {
  it('routes MH-MIDC suspected discharge to pollution control board with 6h SLA', () => {
    const routed = routeReport({
      category: 'suspected_discharge',
      jurisdiction: 'MH-MIDC',
      industrialEstate: true,
    });
    expect(routed.ruleId).toBe('rule-mh-discharge');
    expect(routed.primaryAuthority).toBe('pollution_control_board');
    expect(routed.slaHours).toBe(6);
  });

  it('respects industrialEstateOnly rules and falls back cleanly', () => {
    const state = createInitialState();
    const estateRoute = routeReport(
      { category: 'unsafe_road_access', jurisdiction: 'TN-SIPCOT', industrialEstate: true },
      state.routingRules
    );
    const nonEstateRoute = routeReport(
      { category: 'unsafe_road_access', jurisdiction: 'TN-SIPCOT', industrialEstate: false },
      state.routingRules
    );
    expect(estateRoute.primaryAuthority).toBe('industrial_estate_authority');
    expect(nonEstateRoute.primaryAuthority).toBe('traffic_road_safety');
  });

  it('allows coordinator to add custom jurisdiction rule overriding defaults', () => {
    const initial = createInitialState();
    const { state } = upsertRoutingRule(
      initial,
      {
        jurisdiction: 'MH-MIDC',
        category: 'fugitive_dust_noise',
        primaryAuthority: 'industrial_estate_authority',
        slaHours: 14,
        sourceRef: 'MIDC-CIRC-2026-09',
        sourceUrl: 'https://www.mpcb.gov.in/',
      },
      { actorRole: 'coordinator' }
    );
    const routed = routeReport(
      { category: 'fugitive_dust_noise', jurisdiction: 'MH-MIDC', industrialEstate: true },
      state.routingRules
    );
    expect(routed.primaryAuthority).toBe('industrial_estate_authority');
    expect(routed.slaHours).toBe(14);
  });

  it('rejects non-HTTPS source URLs in routing rules', () => {
    const initial = createInitialState();
    expect(() =>
      upsertRoutingRule(
        initial,
        {
          jurisdiction: 'MH-MIDC',
          category: 'smoke_emissions',
          primaryAuthority: 'pollution_control_board',
          slaHours: 12,
          sourceUrl: 'http://insecure.example.com',
        },
        { actorRole: 'coordinator' }
      )
    ).toThrow(/HTTPS/i);
  });
});

describe('access control (RBAC)', () => {
  it('restricts privileged actions to appropriate roles', () => {
    expect(canPerform('public_resident', 'submit_report')).toBe(true);
    expect(canPerform('public_resident', 'moderate_report')).toBe(false);
    expect(canPerform('public_resident', 'publish_advisory')).toBe(false);
    expect(canPerform('public_resident', 'configure_rules')).toBe(false);

    expect(canPerform('moderator', 'moderate_report')).toBe(true);
    expect(canPerform('moderator', 'link_duplicate')).toBe(true);
    expect(canPerform('moderator', 'authority_update')).toBe(false);
    expect(canPerform('moderator', 'publish_advisory')).toBe(false);

    expect(canPerform('authority', 'authority_update')).toBe(true);
    expect(canPerform('authority', 'publish_advisory')).toBe(true);
    expect(canPerform('authority', 'moderate_report')).toBe(false);
    expect(canPerform('authority', 'configure_rules')).toBe(false);

    expect(canPerform('coordinator', 'configure_rules')).toBe(true);
    expect(canPerform('coordinator', 'publish_advisory')).toBe(true);
  });

  it('throws FORBIDDEN when resident attempts moderation, referral, or advisory publish', () => {
    const state = createInitialState();
    expect(() =>
      moderateReport(state, { reportId: 'RPT-8351-105', decision: 'approved_public', actorRole: 'public_resident', now: NOW })
    ).toThrow(/Access denied/i);
    expect(() =>
      referReport(state, { reportId: 'RPT-8351-105', sourceReference: 'REF-1', actorRole: 'public_resident', now: NOW })
    ).toThrow(/Access denied/i);
    expect(() =>
      publishAdvisory(
        state,
        {
          title: 'Unauthorized advisory',
          summary: 'Testing role enforcement on advisory publication.',
          sourceAuthority: 'SPCB',
          sourceReference: 'REF-99',
          effectiveFrom: '2026-12-30',
        },
        { actorRole: 'moderator', now: NOW }
      )
    ).toThrow(/Access denied/i);
  });
});

describe('submission, moderation, data minimisation & public views', () => {
  it('redacts PII from descriptions and isolates private contacts and sensitive evidence', () => {
    const initial = createInitialState();
    const { state, report } = submitReport(
      initial,
      {
        category: 'smoke_emissions',
        jurisdiction: 'MH-MIDC',
        zone: 'Sector C Public Gate',
        industrialEstate: true,
        observedAt: '2026-12-30T10:00:00.000Z',
        description:
          'My name is Raj Patil. Call 9876543210 or raj@example.com about dark smoke. Truck MH 12 AB 1234 seen.',
        anonymous: false,
        reporterContact: 'private.resident@example.org',
        evidence: [
          { label: 'Plume seen from footpath', sensitivity: 'public_safe', retentionDays: 90 },
          { label: 'Resident medical clinic receipt #778', sensitivity: 'private_only', retentionDays: 30 },
          { label: 'Licence plate closeup MH 12 AB 1234', sensitivity: 'sensitive_redacted', retentionDays: 30 },
        ],
      },
      { actorRole: 'public_resident', now: NOW }
    );

    // Private contact stored ONLY in privateContactsById
    expect(state.privateContactsById[report.id].contact).toBe('private.resident@example.org');

    // Public projection omits private contact and non-public_safe evidence
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain('private.resident@example.org');
    expect(serialized).not.toContain('9876543210');
    expect(serialized).not.toContain('raj@example.com');
    expect(serialized).not.toContain('MH 12 AB 1234');
    expect(serialized).not.toContain('medical clinic receipt');
    expect(report.evidence).toHaveLength(1);
    expect(report.omittedSensitiveEvidenceCount).toBe(2);

    // Pending reports stay hidden from public feed until approved
    const beforeMod = getPublicReports(state);
    expect(beforeMod.some((r) => r.id === report.id)).toBe(false);

    const moderated = moderateReport(state, {
      reportId: report.id,
      decision: 'approved_public',
      note: 'Reviewed and cleared; contact 9876543210 redacted.',
      actorRole: 'moderator',
      now: NOW,
    });
    const afterMod = getPublicReports(moderated.state);
    const publicCopy = afterMod.find((r) => r.id === report.id);
    expect(publicCopy).toBeTruthy();
    expect(JSON.stringify(publicCopy)).not.toContain('9876543210');
    expect(JSON.stringify(publicCopy)).not.toContain('private.resident@example.org');
  });

  it('strips privateContactsById and sensitive evidence labels when persisting to storage', () => {
    const mockStore = {};
    const storage = {
      setItem: (k, v) => {
        mockStore[k] = v;
      },
    };
    const { state } = submitReport(
      createInitialState(),
      {
        category: 'unusual_odour',
        jurisdiction: 'GJ-GIDC',
        zone: 'West Buffer Road',
        description: 'Strong chemical-like odour noticed near public park.',
        anonymous: false,
        reporterContact: 'secret@example.com',
        evidence: [{ label: 'Clinic slip with home address', sensitivity: 'private_only', retentionDays: 30 }],
      },
      { now: NOW }
    );
    expect(saveWorkspaceState(state, storage)).toBe(true);
    const savedRaw = Object.values(mockStore)[0];
    expect(savedRaw).not.toContain('secret@example.com');
    expect(savedRaw).not.toContain('Clinic slip with home address');
  });

  it('rejects chemical-handling or site-entry instructions', () => {
    expect(hasProhibitedInstructions('Pour bleach on the chemical spill')).toBe(true);
    expect(hasProhibitedInstructions('Enter the factory to shut off the gas valve')).toBe(true);
    expect(hasProhibitedInstructions('Persistent smoke drifting over the bus stop')).toBe(false);
    expect(redactReporterPii('otp: 123456 email a@b.com')).not.toContain('123456');
  });
});

describe('duplicate detection and linking', () => {
  it('finds plausible candidates, flattens chains, prevents cycles and supports unlinking', () => {
    let state = createInitialState();
    const s1 = submitReport(
      state,
      {
        category: 'smoke_emissions',
        jurisdiction: 'MH-MIDC',
        zone: 'Sector B Perimeter Road',
        industrialEstate: true,
        observedAt: '2026-12-28T07:20:00.000Z',
        description: 'Dark smoke drifting across Sector B bus stop near gate.',
      },
      { now: NOW }
    );
    state = s1.state;
    const target = state.reports.find((r) => r.id === s1.report.id);
    const candidates = findDuplicateCandidates(target, state.reports);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates[0].canonicalId).toBe('RPT-8351-101');

    // Self-link rejected
    expect(() =>
      linkDuplicate(state, { duplicateId: target.id, primaryId: target.id, actorRole: 'moderator', now: NOW })
    ).toThrow(/itself/i);

    // Link through existing duplicate RPT-8351-102 flattens to canonical RPT-8351-101
    const linked = linkDuplicate(state, {
      duplicateId: target.id,
      primaryId: 'RPT-8351-102',
      actorRole: 'moderator',
      now: NOW,
    });
    expect(linked.canonicalId).toBe('RPT-8351-101');
    const primary = linked.state.reports.find((r) => r.id === 'RPT-8351-101');
    expect(primary.duplicateCount).toBe(2);

    // Rejected report cannot be target
    const rejectedState = moderateReport(linked.state, {
      reportId: 'RPT-8351-105',
      decision: 'rejected',
      actorRole: 'moderator',
      now: NOW,
    }).state;
    expect(() =>
      linkDuplicate(rejectedState, { duplicateId: target.id, primaryId: 'RPT-8351-105', actorRole: 'moderator', now: NOW })
    ).toThrow(/rejected/i);

    // Unlink cleanly decrements count
    const unlinked = unlinkDuplicate(linked.state, {
      duplicateId: target.id,
      actorRole: 'moderator',
      now: NOW,
    });
    expect(unlinked.state.reports.find((r) => r.id === 'RPT-8351-101').duplicateCount).toBe(1);
    expect(unlinked.state.reports.find((r) => r.id === target.id).duplicateOfId).toBeNull();
  });
});

describe('referral, verification, advisories & escalation', () => {
  it('enforces mandatory source references and timestamps on authority updates and advisories', () => {
    let state = createInitialState();
    // Referral fails without source ref
    expect(() =>
      referReport(state, { reportId: 'RPT-8351-105', sourceReference: '', actorRole: 'coordinator', now: NOW })
    ).toThrow(/reference/i);

    state = moderateReport(state, {
      reportId: 'RPT-8351-105',
      decision: 'approved_public',
      actorRole: 'moderator',
      now: NOW,
    }).state;

    state = referReport(state, {
      reportId: 'RPT-8351-105',
      authorityCategory: 'pollution_control_board',
      sourceReference: 'GPCB-REF-2026-91',
      actorRole: 'coordinator',
      now: NOW,
    }).state;

    // Authority update requires reference
    expect(() =>
      updateVerification(state, {
        reportId: 'RPT-8351-105',
        verificationLabel: 'inspection_verified',
        sourceReference: '',
        actorRole: 'authority',
        now: NOW,
      })
    ).toThrow(/reference/i);

    state = updateVerification(state, {
      reportId: 'RPT-8351-105',
      verificationLabel: 'inspection_verified',
      sourceReference: 'GPCB-INSP-442',
      note: 'Odour source logged for follow-up inspection.',
      actorRole: 'authority',
      now: NOW,
    }).state;

    const updatedReport = state.reports.find((r) => r.id === 'RPT-8351-105');
    expect(updatedReport.verificationLabel).toBe('inspection_verified');
    expect(updatedReport.timeline.at(-1).sourceRef).toBe('GPCB-INSP-442');
    expect(updatedReport.timeline.at(-1).at).toBe(NOW);

    // Publish advisory with effective dates and link report
    const advRes = publishAdvisory(
      state,
      {
        kind: 'inspection_update',
        title: 'West Buffer Air Sampling Update',
        category: 'unusual_odour',
        jurisdiction: 'GJ-GIDC',
        zone: 'Residential Buffer West',
        sourceAuthority: 'Gujarat Pollution Control Board',
        sourceReference: 'GPCB-ADV-2026-55',
        sourceUrl: 'https://gpcb.gujarat.gov.in/',
        effectiveFrom: '2026-12-30',
        effectiveUntil: '2027-01-05',
        summary: 'Scheduled ambient air sampling completed across residential buffer.',
        linkedReportIds: ['RPT-8351-105'],
      },
      { actorRole: 'authority', now: NOW }
    );
    expect(advRes.advisory.effectiveFrom).toBe('2026-12-30');
    expect(advRes.advisory.issuedAt).toBe(NOW);
    expect(advRes.state.reports.find((r) => r.id === 'RPT-8351-105').timeline.at(-1).sourceRef).toBe('GPCB-ADV-2026-55');
  });

  it('tracks overdue unacknowledged reports and records escalations', () => {
    const state = createInitialState();
    const overdue = state.reports.find((r) => r.id === 'RPT-8351-103');
    const evaluation = evaluateEscalation(overdue, NOW);
    expect(evaluation.status).toBe('overdue');
    expect(evaluation.hoursOverdue).toBeGreaterThan(0);

    const escalated = escalateReport(state, {
      reportId: 'RPT-8351-103',
      sourceReference: 'ESC-CPCB-2026-12',
      actorRole: 'coordinator',
      now: NOW,
    });
    expect(evaluateEscalation(escalated.state.reports.find((r) => r.id === 'RPT-8351-103'), NOW).status).toBe('escalated');
    expect(escalated.report.escalationSourceRef).toBe('ESC-CPCB-2026-12');
  });

  it('validates official URLs safely', () => {
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@cpcb.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://cpcb.gov.in/').valid).toBe(true);
  });
});

describe('privacy-preserving aggregate dashboard & CSV export', () => {
  it('suppresses small cells (<3) and excludes reporter PII and sensitive evidence', () => {
    let state = createInitialState();
    state = submitReport(
      state,
      {
        category: 'smoke_emissions',
        jurisdiction: 'MH-MIDC',
        zone: 'Small Hamlet Corner',
        description: 'Smoke observed from road.',
        anonymous: false,
        reporterContact: 'hidden.person@example.org',
      },
      { now: NOW }
    ).state;

    const summary = computeAggregateSummary(state, { now: NOW, suppressionThreshold: 3 });
    expect(summary.totals.approvedReports).toBe(4);
    expect(summary.byCategory.find((b) => b.key === 'smoke_emissions').display).toBe('<3');
    expect(summary.byCategory.find((b) => b.key === 'smoke_emissions').suppressed).toBe(true);
    expect(summary.byAuthority.find((b) => b.key === 'pollution_control_board').count).toBe(3);

    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('hidden.person@example.org');
    expect(serialized).not.toContain('privateContactsById');

    const csv = buildMinimizedSummaryCsv(summary);
    expect(csv).toContain('"<3"');
    expect(neutralizeCsvCell('=CMD()')).toBe('"\'=CMD()"');
  });
});
