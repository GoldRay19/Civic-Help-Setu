import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ESCALATION_RULES,
  DEFAULT_SERVICE_IMPACT_CATEGORIES,
  INITIAL_ESSENTIAL_FACILITIES,
  INITIAL_INCIDENTS,
  INITIAL_PUBLIC_UPDATES,
  INITIAL_REPORTS,
} from './catalog.js';
import {
  acknowledgeIncident,
  advanceEscalationIfDue,
  buildOfflinePlainTextSummary,
  buildPublicDashboardView,
  evaluateEscalationStatus,
  groupReportsByArea,
  linkReportsToIncident,
  normalizeEscalationRules,
  normalizeServiceImpactCategories,
  publishPublicUpdate,
  resolveUtilityRouting,
  sanitizeEssentialServiceRegister,
  submitOutageReport,
  suggestCommonIncidentMatches,
  transitionIncidentStatus,
} from './engine.js';
import {
  checkOutagePermission,
  projectPublicReport,
  readProtectedReportDetails,
} from './permissions.js';
import {
  detectUnsafeTechnicalInstructions,
  detectUnverifiedRestorationEstimate,
  redactPublicText,
  validateEvidenceMetadata,
} from './privacy.js';

const ADMIN_NORTH = {
  id: 'admin_north',
  label: 'North DISCOM Engineer',
  role: 'admin',
  jurisdictions: ['DL-NORTH'],
  utilityIds: ['util_discom_north'],
};

const ADMIN_GLOBAL = {
  id: 'admin_global',
  label: 'District Control Admin',
  role: 'admin',
  jurisdictions: ['*'],
  utilityIds: ['*'],
};

const CITIZEN_MAYA = {
  id: 'citizen_maya',
  role: 'citizen',
  jurisdictions: [],
};

const CITIZEN_OTHER = {
  id: 'citizen_other',
  role: 'citizen',
  jurisdictions: [],
};

describe('grouping and common incident linking', () => {
  it('groups reports by area and public feeder ID, falling back when feeder is unavailable', () => {
    const groups = groupReportsByArea(INITIAL_REPORTS);
    const hospitalGroup = groups.find((g) => g.feederId === 'FDR-N12-B');
    expect(hospitalGroup).toBeTruthy();
    expect(hospitalGroup.reportCount).toBe(2);
    expect(hospitalGroup.hasCriticalImpact).toBe(true);
    expect(hospitalGroup.linkedIncidentIds).toContain('inc_n12_loop');

    const riverfrontGroup = groups.find((g) => g.areaId === 'area_east_riverfront');
    expect(riverfrontGroup).toBeTruthy();
    expect(riverfrontGroup.feederId).toBeNull();
    expect(riverfrontGroup.feederPubliclyAvailable).toBe(false);
    expect(riverfrontGroup.unlinkedCount).toBe(1);
  });

  it('suggests matching incidents and links multiple reports into a new common incident', () => {
    const matches = suggestCommonIncidentMatches(INITIAL_REPORTS[0], INITIAL_INCIDENTS);
    expect(matches.map((m) => m.id)).toContain('inc_n12_loop');

    const submitted = submitOutageReport({
      draft: {
        areaId: 'area_east_riverfront',
        feederId: '',
        incidentCategoryId: 'voltage_fluctuation',
        serviceImpactIds: ['residential_assistive'],
        durationMinutes: 90,
        landmarkSummary: 'Riverfront Colony Ward 41 street near community park.',
        safetyConfirmed: true,
      },
      actor: CITIZEN_OTHER,
      nowIso: '2026-12-30T16:10:00Z',
    });
    expect(submitted.ok).toBe(true);

    const combinedReports = [INITIAL_REPORTS[3], submitted.report];
    const linked = linkReportsToIncident({
      incidents: INITIAL_INCIDENTS,
      reports: combinedReports,
      reportIds: combinedReports.map((r) => r.id),
      newIncidentDraft: { title: 'Ward 41 recurring low-voltage cluster' },
      actor: ADMIN_GLOBAL,
      nowIso: '2026-12-30T16:30:00Z',
    });

    expect(linked.incident.linkedReportIds).toHaveLength(2);
    expect(linked.incident.departmentIds).toContain('dept_health');
    expect(linked.reports.every((r) => r.linkedIncidentId === linked.incident.id)).toBe(true);
    expect(linked.incident.statusHistory.length).toBeGreaterThanOrEqual(2);
  });

  it('resolves utility and multi-department routing accurately', () => {
    const routing = resolveUtilityRouting({
      areaId: 'area_south_greenpark',
      incidentCategoryId: 'weather_storm_damage',
      serviceImpactIds: ['water_pumping', 'health_centre'],
    });
    expect(routing.utility.id).toBe('util_discom_south');
    expect(routing.departmentIds).toEqual(
      expect.arrayContaining(['dept_water', 'dept_health', 'dept_ddma']),
    );
  });
});

