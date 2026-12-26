import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_RULES,
  SAMPLE_OBSERVATIONS,
  SAMPLE_TENDER_RECORDS,
} from './catalog.js';
import {
  buildAmendmentTimeline,
  buildExportChecklistJson,
  buildExportChecklistText,
  computeMilestoneProgress,
  createCorrectionReport,
  createObservationEntry,
  evaluateRecordFlags,
  evaluateStageTransition,
  filterTenderRecords,
  transitionCorrectionReport,
  validateSourceMetadata,
} from './engine.js';
import { maskReferenceForExport, redactSensitiveText, scanSensitiveInput } from './privacy.js';

describe('tenderClarificationHistory domain engine (#5454)', () => {
  describe('source validation & jurisdiction rules', () => {
    it('validates all sample tender records and jurisdiction rule profiles have complete metadata', () => {
      for (const record of SAMPLE_TENDER_RECORDS) {
        const res = validateSourceMetadata(record);
        expect(res.valid, `Record ${record.id} issues: ${res.issues.join(', ')}`).toBe(true);
        expect(res.isGovDomain).toBe(true);
      }

      for (const rule of JURISDICTION_RULES) {
        const res = validateSourceMetadata(rule);
        expect(res.valid, `Rule ${rule.id} issues: ${res.issues.join(', ')}`).toBe(true);
        expect(rule.ruleVersion).toBeTruthy();
        expect(res.isGovDomain).toBe(true);
      }
    });

    it('rejects unsafe URLs, missing source titles, and malformed dates', () => {
      const bad = validateSourceMetadata({
        sourceTitle: '',
        sourceUrl: 'javascript:alert(1)',
        jurisdictionLabel: '',
        effectiveDate: '2026/10/10',
        lastVerifiedDate: 'invalid',
      });
      expect(bad.valid).toBe(false);
      expect(bad.normalizedUrl).toBe('');
      expect(bad.issues.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('stale and conflict flags', () => {
    it('marks fresh non-conflicting record as verified_current', () => {
      const unionRecord = SAMPLE_TENDER_RECORDS.find((r) => r.id === 'union-solar-inverters-2026');
      const flags = evaluateRecordFlags(unionRecord, { referenceDate: DEFAULT_REFERENCE_DATE });
      expect(flags.isStale).toBe(false);
      expect(flags.hasConflict).toBe(false);
      expect(flags.qualityStatus).toBe('verified_current');
    });

    it('flags conflicting amendments and dependency conflicts', () => {
      const kaRecord = SAMPLE_TENDER_RECORDS.find((r) => r.id === 'ka-chlorine-dosing-2026');
      const flags = evaluateRecordFlags(kaRecord, { referenceDate: DEFAULT_REFERENCE_DATE });
      expect(flags.hasConflict).toBe(true);
      expect(flags.qualityStatus).toBe('conflicting');
      expect(flags.conflictingChanges.length).toBe(1);
    });

    it('flags records whose last-verified date exceeds threshold as stale', () => {
      const mhRecord = SAMPLE_TENDER_RECORDS.find((r) => r.id === 'mh-street-drain-desilting-2026');
      const flags = evaluateRecordFlags(mhRecord, { referenceDate: DEFAULT_REFERENCE_DATE });
      expect(flags.isStale).toBe(true);
      expect(flags.ageDays).toBeGreaterThan(90);
      expect(flags.qualityStatus).toBe('stale');
    });
  });

  describe('workflow transitions & timeline', () => {
    it('allows valid procurement stage transitions and rejects invalid jumps', () => {
      const ok = evaluateStageTransition('notice_published', 'pre_bid_clarification');
      expect(ok.allowed).toBe(true);

      const okCancel = evaluateStageTransition('technical_evaluation', 'cancelled_or_reinvited');
      expect(okCancel.allowed).toBe(true);

      const badJump = evaluateStageTransition('notice_published', 'award_or_outcome_pending');
      expect(badJump.allowed).toBe(false);

      const sameStage = evaluateStageTransition('bid_submission_window', 'bid_submission_window');
      expect(sameStage.allowed).toBe(false);

      const unknown = evaluateStageTransition('unknown_stage', 'notice_published');
      expect(unknown.allowed).toBe(false);
    });

    it('builds sorted amendment timeline marking superseded and latest versions', () => {
      const unionRecord = SAMPLE_TENDER_RECORDS.find((r) => r.id === 'union-solar-inverters-2026');
      const timeline = buildAmendmentTimeline(unionRecord);
      expect(timeline.versions).toHaveLength(2);
      expect(timeline.versions[0].versionNumber).toBe(1);
      expect(timeline.versions[0].isSuperseded).toBe(true);
      expect(timeline.versions[0].isLatest).toBe(false);
      expect(timeline.versions[1].versionNumber).toBe(2);
      expect(timeline.versions[1].isLatest).toBe(true);
      expect(timeline.totalChanges).toBe(4);
    });
  });

  describe('search, filtering & milestones', () => {
    it('filters by query, jurisdiction, stage, category, and quality flags', () => {
      const ip65 = filterTenderRecords(SAMPLE_TENDER_RECORDS, { query: 'IP65' });
      expect(ip65).toHaveLength(1);
      expect(ip65[0].record.id).toBe('union-solar-inverters-2026');

      const staleOnly = filterTenderRecords(SAMPLE_TENDER_RECORDS, { qualityFilter: 'stale' });
      expect(staleOnly.every((item) => item.flags.isStale)).toBe(true);
      expect(staleOnly.length).toBeGreaterThanOrEqual(1);

      const conflictsOnly = filterTenderRecords(SAMPLE_TENDER_RECORDS, {
        qualityFilter: 'conflicting',
      });
      expect(conflictsOnly).toHaveLength(1);
      expect(conflictsOnly[0].record.id).toBe('ka-chlorine-dosing-2026');

      const none = filterTenderRecords(SAMPLE_TENDER_RECORDS, { query: 'zzz-no-match-999' });
      expect(none).toHaveLength(0);
    });

    it('computes milestone progress accurately', () => {
      const record = SAMPLE_TENDER_RECORDS[0];
      const progress = computeMilestoneProgress(record, [record.milestones[0].id, record.milestones[1].id]);
      expect(progress.total).toBe(4);
      expect(progress.completed).toBe(2);
      expect(progress.percent).toBe(50);
      expect(progress.requiredCompleted).toBe(2);
      expect(progress.requiredTotal).toBe(3);
    });
  });

  describe('privacy scanning, redaction & observations', () => {
    it('detects and redacts sensitive identifiers and credentials', () => {
      const sample =
        'OTP: 482910 email raj@example.org phone 9876543210 aadhaar 1234 5678 9012 PAN ABCDE1234F UPI test@okaxis IFSC SBIN0001234';
      const scan = scanSensitiveInput(sample);
      expect(scan.blocked).toBe(true);
      expect(scan.categories).toContain('credential');
      expect(scan.categories).toContain('aadhaar');
      expect(scan.categories).toContain('pan');
      expect(scan.categories).toContain('email');
      expect(scan.categories).toContain('phone');

      const redacted = redactSensitiveText(sample);
      expect(redacted.redactionCount).toBeGreaterThanOrEqual(6);
      expect(redacted.text).not.toContain('482910');
      expect(redacted.text).not.toContain('1234 5678 9012');
      expect(redacted.text).not.toContain('ABCDE1234F');
      expect(redacted.text).not.toContain('raj@example.org');
      expect(redacted.text).not.toContain('9876543210');
    });

    it('masks intermediate segments of tender reference numbers for exports', () => {
      expect(maskReferenceForExport('GEM/2026/B/581902')).toBe('GEM/2***/***/581902');
    });

    it('creates unverified observations and blocks PII or unsafe URLs', () => {
      const blocked = createObservationEntry({
        tenderId: 'union-solar-inverters-2026',
        category: 'date_discrepancy',
        summary: 'Portal asked for password: secret123 and Aadhaar 1234 5678 9012',
      });
      expect(blocked.ok).toBe(false);

      const badUrl = createObservationEntry({
        tenderId: 'union-solar-inverters-2026',
        category: 'portal_availability',
        summary: 'Observed a broken link on the tender annexure section today.',
        referenceUrl: 'javascript:alert(1)',
      });
      expect(badUrl.ok).toBe(false);

      const valid = createObservationEntry({
        tenderId: 'union-solar-inverters-2026',
        category: 'clause_change_spotted',
        summary: 'Corrigendum PDF lists revised warranty duration phrasing on page 3.',
        referenceUrl: 'https://gem.gov.in/',
      });
      expect(valid.ok).toBe(true);
      expect(valid.entry.tier).toBe('observation');
      expect(valid.entry.status).toBe('unverified');
    });
  });

  describe('correction report lifecycle & exports', () => {
    it('creates and transitions local correction reports according to workflow rules', () => {
      const created = createCorrectionReport({
        tenderId: 'ka-chlorine-dosing-2026',
        issueType: 'conflicting_dates',
        description: 'Portal summary shows older closing date than Addendum v2 text.',
        suggestedSourceUrl: 'https://kppp.karnataka.gov.in/',
      });
      expect(created.ok).toBe(true);
      expect(created.report.status).toBe('submitted_local');

      const triaged = transitionCorrectionReport(created.report, 'triaged', 'Queued for source check');
      expect(triaged.ok).toBe(true);
      expect(triaged.report.history).toHaveLength(2);

      const invalid = transitionCorrectionReport(created.report, 'resolved_local');
      expect(invalid.ok).toBe(false);
    });

    it('excludes private notes by default and redacts them when explicitly included', () => {
      const tender = SAMPLE_TENDER_RECORDS[0];
      const secretNote = 'Ask desk about annexure. My phone is 9876543210.';

      const defaultTxt = buildExportChecklistText({
        tender,
        completedMilestoneIds: [tender.milestones[0].id],
        privateNote: secretNote,
        observations: SAMPLE_OBSERVATIONS,
        includePrivateNote: false,
      });
      expect(defaultTxt).toContain('Excluded by default for privacy.');
      expect(defaultTxt).not.toContain('9876543210');

      const includedTxt = buildExportChecklistText({
        tender,
        completedMilestoneIds: [tender.milestones[0].id],
        privateNote: secretNote,
        observations: SAMPLE_OBSERVATIONS,
        includePrivateNote: true,
      });
      expect(includedTxt).not.toContain('9876543210');
      expect(includedTxt).toContain('XXXXXX3210');

      const parsedJson = JSON.parse(
        buildExportChecklistJson({
          tender,
          completedMilestoneIds: [tender.milestones[0].id],
          privateNote: secretNote,
          observations: SAMPLE_OBSERVATIONS,
          includePrivateNote: true,
        }),
      );
      expect(parsedJson.schema).toBe('civic-tender-clarification-export/v1');
      expect(parsedJson.privateNote).not.toContain('9876543210');
      expect(parsedJson.checklist[0].completed).toBe(true);
    });
  });
});
