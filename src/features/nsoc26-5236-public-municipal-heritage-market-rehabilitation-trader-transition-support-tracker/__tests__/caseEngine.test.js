// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  resolveLanguage,
  getUiCopy,
  createEmptyRecord,
  normalizeRecord,
  detectCaseReviewFlags,
  buildCaseAssessment,
  buildMaskedExportPayload,
  buildPlainTextCaseSummary,
  parseDateMs,
  maskRecordForExport,
} from '../caseEngine.js';
import {
  MARKET_RECORD_TYPES,
  WORKFLOW_STATUSES,
  TIMELINE_EVENT_TYPES,
  AUTHORITY_SCOPE,
  VERIFIED_SOURCES,
  STATUTORY_GUIDANCE,
  LOCAL_IMPLEMENTATION_TEMPLATES,
  MARKET_REHAB_RECORD_REQUEST_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY,
  MRC_DIRECTORY,
  APPLICATION_REFERENCE_TRACKING,
  WORKSPACE_SCHEMA_VERSION,
  WORKSPACE_CATALOG_VERSION,
  LAST_VERIFIED_DATE,
  SUPPORTED_WORKSPACE_LANGUAGES,
  LANGUAGE_LABELS,
  UI_COPY,
} from '../catalog.js';

describe('NSOC26 Issue #5236 — Heritage Market Rehabilitation & Trader Transition Support: Case Engine', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createEmptyRecord', () => {
    it('creates a record with all fields initialized to defaults', () => {
      const rec = createEmptyRecord();
      expect(rec.recordId).toBe('');
      expect(rec.caseId).toBe('');
      expect(rec.traderLabel).toBe('');
      expect(rec.identityRef).toBe('');
      expect(rec.phoneRef).toBe('');
      expect(rec.emailRef).toBe('');
      expect(rec.municipality).toBe('');
      expect(rec.district).toBe('');
      expect(rec.state).toBe('');
      expect(rec.currentZone).toBe('');
      expect(rec.surveyZone).toBe('');
      expect(rec.recordType).toBe(MARKET_RECORD_TYPES.redevelopmentNotice);
      expect(rec.status).toBe('notice_pending');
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
      expect(rec.version).toBe(1);
      expect(rec.parentRecordId).toBe('');
      expect(Array.isArray(rec.supersededBy)).toBe(true);
      expect(rec.supersededBy.length).toBe(0);
      expect(Array.isArray(rec.amendmentOf)).toBe(true);
      expect(rec.amendmentOf.length).toBe(0);
      expect(Array.isArray(rec.changeHistory)).toBe(true);
      expect(rec.changeHistory.length).toBe(0);
    });
  });

  describe('normalizeRecord', () => {
    it('normalizes a raw record into consistent shape', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        surveyZone: 'survey zone',
        recordType: MARKET_RECORD_TYPES.redevelopmentNotice,
        status: 'notice_pending',
        version: 3,
        parentRecordId: 'HRM-001-v1',
        supersededBy: ['HRM-001-v2'],
        amendmentOf: ['HRM-001-orig'],
        changeHistory: ['Initial record created', 'Zone updated'],
        lastSourceVerification: '2026-12-28',
        humanReviewFlag: true,
        humanReviewNote: 'Requires legal review',
        timelineEvents: [],
        applicationReferences: [],
        localNotices: [],
        checkedEvidenceIds: [],
      };

      const normalized = normalizeRecord(raw);
      expect(normalized.recordId).toBe('HRM-001');
      expect(normalized.caseId).toBe('HRM-CS-001');
      expect(normalized.traderLabel).toBe('Test Trader');
      expect(normalized.municipality).toBe('Test City');
      expect(normalized.district).toBe('Test District');
      expect(normalized.state).toBe('Test State');
      expect(normalized.currentZone).toBe('designated zone');
      expect(normalized.surveyZone).toBe('survey zone');
      expect(normalized.recordType).toBe(MARKET_RECORD_TYPES.redevelopmentNotice);
      expect(normalized.status).toBe('notice_pending');
      expect(normalized.version).toBe(3);
      expect(normalized.parentRecordId).toBe('HRM-001-v1');
      expect(Array.isArray(normalized.supersededBy)).toBe(true);
      expect(normalized.supersededBy).toContain('HRM-001-v2');
      expect(Array.isArray(normalized.amendmentOf)).toBe(true);
      expect(normalized.amendmentOf).toContain('HRM-001-orig');
      expect(Array.isArray(normalized.changeHistory)).toBe(true);
      expect(normalized.changeHistory).toContain('Initial record created');
      expect(normalized.lastSourceVerification).toBe('2026-12-28');
      expect(normalized.humanReviewFlag).toBe(true);
      expect(normalized.humanReviewNote).toBe('Requires legal review');
    });
  });

  describe('detectCaseReviewFlags', () => {
    it('flags missing required fields', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        // Missing: municipality, district, state
        currentZone: 'designated zone',
        status: 'notice_pending',
      };

      const flags = detectCaseReviewFlags(raw);
      const codes = flags.map((f) => f.code);
      expect(codes).toContain('missing_municipality');
      expect(codes).toContain('missing_district');
      expect(codes).toContain('missing_state');
    });

    it('flags stale source verification', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        lastSourceVerification: '2025-12-28', // over 365 days old
      };

      const flags = detectCaseReviewFlags(raw);
      const codes = flags.map((f) => f.code);
      expect(codes).toContain('source_verification_stale');
    });

    it('flags zone conflict with multiple zone labels', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'zone A',
        surveyZone: 'zone B',
        status: 'notice_pending',
      };

      const flags = detectCaseReviewFlags(raw);
      const codes = flags.map((f) => f.code);
      expect(codes).toContain('zone_conflict');
    });

    it('flags version without parent when version > 1', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        version: 2, // no parentRecordId
      };

      const flags = detectCaseReviewFlags(raw);
      const codes = flags.map((f) => f.code);
      expect(codes).toContain('version_without_parent');
    });

    it('flags superseded without amendment link', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        supersededBy: ['HRM-001-v2'],
        // no amendmentOf
      };

      const flags = detectCaseReviewFlags(raw);
      const codes = flags.map((f) => f.code);
      expect(codes).toContain('superseded_without_amendment_link');
    });

    it('does not flag valid complete record', () => {
      const raw = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        lastSourceVerification: '2026-12-28',
      };

      const flags = detectCaseReviewFlags(raw);
      expect(flags.length).toBe(0);
    });
  });

  describe('buildCaseAssessment', () => {
    it('determines review status based on flags and state', () => {
      const assessment = buildCaseAssessment({
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        lastSourceVerification: '2026-12-28',
      });

      expect(assessment.reviewStatus).toBe('follow_up_tracking');
      expect(assessment.nonDeterminationNotice).toContain('does NOT determine trader entitlement');
    });

    it('returns needs_records status when critical fields missing', () => {
      const assessment = buildCaseAssessment({
        recordId: 'HRM-001',
        // Missing critical fields
        status: 'notice_pending',
      });

      expect(assessment.reviewStatus).toBe('needs_records');
    });

    it('returns pending_committee_review when flags present', () => {
      const assessment = buildCaseAssessment({
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'representation_filed',
        lastSourceVerification: '2026-12-28',
      });

      expect(assessment.reviewStatus).toBe('pending_committee_review');
    });

    it('returns complete status when transition_complete', () => {
      const assessment = buildCaseAssessment({
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'transition_complete',
        lastSourceVerification: '2026-12-28',
      });

      expect(assessment.reviewStatus).toBe('complete');
    });
  });

  describe('maskRecordForExport', () => {
    it('masks sensitive identity and contact fields', () => {
      const record = {
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        identityRef: 'A123456789012',
        phoneRef: '9876543210',
        emailRef: 'test@example.com',
        bankAccountRef: '1234567890',
        ifscRef: 'SBIN0001234',
        upiRef: 'test@upi',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        surveyZone: 'survey zone',
        recordType: MARKET_RECORD_TYPES.redevelopmentNotice,
        status: 'notice_pending',
        timelineEvents: [],
        applicationReferences: [],
        localNotices: [],
        checkedEvidenceIds: [],
        version: 1,
        parentRecordId: '',
        supersededBy: [],
        amendmentOf: [],
        changeHistory: [],
        lastSourceVerification: '2026-12-28',
        humanReviewFlag: false,
        humanReviewNote: '',
      };

      const { sanitizedRecord, maskedFields } = maskRecordForExport(record);

      // Sensitive fields should be masked
      expect(maskedFields).toContain('identityRef');
      expect(maskedFields).toContain('phoneRef');
      expect(maskedFields).toContain('emailRef');
      expect(maskedFields).toContain('bankAccountRef');
      expect(maskedFields).toContain('ifscRef');
      expect(maskedFields).toContain('upiRef');

      // Masked values should be different from original
      expect(sanitizedRecord.identityRef).not.toBe('A123456789012');
      expect(sanitizedRecord.phoneRef).not.toBe('9876543210');
      expect(sanitizedRecord.emailRef).not.toBe('test@example.com');
      expect(sanitizedRecord.bankAccountRef).not.toBe('1234567890');
      expect(sanitizedRecord.ifscRef).not.toBe('SBIN0001234');
      expect(sanitizedRecord.upiRef).not.toBe('test@upi');

      // Non-sensitive fields should remain
      expect(sanitizedRecord.traderLabel).toBe('Test Trader');
      expect(sanitizedRecord.municipality).toBe('Test City');
    });
  });

  describe('buildMaskedExportPayload', () => {
    it('builds a complete export payload', () => {
      const payload = buildMaskedExportPayload({
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        lastSourceVerification: '2026-12-28',
      });

      expect(payload.schemaVersion).toBe('1.0.0');
      expect(payload.catalogVersion).toBe('2026.12.28-1');
      expect(payload.lastVerifiedDate).toBe('2026-12-28');
      expect(payload.language).toBe('en');
      expect(payload.reviewStatus).toBeDefined();
      expect(payload.reviewStatusLabel).toBeDefined();
      expect(payload.maskedFields).toBeInstanceOf(Set);
      expect(payload.caseRecord).toBeDefined();
      expect(payload.reviewFlags).toBeInstanceOf(Array);
      expect(payload.timelineSummary).toBeDefined();
      expect(payload.workflowStatus).toBe('notice_pending');
    });
  });

  describe('buildPlainTextCaseSummary', () => {
    it('builds a plain text summary with all sections', () => {
      const summary = buildPlainTextCaseSummary({
        recordId: 'HRM-001',
        caseId: 'HRM-CS-001',
        traderLabel: 'Test Trader',
        municipality: 'Test City',
        district: 'Test District',
        state: 'Test State',
        currentZone: 'designated zone',
        status: 'notice_pending',
        lastSourceVerification: '2026-12-28',
      });

      const lines = summary.split('\n');
      expect(lines).toContain('NOTICE: This workspace does NOT determine trader entitlement');
      expect(lines).toContain('Case reference ID: HRM-CS-001');
      expect(lines).toContain('Trader / market display label: Test Trader');
      expect(lines).toContain('Local authority / ULB: Test City');
      expect(lines).toContain('District / Ward: Test District');
      expect(lines).toContain('State / Union Territory: Test State');
      expect(lines).toContain('Current market zone: designated zone');
      expect(lines).toContain('Record type: redevelopment_notice');
      expect(lines).toContain('Workflow status: notice_pending');
      expect(lines).toContain('Masked fields: none');
      expect(lines).toContain('Current version: 1');
      expect(lines).toContain('Neutral Review Flags for Committee Check');
    });
  });
});