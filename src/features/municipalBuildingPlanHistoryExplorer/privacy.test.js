import { describe, expect, it } from 'vitest';
import { createInitialBuildingPlanDataset } from './dataset.js';
import {
  PERMISSIONS,
  ROLES,
  WORKFLOW_POLICIES,
  buildSafeExportBundle,
  canTransitionReview,
  csvSafeCell,
  findForbiddenSensitiveKeys,
  hasPermission,
  isOfficialGovernmentUrl,
  normalizeRole,
  redactSensitiveText,
  scanObjectForPiiText,
} from './privacy.js';

describe('privacy: RBAC boundaries, PII protection & export safety (#5611)', () => {
  it('contains zero owner, applicant, or resident PII keys or patterns in the initial dataset', () => {
    const dataset = createInitialBuildingPlanDataset();
    expect(findForbiddenSensitiveKeys(dataset)).toEqual([]);
    expect(scanObjectForPiiText(dataset)).toEqual([]);
  });

  it('blocks personal keys recursively and masks PII & HTML injection in text', () => {
    const hits = findForbiddenSensitiveKeys({
      nested: {
        ownerName: 'Private Owner',
        contact: { aadhaar: '1234', ownerPhone: '9876543210', upiId: 'abc@upi' },
      },
    });
    expect(hits).toContain('nested.ownerName');
    expect(hits).toContain('nested.contact.aadhaar');
    expect(hits).toContain('nested.contact.ownerPhone');
    expect(hits).toContain('nested.contact.upiId');

    const redacted = redactSensitiveText(
      '<script>alert(1)</script>Owner: Shri Rajesh Kumar, mobile +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, email owner@example.org',
    );
    expect(redacted.hadSensitiveContent).toBe(true);
    expect(redacted.sanitizedText).not.toContain('<script>');
    expect(redacted.sanitizedText).not.toContain('Rajesh Kumar');
    expect(redacted.sanitizedText).not.toContain('9876543210');
    expect(redacted.sanitizedText).not.toContain('1234 5678 9012');
    expect(redacted.sanitizedText).not.toContain('ABCDE1234F');
    expect(redacted.sanitizedText).not.toContain('owner@example.org');
  });

  it('fails closed on unknown roles and enforces permission boundaries across ingestion, moderation & export', () => {
    expect(normalizeRole('root_admin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(normalizeRole(null)).toBe(ROLES.PUBLIC_VIEWER);

    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.VIEW_REVIEW_QUEUE)).toBe(false);
    expect(hasPermission(ROLES.PUBLIC_VIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.TRIAGE_REVIEW_ITEM)).toBe(true);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(false);
    expect(hasPermission(ROLES.EDITOR, PERMISSIONS.RUN_INGESTION_BATCH)).toBe(true);

    expect(canTransitionReview(ROLES.PUBLIC_VIEWER, 'queued', 'under_review')).toBe(false);
    expect(canTransitionReview(ROLES.REVIEWER, 'queued', 'under_review')).toBe(true);
    expect(canTransitionReview(ROLES.REVIEWER, 'verified_for_update', 'resolved_applied')).toBe(false);
    expect(canTransitionReview(ROLES.EDITOR, 'verified_for_update', 'resolved_applied')).toBe(true);
  });

  it('enforces official HTTPS government domains, formula-safe CSV, safe export bundles & workflow docs', () => {
    expect(isOfficialGovernmentUrl('https://pmc.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://pune.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://pmc.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://unofficial-mirror.example.com/')).toBe(false);
    expect(isOfficialGovernmentUrl('javascript:alert(1)')).toBe(false);

    expect(csvSafeCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(csvSafeCell('+12')).toBe('"\'+12"');
    expect(csvSafeCell('PMC/2024')).toBe('PMC/2024');

    const bundle = buildSafeExportBundle({
      officialRecords: [{ id: 'd1', ownerPhone: '9876543210' }],
      derivedIndicators: [{ planCaseId: 'c1', isOfficialFact: false }],
      publicSubmissions: [{ id: 's1', summary: 'Public note' }],
      sourceReferences: [{ recordId: 'd1', sourceUrl: 'https://pmc.gov.in/', lastVerifiedDate: '2026-12-20' }],
    });
    expect(bundle.layers.officialRecords[0].ownerPhone).toBeUndefined();
    expect(bundle.layers.publicSubmissions).toBeUndefined();
    expect(bundle.sourceReferences).toHaveLength(1);
    expect(bundle.disclaimers.outOfScopeNotice).toContain('NO automatic approval');

    expect(() =>
      buildSafeExportBundle({
        includePublicSubmissions: true,
        role: ROLES.REVIEWER,
      }),
    ).toThrow(/Permission denied/);

    expect(WORKFLOW_POLICIES.retention.steps.length).toBeGreaterThanOrEqual(3);
    expect(WORKFLOW_POLICIES.correction.steps.length).toBeGreaterThanOrEqual(3);
    expect(WORKFLOW_POLICIES.updateCadence.steps.length).toBeGreaterThanOrEqual(3);
  });
});
