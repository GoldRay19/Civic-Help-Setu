import { describe, it, expect } from 'vitest';
import { RECORD_TIERS, RECORD_TYPES, INSPECTION_STATUSES } from './catalog.js';
import {
  createNewRecord,
  transitionStatus,
  addCommunityObservation,
  moderateCommunityObservations,
  supersedeRecord,
  detectConflicts,
  ingestInspectionBatch,
  filterRecords,
  aggregateRecords,
  getFilterSummary,
  getJurisdictionDistribution,
  canPerformRoleAction,
  validateEvidenceUpload,
} from './model.js';

describe('School Meal Inspection Register - Model & Fixtures', () => {
  it('creates validated records with initial audit history and detects missing fields', () => {
    const record = createNewRecord({
      title: 'Test Inspection',
      jurisdiction: 'IN',
      authority: 'IN_FSSAI',
      sourceUrl: 'https://fssai.gov.in/',
      publicationDate: '2024-03-15',
    });
    expect(record.stableId).toBe('school-meal-in-infssa-2024-001');
    expect(record.changeHistory).toHaveLength(1);
    expect(record.missingFields).toContain('locality');
    expect(record.missingFields).toContain('observations');
  });

  it('transitions statuses and flags stale records cleanly', () => {
    const record = createNewRecord({
      title: 'Stale Transition Test',
      jurisdiction: 'IN',
      authority: 'IN_FSSAI',
      sourceUrl: 'https://fssai.gov.in/',
      publicationDate: '2024-03-15',
      lastVerified: '2024-03-15',
      status: 'draft',
    });
    const result = transitionStatus(record, 'submitted', 'Moving to submitted', '2026-12-28T00:00:00.000Z');
    expect(result.staleFlagged).toBe(true);
    expect(result.record.status).toBe(INSPECTION_STATUSES.STALE);
    expect(result.statusChange.eventType).toBe('status_changed');
    expect(result.record.changeHistory.length).toBeGreaterThanOrEqual(3);
  });

  it('keeps parent/community observations distinct from official records and blocks child PII', () => {
    const official = createNewRecord({
      title: 'Official Summary',
      jurisdiction: 'IN',
      authority: 'IN_FSSAI',
      sourceUrl: 'https://fssai.gov.in/',
      publicationDate: '2026-11-01',
      recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
    });
    expect(() => addCommunityObservation(official, 'Menu changed')).toThrow(/distinct/);

    const community = createNewRecord({
      title: 'Parent Meal Note',
      jurisdiction: 'UP',
      authority: 'UP_BASIC_EDU',
      sourceUrl: 'https://basiceducation.up.gov.in/',
      publicationDate: '2026-12-01',
      status: INSPECTION_STATUSES.COMMUNITY_FLAGGED,
      recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    });
    expect(() => addCommunityObservation(community, 'Rohan Class 5 received cold meal')).toThrow(
      /Personal or child identity/
    );

    const withObs = addCommunityObservation(community, 'Handwashing soap dispenser empty near kitchen');
    expect(withObs.parentObservations).toHaveLength(1);
    expect(withObs.parentObservations[0].verified).toBe(false);

    const moderated = moderateCommunityObservations(withObs, [
      { id: withObs.parentObservations[0].id, moderationStatus: 'corroborated_note', reason: 'Confirmed by SMC note' },
    ]);
    // Must stay in community tier without falsely claiming official authority findings
    expect(moderated.recordTier).toBe(RECORD_TIERS.COMMUNITY_OBSERVATION);
    expect(moderated.parentObservations[0].verified).toBe(false);
    expect(moderated.parentObservations[0].moderationStatus).toBe('corroborated_note');
  });

  it('supersedes older records while preserving previous versions and audit history', () => {
    const oldRecord = createNewRecord({
      title: 'Q1 Kitchen Notice',
      jurisdiction: 'TN',
      authority: 'TN_FSDA',
      sourceUrl: 'https://foodsafety.tn.gov.in/',
      publicationDate: '2026-03-01',
      lastVerified: '2026-03-10',
      stableId: 'school-meal-tn-tnfsda-2026-001',
    });
    const { supersededOldRecord, newRecord } = supersedeRecord(
      oldRecord,
      {
        title: 'Q4 Kitchen Follow-up',
        jurisdiction: 'TN',
        authority: 'TN_FSDA',
        sourceUrl: 'https://foodsafety.tn.gov.in/',
        publicationDate: '2026-12-01',
        lastVerified: '2026-12-15',
        stableId: 'school-meal-tn-tnfsda-2026-002',
      },
      '2026-12-20T00:00:00.000Z'
    );
    expect(supersededOldRecord.status).toBe(INSPECTION_STATUSES.ARCHIVED);
    expect(supersededOldRecord.supersedingRecordId).toBe('school-meal-tn-tnfsda-2026-002');
    expect(newRecord.supersedesRecordId).toBe('school-meal-tn-tnfsda-2026-001');
    expect(newRecord.version).toBe(2);
    expect(newRecord.previousVersions).toHaveLength(1);
    expect(newRecord.changeHistory.some((h) => h.eventType === 'superseded')).toBe(true);
  });

  describe('Edge-case fixtures: conflicts, duplicates, missing fields, cross-jurisdiction', () => {
    it('detects status vs overdue action conflicts and handles identical vs conflicting duplicates', () => {
      const conflictingFixture = createNewRecord({
        title: 'Conflicting Resolved Inspection',
        jurisdiction: 'UP',
        authority: 'UP_FOOD_SAFETY',
        sourceUrl: 'https://basiceducation.up.gov.in/',
        publicationDate: '2026-01-10',
        lastVerified: '2026-12-20',
        status: INSPECTION_STATUSES.RESOLVED,
        correctiveActions: [{ id: 'ca-1', owner: 'BEO', dueDate: '2026-06-01', description: 'Fix roof', status: 'pending' }],
      });
      const conflicts = detectConflicts(conflictingFixture, new Date('2026-12-28T00:00:00Z'));
      expect(conflicts.some((c) => c.id === 'auto-conflict-overdue-resolved')).toBe(true);

      const batch = ingestInspectionBatch(
        [
          conflictingFixture, // identical duplicate
          { ...conflictingFixture, title: 'Mutated Conflicting Duplicate' }, // conflicting duplicate
          { stableId: 'bad-jur', title: 'Mismatch', jurisdiction: 'TN', authority: 'UP_FOOD_SAFETY', sourceUrl: 'https://foodsafety.tn.gov.in/', publicationDate: '2026-10-01', recordTier: RECORD_TIERS.OFFICIAL_PUBLIC },
        ],
        [conflictingFixture]
      );
      expect(batch.skippedDuplicates).toContain(conflictingFixture.stableId);
      expect(batch.rejected).toHaveLength(2);
    });
  });

  describe('Search, filtering, deterministic sorting, and explainability', () => {
    it('filters by jurisdiction, locality, authority, type, date range, staleOnly, and synonym search', () => {
      const refDate = new Date('2026-12-28T00:00:00.000Z');
      const staleRec = createNewRecord({
        title: 'Stale Grain Storage Check',
        jurisdiction: 'UP',
        locality: 'Lucknow Rural Block',
        authority: 'UP_FOOD_SAFETY',
        sourceUrl: 'https://basiceducation.up.gov.in/',
        publicationDate: '2026-02-01',
        lastVerified: '2026-03-01',
        recordType: RECORD_TYPES.FOOD_SAFETY_OBSERVATION,
        observations: [{ id: 'o1', text: 'PM POSHAN kitchen storage check' }],
      });
      const freshRec = createNewRecord({
        title: 'Delhi Kitchen Verification',
        jurisdiction: 'DL',
        locality: 'East Delhi Ward 12',
        authority: 'DL_DFS',
        sourceUrl: 'https://foodsafety.delhi.gov.in/',
        publicationDate: '2026-12-15',
        lastVerified: '2026-12-20',
        recordType: RECORD_TYPES.INSPECTION_SUMMARY,
        observations: [{ id: 'o2', text: 'Clean utensils verified' }],
      });

      const bySyn = filterRecords([staleRec, freshRec], { searchTerm: 'midday meal' }, refDate);
      expect(bySyn).toHaveLength(1);
      expect(bySyn[0].stableId).toBe(staleRec.stableId);
      expect(bySyn[0].whyMatched.length).toBeGreaterThan(0);

      const byLoc = filterRecords([staleRec, freshRec], { locality: 'east delhi', recordType: RECORD_TYPES.INSPECTION_SUMMARY }, refDate);
      expect(byLoc).toHaveLength(1);
      expect(byLoc[0].jurisdiction).toBe('DL');

      const sorted = filterRecords([freshRec, staleRec], {}, refDate);
      expect(sorted[0].stableId).toBe(staleRec.stableId); // stale first

      const summary = getFilterSummary(byLoc, { jurisdiction: 'DL', locality: 'east delhi' });
      expect(summary.explain()).toContain('Showing 1 record(s)');
    });
  });

  describe('Aggregation & Role Permissions', () => {
    it('aggregates counts, overdue actions, distribution, and role permissions', () => {
      const refDate = new Date('2026-12-28T00:00:00.000Z');
      const r1 = createNewRecord({
        title: 'TN 1',
        jurisdiction: 'TN',
        authority: 'TN_FSDA',
        sourceUrl: 'https://foodsafety.tn.gov.in/',
        publicationDate: '2026-06-01',
        lastVerified: '2026-07-01',
        correctiveActions: [{ id: 'c1', owner: 'DEO', dueDate: '2026-09-01', description: 'Fix fan', status: 'pending' }],
      });
      const r2 = createNewRecord({
        title: 'IN 1',
        jurisdiction: 'IN',
        authority: 'IN_FSSAI',
        sourceUrl: 'https://fssai.gov.in/',
        publicationDate: '2026-12-01',
        lastVerified: '2026-12-20',
        correctiveActions: [{ id: 'c2', owner: 'SMC', dueDate: '2027-01-10', description: 'Update board', status: 'completed' }],
        followUpVisits: [{ id: 'f1', date: '2026-12-18', status: 'completed' }],
      });
      const r3 = createNewRecord({
        title: 'TN 2',
        jurisdiction: 'TN',
        authority: 'TN_FSDA',
        sourceUrl: 'https://foodsafety.tn.gov.in/',
        publicationDate: '2026-12-10',
        lastVerified: '2026-12-20',
      });

      const stats = aggregateRecords([r1, r2, r3], refDate);
      expect(stats.totalRecords).toBe(3);
      expect(stats.staleCount).toBe(1);
      expect(stats.overdueCorrectiveActions).toBe(1);
      expect(stats.completedCorrectiveActions).toBe(1);
      expect(stats.totalFollowUpVisits).toBe(1);

      const dist = getJurisdictionDistribution([r1, r2, r3]);
      expect(dist.TN).toBe(67);
      expect(dist.IN).toBe(33);

      expect(canPerformRoleAction('citizen', 'canSubmitCommunityObservation')).toBe(true);
      expect(canPerformRoleAction('citizen', 'canCreateOfficialRecord')).toBe(false);
      expect(canPerformRoleAction('inspector', 'canModerateObservations')).toBe(true);
      expect(canPerformRoleAction('admin', 'canViewAuditLog')).toBe(true);
    });
  });

  describe('Evidence Upload Validation (Private by default)', () => {
    it('accepts valid images/PDFs and rejects SVG, executables, oversized, empty, and PII filenames', () => {
      const validJpg = new File(['abc'], 'kitchen-check.jpg', { type: 'image/jpeg' });
      const ok = validateEvidenceUpload(validJpg, 'photo_evidence');
      expect(ok.isValid).toBe(true);
      expect(ok.privateByDefault).toBe(true);

      const svgFile = new File(['<svg></svg>'], 'xss.svg', { type: 'image/svg+xml' });
      expect(validateEvidenceUpload(svgFile).isValid).toBe(false);

      const exeFile = new File(['mz'], 'tool.exe', { type: 'application/x-msdownload' });
      expect(validateEvidenceUpload(exeFile).isValid).toBe(false);

      const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' });
      expect(validateEvidenceUpload(emptyFile).isValid).toBe(false);

      const oversized = { name: 'huge.pdf', type: 'application/pdf', size: 6 * 1024 * 1024 };
      const bigRes = validateEvidenceUpload(oversized, 'document');
      expect(bigRes.isValid).toBe(false);
      expect(bigRes.errors.some((e) => e.includes('File too large'))).toBe(true);

      const piiName = new File(['abc'], 'Rohan Class 5 photo.jpg', { type: 'image/jpeg' });
      expect(validateEvidenceUpload(piiName).isValid).toBe(false);
    });
  });
});