describe('access control and permissions', () => {
  it('strips personal contact details and evidence from public report projections', () => {
    const publicRep = projectPublicReport(INITIAL_REPORTS[0]);
    expect(publicRep.privateContact).toBeUndefined();
    expect(publicRep.evidence).toBeUndefined();
    expect(publicRep.hasRestrictedContact).toBe(true);
    expect(publicRep.hasRestrictedEvidence).toBe(true);
    expect(publicRep.evidenceCount).toBe(1);
  });

  it('denies unauthenticated and unrelated citizens from reading contact details or evidence', () => {
    const rep = INITIAL_REPORTS[0]; // owned by citizen_maya, DL-NORTH
    expect(checkOutagePermission('powerOutage.viewContact', null, { ownerUserId: rep.reporterUserId })).toBe('unauthenticated');
    expect(() => readProtectedReportDetails(rep, null, { jurisdictionCode: 'DL-NORTH' })).toThrow(/Not allowed/);
    expect(() => readProtectedReportDetails(rep, CITIZEN_OTHER, { jurisdictionCode: 'DL-NORTH' })).toThrow(/Not allowed/);
  });

  it('allows report owner masked self-view and scoped admin audited view, while denying out-of-scope admin', () => {
    const rep = INITIAL_REPORTS[0]; // DL-NORTH, util_discom_north
    const ownerView = readProtectedReportDetails(rep, CITIZEN_MAYA, {
      jurisdictionCode: 'DL-NORTH',
      utilityId: 'util_discom_north',
      nowIso: '2026-12-30T17:00:00Z',
    });
    expect(ownerView.accessLevel).toBe('owner_masked');
    expect(ownerView.contact.maskedPhone).toMatch(/2334$/);
    expect(ownerView.contact.phone).toBeUndefined();
    expect(ownerView.evidence).toHaveLength(1);
    expect(ownerView.auditEntry.actorId).toBe('citizen_maya');

    const adminView = readProtectedReportDetails(rep, ADMIN_NORTH, {
      jurisdictionCode: 'DL-NORTH',
      utilityId: 'util_discom_north',
      nowIso: '2026-12-30T17:00:00Z',
    });
    expect(adminView.accessLevel).toBe('scoped_admin');
    expect(adminView.contact.phone).toBe('+91 98111 22334');

    const southReport = INITIAL_REPORTS[2]; // DL-SOUTH
    expect(() =>
      readProtectedReportDetails(southReport, ADMIN_NORTH, {
        jurisdictionCode: 'DL-SOUTH',
        utilityId: 'util_discom_south',
      }),
    ).toThrow(/Not allowed/);
  });

  it('rejects citizen attempts to manage incidents, acknowledge, or publish updates', () => {
    expect(() =>
      acknowledgeIncident({ incident: INITIAL_INCIDENTS[1], actor: CITIZEN_MAYA }),
    ).toThrow(/Not allowed/);
    expect(() =>
      publishPublicUpdate({
        updates: INITIAL_PUBLIC_UPDATES,
        draft: {
          areaId: 'area_north_civil',
          title: 'Unauthorized update',
          summary: 'Attempting to publish without admin role.',
          sourceLabel: 'Fake desk',
        },
        actor: { id: 'spoof', role: 'superadmin' },
      }),
    ).toThrow(/Not allowed/);
  });
});

