import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  buildJsonExport,
  buildMarkdownSummary,
  compareNoticeWithRestoration,
  computeChecklistProgress,
  createPlannedShutdownGovernanceEngine,
  detectConflictingNotices,
  detectDuplicateNotices,
  evaluateNoticeFreshnessAndFlags,
  filterShutdownRecords,
  getJurisdictionSeparatedRules,
  getOfficialComplaintRoutes,
  hasForbiddenShutdownPII,
  preserveAmendmentVersion,
  redactShutdownText,
  validateShutdownRecord,
} from './plannedShutdownMonitorService.js';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  ILLUSTRATIVE_SHUTDOWN_NOTICES,
  JURISDICTION_RULES_CATALOG,
  OFFICIAL_COMPLAINT_ROUTES,
} from '../data/plannedShutdownMonitorData.js';
import { PermissionDeniedError, setCurrentActor } from './accessControl.js';

const ADMIN = { id: 'admin-1', role: 'admin', name: 'Verified Admin' };
const CITIZEN = { id: 'citizen-1', role: 'citizen', name: 'Resident' };

describe('plannedShutdownMonitorService', () => {
  beforeEach(() => {
    setCurrentActor(null);
  });

  afterEach(() => {
    setCurrentActor(null);
  });

  describe('validation and invalid/incomplete records', () => {
    it('accepts a complete valid notice record and warns on non-.gov.in utility domains', () => {
      const result = validateShutdownRecord({
        id: 'test-1',
        utilityType: 'electricity',
        authorityLevel: 'agency',
        issuingAuthority: 'Sample Discom',
        jurisdiction: { level: 'state', states: ['Delhi'], districts: [], localBody: '' },
        areaScope: 'Feeder Corridor X',
        sourceUrl: 'https://www.bsesdelhi.com',
        publicationDate: '2026-12-20',
        effectiveDate: '2026-12-21',
        plannedStart: '2026-12-21T09:00:00Z',
        plannedEnd: '2026-12-21T13:00:00Z',
        lastVerifiedAt: '2026-12-21T10:00:00Z',
        verificationStatus: 'verified',
        recordOrigin: 'official_published',
      });
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
      expect(result.warnings.some((w) => w.includes('.gov.in/.nic.in'))).toBe(true);
    });

    it('rejects incomplete records, inverted windows, unsafe URLs, and invalid jurisdictions', () => {
      const result = validateShutdownRecord({
        id: '',
        utilityType: 'unknown',
        authorityLevel: 'planet',
        issuingAuthority: '',
        jurisdiction: { level: 'national', states: ['Delhi'], districts: [], localBody: '' },
        sourceUrl: 'javascript:alert(1)',
        publicationDate: 'bad-date',
        effectiveDate: '',
        plannedStart: '2026-12-21T15:00:00Z',
        plannedEnd: '2026-12-21T12:00:00Z',
        verificationStatus: 'bogus',
        recordOrigin: 'secret',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(8);
    });

    it('rejects prohibited personal data and credentials inside records', () => {
      const result = validateShutdownRecord({
        ...ILLUSTRATIVE_SHUTDOWN_NOTICES[1],
        reasonSummary: 'Contact 9876543210 with OTP 123456 and Aadhaar 1234 5678 9012',
      });
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Record contains prohibited personal data or credentials.');
    });
  });

  describe('PII detection and redaction', () => {
    it('detects Aadhaar, PAN, email, phone, IFSC, OTP, password, and bearer tokens', () => {
      expect(hasForbiddenShutdownPII('Aadhaar 1234 5678 9012')).toBe(true);
      expect(hasForbiddenShutdownPII('PAN ABCDE1234F')).toBe(true);
      expect(hasForbiddenShutdownPII('user@example.org')).toBe(true);
      expect(hasForbiddenShutdownPII('+91 9876543210')).toBe(true);
      expect(hasForbiddenShutdownPII('IFSC SBIN0001234')).toBe(true);
      expect(hasForbiddenShutdownPII('my otp is 9999')).toBe(true);
      expect(hasForbiddenShutdownPII('Bearer eyJhbGciOiJIUzI1NiJ9.abc.def')).toBe(true);
      expect(hasForbiddenShutdownPII('Power stopped on Feeder F-12 at 10:00')).toBe(false);
    });

    it('redacts sensitive values and house addresses from exported text', () => {
      const out = redactShutdownText(
        'Flat 42B near main line, email test@example.org, IFSC SBIN0001234, phone 9876543210, password secret'
      );
      expect(out).not.toContain('test@example.org');
      expect(out).not.toContain('SBIN0001234');
      expect(out).not.toContain('9876543210');
      expect(out).not.toContain('Flat 42B');
      expect(out).toContain('[REDACTED_EMAIL]');
      expect(out).toContain('[REDACTED_IFSC]');
      expect(out).toContain('[REDACTED_ADDRESS]');
    });
  });

  describe('duplicates, conflicts, freshness/expiry, and amendments', () => {
    it('detects exact duplicates while ignoring superseded version pairs of the same group', () => {
      const base = ILLUSTRATIVE_SHUTDOWN_NOTICES[1];
      const dup = { ...base, id: 'dup-copy', noticeGroupId: 'grp-other' };
      const duplicates = detectDuplicateNotices([ILLUSTRATIVE_SHUTDOWN_NOTICES[0], base, dup]);
      expect(duplicates.some((d) => d.type === 'exact_duplicate' && d.secondId === 'dup-copy')).toBe(true);
      expect(
        duplicates.some(
          (d) =>
            (d.firstId === 'psn-dl-elec-2026-001-v1' && d.secondId === 'psn-dl-elec-2026-001-v2') ||
            (d.firstId === 'psn-dl-elec-2026-001-v2' && d.secondId === 'psn-dl-elec-2026-001-v1')
        )
      ).toBe(false);
    });

    it('detects conflicting overlapping notices in the illustrative Pune water pair', () => {
      const conflicts = detectConflictingNotices(ILLUSTRATIVE_SHUTDOWN_NOTICES);
      expect(
        conflicts.some(
          (c) =>
            c.firstId === 'psn-mh-pune-water-2026-002a' &&
            c.secondId === 'psn-mh-pune-water-2026-002b'
        )
      ).toBe(true);
    });

    it('flags stale, incomplete, unavailable, conflicting, and superseded records accurately', () => {
      const staleEval = evaluateNoticeFreshnessAndFlags(
        ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-up-elec-2026-004'),
        { now: '2026-12-26T09:00:00Z' }
      );
      expect(staleEval.isStale).toBe(true);
      expect(staleEval.effectiveStatus).toBe('stale');

      const incompleteEval = evaluateNoticeFreshnessAndFlags(
        ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-dl-water-2026-005'),
        { now: '2026-12-26T09:00:00Z' }
      );
      expect(incompleteEval.flags).toContain('incomplete');
      expect(incompleteEval.flags).toContain('missing_source_url');

      const unavailableEval = evaluateNoticeFreshnessAndFlags(
        ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-dl-gas-2026-006'),
        { now: '2026-12-26T09:00:00Z' }
      );
      expect(unavailableEval.effectiveStatus).toBe('unavailable');
    });

    it('preserves immutable amendment history when creating a new version', () => {
      const original = ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-ka-blr-water-2026-003');
      const { previous, next } = preserveAmendmentVersion(
        original,
        { plannedEnd: '2026-12-17T16:00:00Z' },
        { changedAt: '2026-12-17T11:00:00Z', reason: 'Valve pressure testing extended' }
      );
      expect(previous.verificationStatus).toBe('superseded');
      expect(previous.supersededById).toBe(next.id);
      expect(next.version).toBe(2);
      expect(next.supersedesId).toBe(original.id);
      expect(next.amendmentHistory).toHaveLength(1);
      expect(next.amendmentHistory[0].reason).toBe('Valve pressure testing extended');
      expect(() => preserveAmendmentVersion(original, {}, { reason: '' })).toThrow(/reason/i);
    });
  });

  describe('restoration comparison and strict user-vs-official separation', () => {
    it('computes delayed and early restoration outcomes solely from official updates', () => {
      const delayed = compareNoticeWithRestoration(
        ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-dl-elec-2026-001-v2'),
        [{ id: 'u1', noticeId: 'psn-dl-elec-2026-001-v2', note: 'Still no power at 18:00', areaCorridor: 'A' }]
      );
      expect(delayed.officialOutcome).toBe('delayed');
      expect(delayed.varianceMinutes).toBe(75);
      expect(delayed.userEnteredObservations[0].isOfficialStatus).toBe(false);
      expect(delayed.userEnteredObservations[0].recordOrigin).toBe('user_entered');

      const early = compareNoticeWithRestoration(
        ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-ka-blr-water-2026-003')
      );
      expect(early.officialOutcome).toBe('restored_early');
      expect(early.varianceMinutes).toBe(-20);
    });

    it('never lets user-entered notes turn an unconfirmed notice into restored', () => {
      const unconfirmed = ILLUSTRATIVE_SHUTDOWN_NOTICES.find((n) => n.id === 'psn-up-elec-2026-004');
      const result = compareNoticeWithRestoration(unconfirmed, [
        { id: 'u2', noticeId: unconfirmed.id, note: 'Neighbours say power came back', areaCorridor: 'Ref' },
      ]);
      expect(result.officialOutcome).toBe('no_official_update');
      expect(result.hasOfficialConfirmation).toBe(false);
      expect(result.userEnteredObservations).toHaveLength(1);
      expect(result.userEnteredObservations[0].isOfficialStatus).toBe(false);
    });
  });

  describe('jurisdiction boundaries and complaint routing', () => {
    it('keeps national, state, district, municipal, and agency rules strictly separate', () => {
      const delhiRules = getJurisdictionSeparatedRules(JURISDICTION_RULES_CATALOG, {
        utilityType: 'electricity',
        state: 'Delhi',
      });
      expect(delhiRules.national.length).toBeGreaterThan(0);
      expect(delhiRules.state.every((r) => r.jurisdiction.states.includes('Delhi'))).toBe(true);
      expect(delhiRules.agency.every((r) => r.jurisdiction.states.includes('Delhi'))).toBe(true);
      expect(delhiRules.state.some((r) => r.jurisdiction.states.includes('Uttar Pradesh'))).toBe(false);

      const puneWaterRules = getJurisdictionSeparatedRules(JURISDICTION_RULES_CATALOG, {
        utilityType: 'water',
        state: 'Maharashtra',
      });
      expect(puneWaterRules.district.length).toBe(1);
      expect(puneWaterRules.municipal.length).toBe(1);
      expect(puneWaterRules.municipal[0].jurisdiction.localBody).toBe('Pune Municipal Corporation');
    });

    it('scopes complaint routes to the selected state and flags stale UP route', () => {
      const upRoutes = getOfficialComplaintRoutes(OFFICIAL_COMPLAINT_ROUTES, {
        utilityType: 'electricity',
        state: 'Uttar Pradesh',
        now: '2026-12-26T09:00:00Z',
      });
      expect(upRoutes.jurisdictionRoutes).toHaveLength(1);
      expect(upRoutes.jurisdictionRoutes[0].freshness.isStale).toBe(true);
      expect(upRoutes.hasLocalVerifiedRoute).toBe(false);
      expect(upRoutes.nationalReferenceRoutes.length).toBe(1);
    });

    it('filters notices accurately and supports excluding superseded history', () => {
      const activeOnly = filterShutdownRecords(ILLUSTRATIVE_SHUTDOWN_NOTICES, {
        utilityType: 'electricity',
        state: 'Delhi',
        includeSuperseded: false,
      });
      expect(activeOnly.every((x) => x.meta.effectiveStatus !== 'superseded')).toBe(true);
      expect(activeOnly).toHaveLength(1);
    });
  });

  describe('checklist progress and exports', () => {
    it('tracks required and optional checklist progress separately', () => {
      const progress = computeChecklistProgress(EVIDENCE_CHECKLIST_ITEMS, {
        'chk-notice-copy': true,
        'chk-area-corridor': true,
        'chk-amendment-check': true,
      });
      expect(progress.requiredDone).toBe(2);
      expect(progress.requiredTotal).toBe(4);
      expect(progress.requiredPercent).toBe(50);
      expect(progress.optionalDone).toBe(1);
    });

    it('redacts PII and labels non-official status in Markdown and JSON exports', () => {
      const payload = {
        utilityType: 'electricity',
        selectedState: 'Delhi',
        selectedNotice: ILLUSTRATIVE_SHUTDOWN_NOTICES[1],
        comparison: compareNoticeWithRestoration(ILLUSTRATIVE_SHUTDOWN_NOTICES[1]),
        checklistItems: EVIDENCE_CHECKLIST_ITEMS,
        checkedMap: { 'chk-notice-copy': true },
        userObservations: [{ id: 'o1', observedAt: '2026-12-20T16:30', areaCorridor: 'Flat 9B', note: 'Email me@example.org' }],
        privateNotes: 'Remember OTP 445566 and Aadhaar 1234 5678 9012',
        routes: OFFICIAL_COMPLAINT_ROUTES.slice(0, 1),
      };

      const md = buildMarkdownSummary(payload);
      expect(md).toContain('NOT a government authority');
      expect(md).toContain('ILLUSTRATIVE SAMPLE FIXTURE');
      expect(md).toContain('NOT Official Status');
      expect(md).not.toContain('me@example.org');
      expect(md).not.toContain('1234 5678 9012');

      const json = JSON.parse(buildJsonExport(payload));
      expect(json.userEnteredObservations[0].isOfficialStatus).toBe(false);
      expect(json.privateNotes).not.toContain('1234 5678 9012');
    });
  });

  describe('governance permissions and auditable change history', () => {
    it('denies review queue, moderation, and audit log to anonymous and citizen actors', () => {
      const engine = createPlannedShutdownGovernanceEngine({
        initialRecords: ILLUSTRATIVE_SHUTDOWN_NOTICES,
        enforceClientPermission: true,
      });

      setCurrentActor(null);
      expect(() => engine.getReviewQueue()).toThrow(PermissionDeniedError);
      expect(() =>
        engine.moderateItem(null, { targetId: 'psn-up-elec-2026-004', decision: 'approved', reason: 'test' })
      ).toThrow(PermissionDeniedError);
      expect(() => engine.getAuditLog()).toThrow(PermissionDeniedError);

      setCurrentActor(CITIZEN);
      expect(() => engine.getReviewQueue()).toThrow(PermissionDeniedError);
      expect(() => engine.getAuditLog()).toThrow(PermissionDeniedError);
    });

    it('allows verified admin to moderate records and creates an append-only redacted audit trail', () => {
      const engine = createPlannedShutdownGovernanceEngine({
        initialRecords: ILLUSTRATIVE_SHUTDOWN_NOTICES,
        enforceClientPermission: true,
        nowFn: () => '2026-12-26T10:00:00Z',
      });

      setCurrentActor(ADMIN);
      const queue = engine.getReviewQueue();
      expect(queue.some((q) => q.record.id === 'psn-up-elec-2026-004')).toBe(true);

      const { record, auditEntry } = engine.moderateItem(ADMIN, {
        targetId: 'psn-up-elec-2026-004',
        decision: 'approved',
        reason: 'Re-checked official UPPCL portal notice',
        reviewerNotes: 'Avoid phone 9876543210',
      });

      expect(record.verificationStatus).toBe('verified');
      expect(auditEntry.previousStatus).toBe('stale');
      expect(auditEntry.nextStatus).toBe('verified');
      expect(auditEntry.reviewerNotes).toContain('[REDACTED_PHONE]');
      expect(engine.getAuditLog()).toHaveLength(1);
    });
  });
});
