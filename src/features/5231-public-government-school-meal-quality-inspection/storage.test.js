import { describe, it, expect, beforeEach } from 'vitest';
import { STORAGE_INVENTORY_ALLOWLIST } from '../../services/sensitiveStorageGuardService.js';
import { RECORD_TIERS, INSPECTION_STATUSES } from './catalog.js';
import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createEmptyRecord,
  validateRecord,
  addStatusHistoryEntry,
  addCorrectiveAction,
  updateCorrectiveAction,
  deleteCorrectiveAction,
  addFollowUpVisit,
  updateFollowUpVisit,
  addAmendment,
  addReferral,
  markStale,
  isStale,
  getStaleThresholdMessage,
  todayUtc,
  loadLocalRegisterWorkspace,
  saveLocalRegisterWorkspace,
  clearLocalRegisterWorkspace,
} from './storage.js';

describe('School Meal Inspection Register - Storage & Validation', () => {
  beforeEach(() => {
    clearLocalRegisterWorkspace('user-a');
    clearLocalRegisterWorkspace('user-b');
  });

  it('registers STORAGE_KEY in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    expect(STORAGE_KEY).toBe('chs_school_meal_inspection_register_v1');
    expect(SCHEMA_VERSION).toBe(1);
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY]).toMatchObject({
      storageType: 'localStorage',
      consentRequired: true,
    });
  });

  it('isolates per-user local storage scopes and strips raw evidence preview bytes', () => {
    const saveRes = saveLocalRegisterWorkspace('user-a', {
      customRecords: [{ stableId: 'rec-a', title: 'Draft A' }],
      userReminders: [{ id: 'r1', reminderDate: '2027-01-10', note: 'Check portal' }],
      privateEvidence: [
        { id: 'ev1', name: 'kitchen.jpg', previewUrl: 'blob:unsafe', dataUrl: 'data:image/png;base64,abc' },
      ],
    });
    expect(saveRes.ok).toBe(true);
    const loadedA = loadLocalRegisterWorkspace('user-a');
    const loadedB = loadLocalRegisterWorkspace('user-b');
    expect(loadedA.data.customRecords).toHaveLength(1);
    expect(loadedA.data.privateEvidence[0].previewUrl).toBeUndefined();
    expect(loadedA.data.privateEvidence[0].dataUrl).toBeUndefined();
    expect(loadedB.data).toBeNull();
  });

  describe('validateRecord', () => {
    it('validates complete record including corrective actions and follow-up visits', () => {
      const record = createEmptyRecord({
        title: 'Block Kitchen Hygiene Inspection',
        jurisdiction: 'IN',
        authority: 'IN_FSSAI',
        sourceUrl: 'https://fssai.gov.in/',
        publicationDate: '2024-03-15',
        lastVerified: '2024-04-01',
        correctiveActions: [
          { owner: 'Block Education Officer', dueDate: '2024-06-01', description: 'Fix fly-mesh' },
        ],
        followUpVisits: [{ date: '2024-05-01', status: 'pending', notes: 'Scheduled check' }],
      });
      const validation = validateRecord(record);
      expect(validation.isValid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('rejects missing required fields, cross-jurisdiction authorities, unsafe URLs, and invalid dates', () => {
      const emptyTitle = createEmptyRecord({ title: '' });
      expect(validateRecord(emptyTitle).isValid).toBe(false);

      const crossJur = createEmptyRecord({
        title: 'Cross Jurisdiction Test',
        jurisdiction: 'TN',
        authority: 'UP_FOOD_SAFETY',
        publicationDate: '2024-03-15',
      });
      expect(validateRecord(crossJur).errors.some((e) => e.includes('Cross-jurisdiction'))).toBe(true);

      const unsafeUrl = createEmptyRecord({
        title: 'Unsafe URL Test',
        sourceUrl: 'http://insecure.example.com',
        publicationDate: '2024-03-15',
      });
      expect(validateRecord(unsafeUrl).isValid).toBe(false);

      const sameYearEarlier = createEmptyRecord({
        title: 'Earlier Verified Same Year',
        publicationDate: '2024-06-15',
        lastVerified: '2024-02-01',
      });
      expect(validateRecord(sameYearEarlier).errors).toContain(
        'last-verified date cannot be before publication date'
      );
    });

    it('rejects child identity PII in observations and missing corrective-action owners/dates', () => {
      const piiObs = createEmptyRecord({
        title: 'Valid Title',
        publicationDate: '2024-03-15',
        observations: [{ id: '1', text: 'Meera Class 4 served cold dal' }],
      });
      expect(validateRecord(piiObs).isValid).toBe(false);

      const missingOwner = createEmptyRecord({
        title: 'Valid Title',
        publicationDate: '2024-03-15',
        correctiveActions: [{ dueDate: '2024-06-01', description: 'Action' }],
      });
      expect(validateRecord(missingOwner).errors).toContain('Corrective action 1 missing owner');

      const missingDue = createEmptyRecord({
        title: 'Valid Title',
        publicationDate: '2024-03-15',
        correctiveActions: [{ owner: 'Officer', description: 'Action' }],
      });
      expect(validateRecord(missingDue).errors).toContain('Corrective action 1 missing due date');

      const mixedTier = createEmptyRecord({
        title: 'Valid Title',
        publicationDate: '2024-03-15',
        recordTier: RECORD_TIERS.OFFICIAL_PUBLIC,
        status: INSPECTION_STATUSES.OFFICIAL_PUBLISHED,
        parentObservations: [{ id: 'p1', text: 'Unverified note' }],
      });
      expect(validateRecord(mixedTier).isValid).toBe(false);
    });
  });

  describe('Status transitions, corrective actions, follow-up visits & links', () => {
    it('adds status history entry and rejects invalid status or transition', () => {
      const record = createEmptyRecord({
        title: 'Test',
        publicationDate: '2024-03-15',
        status: 'draft',
      });
      const result = addStatusHistoryEntry(record, 'submitted', 'Moving to submitted status');
      expect(result.updatedRecord.status).toBe('submitted');
      expect(result.updatedRecord.changeHistory).toHaveLength(1);
      expect(result.entry.eventType).toBe('status_changed');
      expect(result.entry.fromStatus).toBe('draft');
      expect(result.entry.toStatus).toBe('submitted');

      expect(() => addStatusHistoryEntry(record, 'invalid_status')).toThrow(/Invalid status/);
      const archived = { ...record, status: INSPECTION_STATUSES.ARCHIVED };
      expect(() => addStatusHistoryEntry(archived, INSPECTION_STATUSES.OFFICIAL_PUBLISHED)).toThrow(
        /Invalid status transition/
      );
    });

    it('adds, updates, and deletes corrective actions with audit trail', () => {
      const record = createEmptyRecord({ title: 'Test', publicationDate: '2024-03-15' });
      const added = addCorrectiveAction(record, 'Food Safety Officer', '2024-06-01', 'Improve hygiene');
      expect(added.correctiveActions).toHaveLength(1);
      const id = added.correctiveActions[0].id;

      const updated = updateCorrectiveAction(added, id, { status: 'completed', owner: 'DEO' });
      expect(updated.correctiveActions[0].status).toBe('completed');
      expect(updated.correctiveActions[0].owner).toBe('DEO');

      const deleted = deleteCorrectiveAction(updated, id);
      expect(deleted.correctiveActions).toHaveLength(0);
      expect(deleted.changeHistory).toHaveLength(3);
      expect(() => addCorrectiveAction(record, '', '2024-06-01', 'Missing owner')).toThrow(/owner/);
      expect(() => addCorrectiveAction(record, 'Owner', '2024-02-30', 'Bad date')).toThrow(/Invalid due date/);
    });

    it('adds and updates follow-up visits, amendments, and referrals', () => {
      const record = createEmptyRecord({ title: 'Test', publicationDate: '2024-03-15' });
      const withVisit = addFollowUpVisit(record, '2024-05-01', 'pending', 'Initial check');
      const visitId = withVisit.followUpVisits[0].id;
      const doneVisit = updateFollowUpVisit(withVisit, visitId, { status: 'completed' });
      expect(doneVisit.followUpVisits[0].status).toBe('completed');

      const amended = addAmendment(doneVisit, 'school-meal-in-old-001', 'Updated source');
      const referred = addReferral(amended, 'school-meal-dl-dldfs-2026-002', 'Related notice');
      expect(referred.amendments).toHaveLength(1);
      expect(referred.referredRecords).toContain('school-meal-dl-dldfs-2026-002');
    });
  });

  describe('Source Freshness & Stale Detection', () => {
    it('flags missing, future, or >90-day last-verified dates and marks stale consistently', () => {
      const refDate = new Date('2026-12-28T00:00:00.000Z');
      const fresh = createEmptyRecord({ title: 'Fresh', publicationDate: '2026-12-01', lastVerified: '2026-12-10', status: 'official_published' });
      const old = createEmptyRecord({ title: 'Old', publicationDate: '2026-01-01', lastVerified: '2026-06-01', status: 'official_published' });
      const missingVer = createEmptyRecord({ title: 'No Date', publicationDate: '2026-12-01', lastVerified: '' });
      const futureVer = createEmptyRecord({ title: 'Future Date', publicationDate: '2026-12-01', lastVerified: '2027-02-01' });
      const resolvedOld = createEmptyRecord({ title: 'Resolved', publicationDate: '2026-01-01', lastVerified: '2026-01-01', status: 'resolved' });

      expect(isStale(fresh, refDate)).toBe(false);
      expect(isStale(old, refDate)).toBe(true);
      expect(isStale(missingVer, refDate)).toBe(true);
      expect(isStale(futureVer, refDate)).toBe(true);
      expect(isStale(resolvedOld, refDate)).toBe(false);

      const marked = markStale(old, '2026-12-28T00:00:00.000Z');
      expect(marked.status).toBe(INSPECTION_STATUSES.STALE);
      expect(isStale(marked, refDate)).toBe(true);
      expect(getStaleThresholdMessage(old, refDate)).toContain('STALE');
      expect(getStaleThresholdMessage(fresh, refDate)).toContain('within');
      expect(todayUtc(refDate)).toBe('2026-12-28');
    });
  });
});