describe('configurable rules, escalation timers, and immutable status history', () => {
  it('validates configurable escalation rules and service-impact categories', () => {
    const validRules = normalizeEscalationRules({
      critical: { ackTimeoutMinutes: 15, escalationTier1Minutes: 30, escalationTier2Minutes: 60, restorationReviewMinutes: 45 },
    });
    expect(validRules.valid).toBe(true);
    expect(validRules.rules.critical.ackTimeoutMinutes).toBe(15);

    const invalidRules = normalizeEscalationRules({
      critical: { ackTimeoutMinutes: 60, escalationTier1Minutes: 30, escalationTier2Minutes: 15 },
    });
    expect(invalidRules.valid).toBe(false);
    expect(invalidRules.errors.length).toBeGreaterThanOrEqual(2);

    const customCats = normalizeServiceImpactCategories([
      { id: 'dialysis_hub', label: 'Public Dialysis Hub', shortLabel: 'Dialysis', severityWeight: 5, critical: true, defaultDepartmentId: 'dept_health', priorityBoostMinutes: 25 },
      { id: 'dialysis_hub', label: 'Duplicate', severityWeight: 3 },
      { id: 'bad_weight', label: 'Invalid', severityWeight: 9 },
    ]);
    expect(customCats.valid).toBe(false);
    expect(customCats.categories).toHaveLength(1);
    expect(customCats.categories[0].id).toBe('dialysis_hub');
  });

  it('computes overdue acknowledgements, advances escalation idempotently, and preserves history', () => {
    const unacked = INITIAL_INCIDENTS[1]; // water_pumping + emergency_shelter (critical, reported 14:30)
    const evalResult = evaluateEscalationStatus(unacked, {
      rules: DEFAULT_ESCALATION_RULES,
      categories: DEFAULT_SERVICE_IMPACT_CATEGORIES,
      nowIso: '2026-12-30T17:00:00Z',
    });
    expect(evalResult.ruleTierId).toBe('critical');
    expect(evalResult.ackOverdue).toBe(true);
    expect(evalResult.requiredTier).toBe('tier_2_district_control');
    expect(evalResult.shouldEscalate).toBe(true);

    const originalLen = unacked.statusHistory.length;
    const escalated = advanceEscalationIfDue({
      incident: unacked,
      nowIso: '2026-12-30T17:00:00Z',
    });
    expect(escalated.changed).toBe(true);
    expect(escalated.incident.escalatedTier).toBe('tier_2_district_control');
    expect(escalated.incident.statusHistory).toHaveLength(originalLen + 1);
    expect(unacked.statusHistory).toHaveLength(originalLen); // immutable original

    const secondPass = advanceEscalationIfDue({
      incident: escalated.incident,
      nowIso: '2026-12-30T17:01:00Z',
    });
    expect(secondPass.changed).toBe(false);
  });

  it('enforces valid lifecycle transitions and appends complete status history entries', () => {
    const acked = acknowledgeIncident({
      incident: INITIAL_INCIDENTS[1],
      actor: ADMIN_GLOBAL,
      note: 'Dispatched transformer inspection team.',
      nowIso: '2026-12-30T16:40:00Z',
    });
    expect(acked.status).toBe('acknowledged');
    expect(acked.acknowledgedAt).toBe('2026-12-30T16:40:00Z');

    const dispatched = transitionIncidentStatus({
      incident: acked,
      nextStatus: 'crew_dispatched',
      actor: ADMIN_GLOBAL,
      sourceLabel: 'South DISCOM Dispatch',
      verificationState: 'verified_official',
      confidence: 'high',
      nowIso: '2026-12-30T16:50:00Z',
    });
    expect(dispatched.status).toBe('crew_dispatched');
    expect(dispatched.statusHistory.at(-1)).toMatchObject({
      fromStatus: 'acknowledged',
      toStatus: 'crew_dispatched',
      sourceLabel: 'South DISCOM Dispatch',
      verificationState: 'verified_official',
      confidence: 'high',
      timestamp: '2026-12-30T16:50:00Z',
    });

    expect(() =>
      transitionIncidentStatus({
        incident: INITIAL_INCIDENTS[1], // reported
        nextStatus: 'closed',
        actor: ADMIN_GLOBAL,
      }),
    ).toThrow(/Invalid status transition/);
  });
});

