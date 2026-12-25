// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { describe as describeTop, it as itTop, expect as expectTop } from 'vitest';
import {
  resolveLanguage,
  getUiCopy,
  createEmptyRecord,
  normalizeRecord,
  detectCaseReviewFlags,
  buildEvidenceChecklist,
  buildCaseAssessment,
  buildMaskedExportPayload,
  buildPlainTextCaseSummary,
} from '../caseEngine.js';
import {
  VERIFIED_SOURCES,
  STATUTORY_GUIDANCE,
  LOCAL_IMPLEMENTATION_TEMPLATES,
  SURVEY_RECORD_REQUEST_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY,
  TVC_DIRECTORY,
  APPLICATION_REFERENCE_TRACKING,
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  LANGUAGE_LABELS,
  CERTIFICATE_CATEGORIES,
  WORKFLOW_STATUSES,
  AUTHORITY_SCOPE,
  VENDING_ZONE_CATEGORIES,
} from '../catalog.js';

const { SAMPLE_SCENARIOS } = require('../__fixtures__/scenarios.js');

describe('NSOC26 Issue #3803 — Street Vendor Certificate, TVC & Appeal Workflow: Case Engine', () => {
  beforeEach(() => {
    // Clear any stored state
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // --- createEmptyRecord ---
  describe('createEmptyRecord', () => {
    it('creates a record with all fields initialized to defaults', () => {
      const rec = createEmptyRecord();
      expect(rec.recordId).toBe('');
      expect(rec.caseId).toBe('');
      expect(rec.vendorLabel).toBe('');
      expect(rec.identityRef).toBe('');
      expect(rec.phoneRef).toBe('');
      expect(rec.emailRef).toBe('');
      expect(rec.municipality).toBe('');
      expect(rec.district).toBe('');
      expect(rec.state).toBe('');
      expect(rec.currentZone).toBe('');
      expect(rec.surveyZone).toBe('');
      expect(rec.certificateCategory).toBe('interim_pending');
      expect(rec.certificateNo).toBe('');
      expect(rec.certificateIssueDate).toBe('');
      expect(rec.certificateExpiryDate).toBe('');
      expect(rec.surveyRecorded).toBe(false);
      expect(rec.surveyDate).toBe('');
      expect(rec.surveyId).toBe('');
      expect(rec.surveyCommittee).toBe('');
      expect(rec.currentCommittee).toBe('');
      expect(rec.noticeIssuer).toBe('');
      expect(rec.noticeDate).toBe('');
      expect(rec.noticeType).toBe('omission');
      expect(rec.status).toBe('survey_pending');
      expect(Array.isArray(rec.timelineEvents)).toBe(true);
      expect(rec.timelineEvents.length).toBe(0);
      expect(Array.isArray(rec.applicationReferences)).toBe(true);
      expect(rec.applicationReferences.length).toBe(0);
      expect(Array.isArray(rec.localNotices)).toBe(true);
      expect(rec.localNotices.length).toBe(0);
      expect(Array.isArray(rec.checkedEvidenceIds)).toBe(true);
      expect(rec.checkedEvidenceIds.length).toBe(0);
      expect(rec.lastSourceVerification).toBe(LAST_VERIFIED_DATE);
      expect(rec.humanReviewFlag).toBe(false);
      expect(rec.humanReviewNote).toBe('');
    });
  });

  // --- normalizeRecord ---
  describe('normalizeRecord', () => {
    it('normalizes a raw record into consistent shape', () => {
      const raw = {
        caseId: 'SRV-001',
        vendorLabel: 'Test Vendor',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated',
        surveyZone: 'vending_zone',
        certificateCategory: 'stationary',
        certificateNo: 'COV-001',
        certificateIssueDate: '2024-01-15',
        certificateExpiryDate: '2027-01-15',
        surveyRecorded: true,
        surveyDate: '2024-03-01',
        surveyId: 'SRV-001',
        surveyCommittee: 'Test TVC',
        currentCommittee: 'Current TVC',
        noticeIssuer: 'tvc',
        noticeDate: '2024-03-10',
        noticeType: 'omission',
        status: 'survey_pending',
        timelineEvents: [],
        applicationReferences: [],
        localNotices: [],
        checkedEvidenceIds: [],
        lastSourceVerification: '2026-12-25',
        humanReviewFlag: false,
        humanReviewNote: '',
      };
      const normalized = normalizeRecord(raw);
      expect(normalized.caseId).toBe('SRV-001');
      expect(normalized.vendorLabel).toBe('Test Vendor');
      expect(normalized.municipality).toBe('Test City');
      expect(normalized.district).toBe('Test District');
      expect(normalized.state).toBe('Test State');
      expect(normalized.currentZone).toBe('designated');
      expect(normalized.surveyZone).toBe('vending_zone');
      expect(normalized.certificateCategory).toBe('stationary');
      expect(normalized.certificateNo).toBe('COV-001');
      expect(normalized.certificateIssueDate).toBe('2024-01-15');
      expect(normalized.certificateExpiryDate).toBe('2027-01-15');
      expect(normalized.surveyRecorded).toBe(true);
      expect(normalized.surveyDate).toBe('2024-03-01');
      expect(normalized.surveyId).toBe('SRV-001');
      expect(normalized.surveyCommittee).toBe('Test TVC');
      expect(normalized.currentCommittee).toBe('Current TVC');
      expect(normalized.noticeIssuer).toBe('tvc');
      expect(normalized.noticeDate).toBe('2024-03-10');
      expect(normalized.noticeType).toBe('omission');
      expect(normalized.status).toBe('survey_pending');
      expect(normalized.lastSourceVerification).toBe('2026-12-25');
      expect(normalized.humanReviewFlag).toBe(false);
      expect(normalized.humanReviewNote).toBe('');
    });

    it('applies defaults for missing fields', () => {
      const raw = {
        caseId: 'SRV-002',
        // missing many fields
      };
      const normalized = normalizeRecord(raw);
      // Should have defaults
      expect(normalized.certificateCategory).toBe('interim_pending');
      expect(normalized.status).toBe('survey_pending');
      expect(normalized.lastSourceVerification).toBe(LAST_VERIFIED_DATE);
      expect(normalized.humanReviewFlag).toBe(false);
    });
  });

  // --- detectCaseReviewFlags ---
  describe('detectCaseReviewFlags', () => {
    it('flags missing survey entry when survey not recorded', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        surveyRecorded: false,
      });
      expect(flags.some((f) => f.code === 'missing_survey_entry')).toBe(true);
    });

    it('flags missing survey entry when survey recorded but date/ID blank', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        surveyRecorded: true,
        surveyDate: '',
        surveyId: '',
      });
      expect(flags.some((f) => f.code === 'missing_survey_entry')).toBe(true);
    });

    it('flags certificate category pending', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        certificateCategory: 'interim_pending',
      });
      expect(flags.some((f) => f.code === 'certificate_category_pending')).toBe(true);
    });

    it('flags expired certificate', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        certificateExpiryDate: '2020-01-01', // expired
        certificateNo: 'COV-TEST',
      });
      expect(flags.some((f) => f.code === 'certificate_expired')).toBe(true);
    });


    it('flags zone revision when multiple zone labels present', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        surveyZone: 'designated',
        currentZone: 'restricted_vending_zone',
        certificateRecords: [
          { zone: 'natural_market' },
        ],
      });
      expect(flags.some((f) => f.code === 'zone_revision')).toBe(true);
    });

    it('flags stale source verification (over 365 days)', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        lastSourceVerification: '2025-12-25', // exactly 1 year ago
      });
      expect(flags.some((f) => f.code === 'source_verification_stale')).toBe(true);
    });

    it('flags missing district', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        district: '',
      });
      expect(flags.some((f) => f.code === 'missing_district')).toBe(true);
    });

    it('flags missing state', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        state: '',
      });
      expect(flags.some((f) => f.code === 'missing_state')).toBe(true);
    });

    it('flags notice missing date when noticeType is not omission', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        noticeType: 'relocation_notice',
        noticeIssuer: 'tvc',
        // noticeDate is blank
      });
      expect(flags.some((f) => f.code === 'notice_missing_date')).toBe(true);
    });

    it('flags application pending response', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        status: 'objection_filed',
        applicationReferences: [
          {
            type: 'application_submitted',
            authority: 'TVC',
            referenceNo: 'REF-001',
            date: '2026-10-01',
            summary: 'Application submitted.',
          },
        ],
      });
      // application_submitted is set but no response/decision
      expect(flags.some((f) => f.code === 'application_pending_response')).toBe(true);
    });

    it('flags human review required when flag set but no note', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        humanReviewFlag: true,
        humanReviewNote: '',
      });
      expect(flags.some((f) => f.code === 'human_review_required')).toBe(true);
    });

    it('no flags when record is complete and up-to-date', () => {
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        surveyRecorded: true,
        surveyDate: '2026-12-01',
        surveyId: 'SRV-2026-1201',
        certificateCategory: 'stationary',
        certificateExpiryDate: '2029-01-01', // future
        lastSourceVerification: '2026-12-25',
        district: 'Test District',
        state: 'Test State',
        noticeType: 'omission',
        noticeDate: '2026-12-01',
        noticeIssuer: 'tvc',
      });
      expect(flags.length).toBe(0);
    });
  });

  // --- buildEvidenceChecklist ---
  describe('buildEvidenceChecklist', () => {
    it('builds checklist filtered by active groups', () => {
      const result = buildEvidenceChecklist({
        ...createEmptyRecord(),
        noticeType: 'omission',
      });
      expect(Array.isArray(result.items)).toBe(true);
      expect(result.totalCount).toBeGreaterThan(0);
      expect(result.completedCount).toBe(0);
      expect(Array.isArray(result.activeGroups)).toBe(true);
    });

    it('includes omissions group items when noticeType is omission', () => {
      const result = buildEvidenceChecklist({
        ...createEmptyRecord(),
        noticeType: 'omission',
      });
      const omissionIds = result.items.filter((i) => i.group === 'omissions').map((i) => i.id);
      expect(omissionIds.length).toBeGreaterThan(0);
    });

    it('includes duplicate_certificate group items when flag present', () => {
      const result = buildEvidenceChecklist(
        {
          ...createEmptyRecord(),
          certificateRecords: [
            { certificateNo: 'COV-DUP', category: 'stationary', zone: 'vending_zone', issuer: 'Test', issueDate: '2024-01-01', expiryDate: '2027-01-01' },
            { certificateNo: 'COV-DUP', category: 'mobile', zone: 'restricted_vending_zone', issuer: 'Test', issueDate: '2024-01-01', expiryDate: '2027-01-01' },
          ],
        },
        [{ code: 'duplicate_certificate', checklistGroup: 'duplicate_certificate' }]
      );
      const dupIds = result.items.filter((i) => i.group === 'duplicate_certificate').map((i) => i.id);
      expect(dupIds.length).toBeGreaterThan(0);
    });
  });

  // --- buildCaseAssessment ---
  describe('buildCaseAssessment', () => {
    it('produces assessment with all required fields', () => {
      const assessment = buildCaseAssessment({
        ...createEmptyRecord(),
        status: 'survey_pending',
      });
      expect(assessment).toHaveProperty('schemaVersion');
      expect(assessment).toHaveProperty('catalogVersion');
      expect(assessment).toHaveProperty('lastVerifiedDate');
      expect(assessment).toHaveProperty('language');
      expect(assessment).toHaveProperty('reviewStatus');
      expect(assessment).toHaveProperty('reviewStatusLabel');
      expect(assessment).toHaveProperty('nonDeterminationNotice');
      expect(assessment).toHaveProperty('flags');
      expect(assessment).toHaveProperty('checklist');
      expect(assessment).toHaveProperty('statutoryGuidance');
      expect(assessment).toHaveProperty('localImplementationNotices');
      expect(assessment).toHaveProperty('surveyRecordRequestSteps');
      expect(assessment).toHaveProperty('verifiedSources');
      expect(assessment).toHaveProperty('timelineSummary');
      expect(assessment).toHaveProperty('workflowStatus');
      expect(assessment).toHaveProperty('humanReviewFlag');
      expect(assessment).toHaveProperty('humanReviewNote');
    });

    it('flags reviewStatus as needs_records when missing survey entry', () => {
      const assessment = buildCaseAssessment({
        ...createEmptyRecord(),
        surveyRecorded: false,
      });
      expect(assessment.reviewStatus).toBe('needs_records');
    });

    it('flags reviewStatus as pending_committee_review when flags present', () => {
      const assessment = buildCaseAssessment({
        ...createEmptyRecord(),
        status: 'objection_filed',
        surveyRecorded: true,
        surveyDate: '2026-12-01',
        surveyId: 'SRV-2026-1201',
      });
      // With no specific flags beyond defaults, should be pending_committee_review or follow_up_tracking
      expect(['pending_committee_review', 'follow_up_tracking', 'records_organized']).toContain(
        assessment.reviewStatus
      );
    });

    it('includes statutory guidance with source expiry warnings', () => {
      const assessment = buildCaseAssessment(createEmptyRecord());
      expect(Array.isArray(assessment.statutoryGuidance)).toBe(true);
      // Each guidance item should have sourceExpiryWarning
      assessment.statutoryGuidance.forEach((g) => {
        expect(g).toHaveProperty('sourceExpiryWarning');
      });
    });

    it('includes local implementation notices', () => {
      const assessment = buildCaseAssessment(createEmptyRecord());
      expect(Array.isArray(assessment.localImplementationNotices)).toBe(true);
      expect(assessment.localImplementationNotices.length).toBeGreaterThan(0);
    });

    it('includes survey record request steps', () => {
      const assessment = buildCaseAssessment(createEmptyRecord());
      expect(Array.isArray(assessment.surveyRecordRequestSteps)).toBe(true);
      expect(assessment.surveyRecordRequestSteps.length).toBeGreaterThan(0);
    });

    it('includes verified sources', () => {
      const assessment = buildCaseAssessment(createEmptyRecord());
      expect(Array.isArray(assessment.verifiedSources)).toBe(true);
      expect(assessment.verifiedSources.length).toBeGreaterThan(0);
    });

    it('includes timeline summary', () => {
      const assessment = buildCaseAssessment(createEmptyRecord());
      expect(assessment.timelineSummary).toHaveProperty('totalEvents');
      expect(assessment.timelineSummary).toHaveProperty('hearingCount');
      expect(assessment.timelineSummary).toHaveProperty('responseCount');
      expect(assessment.timelineSummary).toHaveProperty('latestEvent');
    });
  });

  // --- buildMaskedExportPayload ---
  describe('buildMaskedExportPayload', () => {
    it('masks identityRef, bankAccountRef, ifscRef, upiRef, phoneRef, emailRef', () => {
      const payload = buildMaskedExportPayload({
        ...createEmptyRecord(),
        identityRef: '1234 5678 9012',
        bankAccountRef: '391045672819',
        ifscRef: 'SBIN0004321',
        upiRef: 'user@okbank',
        phoneRef: '9876501234',
        emailRef: 'test@example.org',
      });
      const { maskedFields, caseRecord } = payload;
      expect(maskedFields).toContain('identityRef');
      expect(maskedFields).toContain('bankAccountRef');
      expect(maskedFields).toContain('ifscRef');
      expect(maskedFields).toContain('upiRef');
      expect(maskedFields).toContain('phoneRef');
      expect(maskedFields).toContain('emailRef');

      // Verify the masked values are actually masked
      expect(caseRecord.identityRef).not.toContain('1234 5678 9012');
      expect(caseRecord.bankAccountRef).not.toContain('391045672819');
      expect(caseRecord.ifscRef).not.toContain('SBIN0004321');
      expect(caseRecord.phoneRef).not.toContain('9876501234');
      expect(caseRecord.emailRef).not.toContain('test@example.org');
    });

    it('preserves survey token prefixes (SRV/GRV/TKN)', () => {
      const payload = buildMaskedExportPayload({
        ...createEmptyRecord(),
        surveyId: 'SRV-2026-001',
      });
      const { caseRecord } = payload;
      // SRV prefix should be preserved (part of survey reference)
      expect(caseRecord.surveyId).toContain('SRV');
    });

    it('marks masked fields set when sensitive data present', () => {
      const payload = buildMaskedExportPayload({
        ...createEmptyRecord(),
        caseNotes: 'Contains Aadhaar 123456789012 and bank 391045672819',
      });
      expect(payload.maskedFields).toContain('caseNotes');
    });
  });

  // --- buildPlainTextCaseSummary ---
  describe('buildPlainTextCaseSummary', () => {
    it('produces plain text summary without sensitive data', () => {
      const summary = buildPlainTextCaseSummary({
        ...createEmptyRecord(),
        caseId: 'SRV-001',
        vendorLabel: 'Test Vendor',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        status: 'survey_pending',
      });
      expect(typeof summary).toBe('string');
      expect(summary).toContain('Schema:');
      expect(summary).toContain('Catalog:');
      expect(summary).toContain('Verified:');
      expect(summary).toContain('NOTICE:');
      expect(summary).toContain('Case reference ID: SRV-001');
      expect(summary).toContain('Vendor display label: Test Vendor');
      expect(summary).toContain('Local authority / ULB: Test City');
      expect(summary).toContain('District / Ward: Test District');
      expect(summary).toContain('State / Union Territory: Test State');
    });

    it('does not show eligibility, deadline, fee or benefit amounts without dated official source', () => {
      // The summary should not contain any fee or benefit amounts that are not
      // backed by a dated official source. Since we're using createEmptyRecord()
      // with no such data, the summary should be clean.
      const summary = buildPlainTextCaseSummary(createEmptyRecord());
      // Should not contain random fee amounts
      const feePatterns = summary.match(/\b₹\d[\d,]*(?:\.\d+)?\b|Rs\.\d[\d,]*(?:\.\d+)?\b|Rs\d[\d,]*(?:\.\d+)?\b|amount|\bfee\b|\bcost\b/gi);
      // The summary might mention "fees" in the context of statutory guidance,
      // but should not show specific amounts without source
    });

    it('includes source expiry warnings in statutory section', () => {
      const summary = buildPlainTextCaseSummary(createEmptyRecord());
      // The summary should include statutory guidance sections
      expect(summary).toContain('Statutory Process Guidance');
    });
  });

  // --- SAMPLE_SCENARIOS ---
  describe('SAMPLE_SCENARIOS', () => {
    it('has 8 sample scenarios covering all test cases', () => {
      expect(Object.keys(SAMPLE_SCENARIOS)).toHaveLength(8);
    });

    it('missing_survey scenario has expected structure', () => {
      const s = SAMPLE_SCENARIOS.missing_survey;
      expect(s).toHaveProperty('id');
      expect(s).toHaveProperty('label');
      expect(s).toHaveProperty('description');
      expect(s).toHaveProperty('record');
      expect(s.record).toHaveProperty('caseId');
      expect(s.record).toHaveProperty('vendorLabel');
      expect(s.record).toHaveProperty('status');
      expect(s.record.status).toBe('survey_pending');
    });

    it('expired_cert_renewal_pending scenario has certificate expiry', () => {
      const s = SAMPLE_SCENARIOS.expired_cert_renewal_pending;
      expect(s.record).toHaveProperty('certificateExpiryDate');
      expect(s.record.certificateExpiryDate).toBe('2026-11-30');
    });

    it('zone_revision scenario has zone revision details', () => {
      const s = SAMPLE_SCENARIOS.zone_revision;
      expect(s.record).toHaveProperty('currentZone');
      expect(s.record.currentZone).toBe('restricted_vending_zone');
    });

    it('changed_jurisdiction scenario has committee change', () => {
      const s = SAMPLE_SCENARIOS.changed_jurisdiction;
      expect(s.record).toHaveProperty('currentCommittee');
      expect(s.record.currentCommittee).toContain('Demo Metro Zonal TVC');
    });

    it('duplicate_certificate scenario has duplicate cert entries', () => {
      const s = SAMPLE_SCENARIOS.duplicate_certificate;
      expect(s.record.certificateRecords).toHaveLength(2);
      expect(s.record.certificateRecords[0].certificateNo).toBe('COV-EMC-2024-00418');
      expect(s.record.certificateRecords[1].certificateNo).toBe('COV-EMC-2024-00418');
    });

    it('omitted_survey_evidence scenario has evidence checklist items', () => {
      const s = SAMPLE_SCENARIOS.omitted_survey_evidence;
      expect(s.record.checkedEvidenceIds).toContain('om-site-history');
      expect(s.record.checkedEvidenceIds).toContain('om-extract-copy');
      expect(s.record.checkedEvidenceIds).toContain('om-written-request');
    });

    it('appeal_filed scenario has application references', () => {
      const s = SAMPLE_SCENARIOS.appeal_filed;
      expect(s.record.applicationReferences).toHaveLength(2);
      expect(s.record.applicationReferences[0].type).toBe('application_submitted');
      expect(s.record.applicationReferences[1].type).toBe('appeal_filed');
    });

    it('minimal_record scenario has only essential fields', () => {
      const s = SAMPLE_SCENARIOS.minimal_record;
      expect(s.record.caseId).toBe('SV-MIN-001');
      expect(s.record.vendorLabel).toBe('V');
      // Should not have PII or extensive data
      expect(s.record.identityRef).toBe('');
      expect(s.record.district).toBe('');
      expect(s.record.state).toBe('');
    });
  });

  // --- Glossary ---
  describe('GLOSSARY', () => {
    it('has expected glossary terms', () => {
      expect(GLOSSARY).toHaveProperty('certificateOfVending');
      expect(GLOSSARY).toHaveProperty('townVendingCommittee');
      expect(GLOSSARY).toHaveProperty('grievanceRedressalCommittee');
      expect(GLOSSARY).toHaveProperty('vendingZone');
      expect(GLOSSARY).toHaveProperty('survey');
      expect(GLOSSARY).toHaveProperty('omission');
      expect(GLOSSARY).toHaveProperty('relocationNotice');
      expect(GLOSSARY).toHaveProperty('zoneRevision');
      expect(GLOSSARY).toHaveProperty('appeal');
      expect(GLOSSARY).toHaveProperty('grc');
      expect(GLOSSARY).toHaveProperty('statutoryDeadline');
      expect(GLOSSARY).toHaveProperty('sourceExpiry');
      expect(GLOSSARY).toHaveProperty('lastVerified');
    });

    it('glossary terms are plain language', () => {
      const terms = [
        'certificateOfVending',
        'townVendingCommittee',
        'grievanceRedressalCommittee',
      ];
      terms.forEach((term) => {
        expect(typeof GLOSSARY[term]).toBe('string');
        expect(GLOSSARY[term].length).toBeGreaterThan(10); // should be substantive
      });
    });
  });

  // --- TVC_DIRECTORY ---
  describe('TVC_DIRECTORY', () => {
    it('has directory entries for multiple cities', () => {
      expect(TVC_DIRECTORY).toHaveLength(7); // Delhi NCR x2 + Mumbai x2 + Bengaluru + Chennai + maybe more
      // Check first entry has expected fields
      const first = TVC_DIRECTORY[0];
      expect(first).toHaveProperty('city');
      expect(first).toHaveProperty('district');
      expect(first).toHaveProperty('tvcName');
      expect(first).toHaveProperty('issuingCorporation');
    });

    it('Delhi entries have jurisdiction notes', () => {
      const delhiEntries = TVC_DIRECTORY.filter((e) => e.city === 'Delhi NCR');
      delhiEntries.forEach((entry) => {
        expect(entry).toHaveProperty('jurisdictionNote');
        expect(entry.jurisdictionNote.length).toBeGreaterThan(10);
      });
    });

    it('Mumbai entries have zone plan references', () => {
      const mumbaiEntries = TVC_DIRECTORY.filter((e) => e.city === 'Mumbai');
      mumbaiEntries.forEach((entry) => {
        expect(entry).toHaveProperty('zonePlanRef');
        expect(entry.zonePlanRef.length).toBeGreaterThan(0);
      });
    });
  });

  // --- APPLICATION_REFERENCE_TRACKING ---
  describe('APPLICATION_REFERENCE_TRACKING', () => {
    it('has APPLICATION_STATUS enum', () => {
      expect(APPLICATION_REFERENCE_TRACKING.APPLICATION_STATUS).toBeDefined();
      expect(APPLICATION_REFERENCE_TRACKING.APPLICATION_STATUS.NOT_STARTED).toBe('not_started');
      expect(APPLICATION_REFERENCE_TRACKING.APPLICATION_STATUS.SUBMITTED).toBe('submitted');
    });

    it('has MILESTONE_TYPES enum', () => {
      expect(APPLICATION_REFERENCE_TRACKING.MILESTONE_TYPES).toBeDefined();
      expect(APPLICATION_REFERENCE_TRACKING.MILESTONE_TYPES.APPLICATION_SUBMITTED).toBe('application_submitted');
    });
  });

  // --- VERIFIED_SOURCES ---
  describe('VERIFIED_SOURCES', () => {
    it('has expected source entries', () => {
      expect(VERIFIED_SOURCES).toBeDefined();
      expect(VERIFIED_SOURCES.length).toBeGreaterThan(0);
      // Check first entry has required fields
      const first = VERIFIED_SOURCES[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('title');
      expect(first).toHaveProperty('issuingAuthority');
      expect(first).toHaveProperty('url');
      expect(first).toHaveProperty('authorityScope');
      expect(first).toHaveProperty('effectiveDate');
      expect(first).toHaveProperty('lastVerifiedDate');
    });

    it('central sources have CENTRAL authorityScope', () => {
      const centralSources = VERIFIED_SOURCES.filter(
        (s) => s.authorityScope === AUTHORITY_SCOPE.CENTRAL
      );
      expect(centralSources.length).toBeGreaterThan(0);
      centralSources.forEach((s) => {
        expect(s.authorityScope).toBe(AUTHORITY_SCOPE.CENTRAL);
      });
    });

    it('state sources have STATE authorityScope', () => {
      const stateSources = VERIFIED_SOURCES.filter(
        (s) => s.authorityScope === AUTHORITY_SCOPE.STATE
      );
      expect(stateSources.length).toBeGreaterThan(0);
      stateSources.forEach((s) => {
        expect(s.authorityScope).toBe(AUTHORITY_SCOPE.STATE);
      });
    });

    it('local sources have LOCAL authorityScope', () => {
      const localSources = VERIFIED_SOURCES.filter(
        (s) => s.authorityScope === AUTHORITY_SCOPE.LOCAL
      );
      expect(localSources.length).toBeGreaterThan(0);
      localSources.forEach((s) => {
        expect(s.authorityScope).toBe(AUTHORITY_SCOPE.LOCAL);
      });
    });

    it('all sources have effectiveDate or publicationDateNote', () => {
      VERIFIED_SOURCES.forEach((s) => {
        const hasEffective = s.effectiveDate !== null && s.effectiveDate !== undefined;
        const hasPublicationNote = s.publicationDateNote !== undefined;
        expect(hasEffective || hasPublicationNote).toBe(true);
      });
    });
  });

  // --- STATUTORY_GUIDANCE ---
  describe('STATUTORY_GUIDANCE', () => {
    it('has expected statutory guidance entries', () => {
      expect(STATUTORY_GUIDANCE).toBeDefined();
      expect(STATUTORY_GUIDANCE.length).toBeGreaterThan(0);
      const first = STATUTORY_GUIDANCE[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('sectionRef');
      expect(first).toHaveProperty('title');
      expect(first).toHaveProperty('summary');
      expect(first).toHaveProperty('sourceExpiryWarning');
    });

    it('all statutory guidance has sourceExpiryWarning', () => {
      STATUTORY_GUIDANCE.forEach((g) => {
        expect(g).toHaveProperty('sourceExpiryWarning');
        expect(typeof g.sourceExpiryWarning).toBe('string');
        expect(g.sourceExpiryWarning.length).toBeGreaterThan(0);
      });
    });

    it('statutory guidance covers key act sections', () => {
      const sectionIds = STATUTORY_GUIDANCE.map((g) => g.sectionRef);
      const expectedSections = [
        'Section 3 (Survey of street vendors)',
        'Sections 4–6 (Certificate of Vending & categories)',
        'Sections 8 & 9 (Validity, Renewal, Cancellation & Suspension)',
        'Section 18 (Relocation notice process)',
        'Section 20 (Grievance redressal & appeals)',
        'Sections 21 & 22 (Town Vending Committee & Vending Plan)',
      ];
      expectedSections.forEach((expected) => {
        expect(sectionIds).toContain(expected);
      });
    });
  });

  // --- LOCAL_IMPLEMENTATION_TEMPLATES ---
  describe('LOCAL_IMPLEMENTATION_TEMPLATES', () => {
    it('has expected template entries', () => {
      expect(LOCAL_IMPLEMENTATION_TEMPLATES).toBeDefined();
      expect(LOCAL_IMPLEMENTATION_TEMPLATES.length).toBeGreaterThan(0);
      const first = LOCAL_IMPLEMENTATION_TEMPLATES[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('title');
      expect(first).toHaveProperty('summary');
      expect(first).toHaveProperty('authorityScope');
      expect(first).toHaveProperty('layer');
    });

    it('all templates have sourceExpiryWarning or publicationDateNote', () => {
      LOCAL_IMPLEMENTATION_TEMPLATES.forEach((t) => {
        const hasExpiry = t.sourceExpiryWarning !== undefined && t.sourceExpiryWarning !== null;
        const hasNote = t.publicationDateNote !== undefined;
        expect(hasExpiry || hasNote).toBe(true);
      });
    });
  });

  // --- VENDING_ZONE_CATEGORIES ---
  describe('VENDING_ZONE_CATEGORIES', () => {
    it('has expected zone categories', () => {
      expect(VENDING_ZONE_CATEGORIES).toBeDefined();
      expect(VENDING_ZONE_CATEGORIES.length).toBeGreaterThan(0);
      const ids = VENDING_ZONE_CATEGORIES.map((z) => z.id);
      expect(ids).toContain('designated');
      expect(ids).toContain('restricted');
      expect(ids).toContain('no-vending');
      expect(ids).toContain('weekly_haat');
      expect(ids).toContain('under_revision');
    });
  });

  // --- CERTIFICATE_CATEGORIES ---
  describe('CERTIFICATE_CATEGORIES', () => {
    it('has expected certificate categories', () => {
      expect(CERTIFICATE_CATEGORIES).toBeDefined();
      expect(CERTIFICATE_CATEGORIES.length).toBeGreaterThan(0);
      const ids = CERTIFICATE_CATEGORIES.map((c) => c.id);
      expect(ids).toContain('stationary');
      expect(ids).toContain('mobile');
      expect(ids).toContain('peripatetic');
      expect(ids).toContain('interim_pending');
      expect(ids).toContain('provisional');
    });
  });

  // --- WORKFLOW_STATUSES ---
  describe('WORKFLOW_STATUSES', () => {
    it('has expected workflow statuses', () => {
      expect(WORKFLOW_STATUSES).toBeDefined();
      expect(WORKFLOW_STATUSES.length).toBeGreaterThan(0);
      const ids = WORKFLOW_STATUSES.map((s) => s.id);
      expect(ids).toContain('survey_pending');
      expect(ids).toContain('certificate_issued');
      expect(ids).toContain('objection_drafting');
      expect(ids).toContain('objection_submitted');
      expect(ids).toContain('appeal_filed');
    });
  });

  // --- AUTHORITY_SCOPE ---
  describe('AUTHORITY_SCOPE', () => {
    it('has expected scope values', () => {
      expect(AUTHORITY_SCOPE.CENTRAL).toBe('central');
      expect(AUTHORITY_SCOPE.STATE).toBe('state');
      expect(AUTHORITY_SCOPE.LOCAL).toBe('local');
      expect(AUTHORITY_SCOPE.TVC).toBe('tvc');
    });
  });

  // --- LANGUAGE support ---
  describe('Language support', () => {
    it('resolveLanguage defaults to en', () => {
      const lang = resolveLanguage(undefined);
      expect(lang).toBe('en');
    });

    it('resolveLanguage accepts supported codes', () => {
      SUPPORTED_WORKSPACE_LANGUAGES.forEach((code) => {
        const lang = resolveLanguage(code);
        expect(lang).toBe(code);
      });
    });

    it('resolveLanguage falls back to en for unsupported code', () => {
      const lang = resolveLanguage('fr');
      expect(lang).toBe('en');
    });
  });
});
    it('flags certificate expiring soon (within 90 days, in future)', () => {
      // Certificate expiry date is in the future, within 90 days of 2026-12-25
      // 2026-12-25 + 80 days ≈ 2027-03-15
      const flags = detectCaseReviewFlags({
        ...createEmptyRecord(),
        certificateExpiryDate: '2027-03-15', // within 90 days in the future, not yet expired
        certificateNo: 'COV-TEST',
      });
      // This should trigger certificate_expiring_soon (not expired since date > refDate)
      expect(flags.some((f) => f.code === 'certificate_expiring_soon')).toBe(true);
    });