describe('privacy, unsafe instructions, unverified estimates, and public updates', () => {
  it('redacts personal contact data, IDs, coordinates, and HTML markup', () => {
    const raw = 'Call +91 98111 22334 or test@example.org Flat No 12B, Aadhaar 1234 5678 9012, 28.6139, 77.2090 <script>alert(1)</script>';
    const clean = redactPublicText(raw);
    expect(clean).not.toContain('98111 22334');
    expect(clean).not.toContain('test@example.org');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('28.6139');
    expect(clean).not.toContain('<script>');
  });

  it('blocks unsafe electrical instructions and unverified restoration estimates', () => {
    expect(detectUnsafeTechnicalInstructions('Just bypass the circuit breaker and backfeed generator into wall socket').unsafe).toBe(true);
    expect(detectUnverifiedRestorationEstimate('Power definitely back by 4 pm', { verificationState: 'unverified_report' }).blocked).toBe(true);
    expect(detectUnverifiedRestorationEstimate('Power estimated back by 4 pm', { verificationState: 'verified_official' }).blocked).toBe(false);

    const badReport = submitOutageReport({
      draft: {
        areaId: 'area_north_civil',
        incidentCategoryId: 'feeder_fault',
        durationMinutes: 60,
        landmarkSummary: 'Open the transformer and replace the fuse with copper wire.',
        safetyConfirmed: true,
      },
    });
    expect(badReport.ok).toBe(false);
    expect(badReport.fieldErrors.landmarkSummary).toMatch(/unsafe|Do not publish/i);

    expect(() =>
      publishPublicUpdate({
        updates: INITIAL_PUBLIC_UPDATES,
        draft: {
          areaId: 'area_north_civil',
          title: 'Rumor restoration notice',
          summary: 'Guaranteed restored in 2 hours according to chat message.',
          sourceLabel: 'Unverified forward',
          verificationState: 'unverified_report',
          confidence: 'low',
        },
        actor: ADMIN_GLOBAL,
      }),
    ).toThrow(/verified official utility sources/i);
  });

  it('strips sensitive operational fields from essential-service register records', () => {
    const injected = [
      {
        ...INITIAL_ESSENTIAL_FACILITIES[0],
        fuelReserveLiters: 1800,
        generatorSerial: 'GEN-SECRET-99',
        securityCode: '8421',
        patientCount: 42,
        latitude: 28.68,
        longitude: 77.22,
        scadaEndpoint: 'https://internal.local/scada',
      },
    ];
    const sanitized = sanitizeEssentialServiceRegister(injected);
    expect(sanitized[0].fuelReserveLiters).toBeUndefined();
    expect(sanitized[0].generatorSerial).toBeUndefined();
    expect(sanitized[0].securityCode).toBeUndefined();
    expect(sanitized[0].patientCount).toBeUndefined();
    expect(sanitized[0].latitude).toBeUndefined();
    expect(sanitized[0].scadaEndpoint).toBeUndefined();
  });

  it('validates uploaded evidence metadata strictly', () => {
    expect(validateEvidenceMetadata({ fileName: 'notice.jpg', mimeType: 'image/jpeg', sizeBytes: 1024 }).valid).toBe(true);
    expect(validateEvidenceMetadata({ fileName: '../secret.jpg', mimeType: 'image/jpeg', sizeBytes: 1024 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ fileName: 'evil.html', mimeType: 'text/html', sizeBytes: 100 }).valid).toBe(false);
    expect(validateEvidenceMetadata({ fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 9 * 1024 * 1024 }).valid).toBe(false);
  });

  it('builds public dashboard views with source, timestamp, verification state, and offline summary', () => {
    const view = buildPublicDashboardView({
      updates: INITIAL_PUBLIC_UPDATES,
      incidents: INITIAL_INCIDENTS,
      reports: INITIAL_REPORTS,
      facilities: INITIAL_ESSENTIAL_FACILITIES,
    });
    expect(view.updates.every((u) => u.sourceLabel && u.timestamp && u.confidence && u.verificationState)).toBe(true);
    const serialized = JSON.stringify(view.publicReports);
    expect(serialized).not.toContain('maya.nair@example.org');
    expect(serialized).not.toContain('+91 98111 22334');

    const text = buildOfflinePlainTextSummary(view);
    expect(text).toContain('112');
    expect(text).toContain('1912');
    expect(text).toContain('108');
  });
});
