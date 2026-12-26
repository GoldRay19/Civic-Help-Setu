import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_PORTALS,
  SAMPLE_SCENARIOS,
  STORAGE_KEY,
  VERIFICATION_BOUNDARY,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildExportPayload,
  detectSensitiveData,
  exportAsJson,
  exportAsMarkdown,
  exportAsPlainText,
  getCustodyGuidance,
  redactSensitiveText,
  resolveOfficialRouting,
  sanitizeRecord,
  scanRecordForSensitiveData,
  summarizeChecklist,
  validateContractPeriod,
} from './navigatorEngine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import {
  STORAGE_INVENTORY_ALLOWLIST,
  inspectStorageWrite,
} from '../../services/sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('Apprenticeship Certificate Verification & Record Correction Engine', () => {
  it('registers its localStorage key in STORAGE_INVENTORY_ALLOWLIST with consentRequired=true', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY]).toMatchObject({
      storageType: 'localStorage',
      consentRequired: true,
    });
  });

  it('keeps publication dates, verification dates, ownership, and review status explicit', () => {
    for (const portal of OFFICIAL_PORTALS) {
      expect(portal.owner).toBeTruthy();
      expect(portal.sourceDate === null || /^\d{4}-\d{2}-\d{2}$/.test(portal.sourceDate)).toBe(true);
      expect(portal.sourceDateNote).toBeTruthy();
      expect(portal.sourceReviewStatus).toMatch(/^(reviewed|needs_manual_review)$/);
      expect(
        portal.lastReviewed === null || /^\d{4}-\d{2}-\d{2}$/.test(portal.lastReviewed)
      ).toBe(true);
      expect(portal.sourceReviewStatus === 'reviewed').toBe(Boolean(portal.lastReviewed));
      expect(portal.sourceUrl).toMatch(/^https:\/\/.+\.gov\.in\//);
      expect(portal.url).toMatch(/^https:\/\/.+\.gov\.in(?:\/[^\s]*)?$/);
    }
    const nats = OFFICIAL_PORTALS.find((portal) => portal.id === 'nats');
    expect(nats.sourceDate).toBeNull();
    expect(nats.sourceDateNote).toMatch(/not stated/i);
    const unreviewed = OFFICIAL_PORTALS.find((portal) => portal.sourceReviewStatus === 'needs_manual_review');
    expect(unreviewed.id).toBe('skill_india_digital');
  });

  it('distinguishes certificate verification from recognition or employment guarantees', () => {
    expect(VERIFICATION_BOUNDARY.shortDisclaimer).toMatch(/recognition/i);
    expect(VERIFICATION_BOUNDARY.shortDisclaimer).toMatch(/employment/i);
    expect(VERIFICATION_BOUNDARY.doesNotGuarantee.join(' ')).toMatch(/Not a guarantee/i);
  });

  it('blocks and redacts full Aadhaar, PAN, credentials, JWTs, bank codes, and QR secrets', () => {
    const sampleAadhaar = '1234 5678 9012';
    const samplePan = 'ABCDE1234F';
    const samplePassword = 'password=SuperSecretValue1';
    const sampleOtp = 'otp: 482910';
    const sampleJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signaturepart';
    const sampleQrUrl = 'https://verify.example.gov.in/cert?qr=SECRETKEY987654321&sig=ABCDEF123456';
    const sampleHash = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    const sampleIfsc = 'SBIN0001234';

    for (const val of [
      sampleAadhaar,
      samplePan,
      samplePassword,
      sampleOtp,
      sampleJwt,
      sampleQrUrl,
      sampleHash,
      sampleIfsc,
    ]) {
      expect(detectSensitiveData(val).length).toBeGreaterThan(0);
    }

    const combined = [
      sampleAadhaar,
      samplePan,
      samplePassword,
      sampleOtp,
      sampleJwt,
      sampleQrUrl,
      sampleHash,
      sampleIfsc,
    ].join(' | ');

    const redacted = redactSensitiveText(combined);
    expect(redacted).not.toContain(sampleAadhaar);
    expect(redacted).not.toContain(samplePan);
    expect(redacted).not.toContain('SuperSecretValue1');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain(sampleJwt);
    expect(redacted).not.toContain('SECRETKEY987654321');
    expect(redacted).not.toContain('ABCDEF123456');
    expect(redacted).not.toContain(sampleHash);
    expect(redacted).not.toContain(sampleIfsc);

    const recordFindings = scanRecordForSensitiveData({
      assessmentRef: sampleQrUrl,
      notes: sampleAadhaar,
    });
    expect(recordFindings.length).toBeGreaterThanOrEqual(2);
  });

  it('supports scenario 1: spelling correction', () => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === 'spelling_correction');
    expect(scenario).toBeTruthy();

    const checklist = buildDocumentChecklist(scenario.record);
    expect(checklist.some((i) => i.id === 'name_proof_masked')).toBe(true);
    expect(checklist.some((i) => i.id === 'name_endorsement')).toBe(true);

    const custody = getCustodyGuidance(scenario.record);
    expect(custody[0].id).toBe('portal');

    const summary = summarizeChecklist(checklist, scenario.checkedIds);
    expect(summary.missing.some((i) => i.id === 'name_proof_masked')).toBe(true);

    const txt = exportAsPlainText(scenario.record, scenario.checkedIds, scenario.timeline, '2026-12-25T10:00:00Z');
    expect(txt).toContain('Name / spelling discrepancy');
    expect(txt).toContain('MISSING-EVIDENCE CHECKLIST');
    expect(txt).toContain('TKT-****-401');
    expect(txt).toContain(VERIFICATION_BOUNDARY.shortDisclaimer);
  });

  it('supports scenario 2: duplicate profiles', () => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === 'duplicate_profiles');
    expect(scenario).toBeTruthy();

    const checklist = buildDocumentChecklist(scenario.record);
    expect(checklist.some((i) => i.id === 'dual_profile_masked_list')).toBe(true);
    expect(checklist.some((i) => i.id === 'no_third_profile_check')).toBe(true);

    const routing = resolveOfficialRouting(scenario.record);
    expect(routing.keyRule).toMatch(/Never create a third profile/i);
    expect(routing.channels.some((c) => c.id === 'cpgrams')).toBe(true);

    const payload = buildExportPayload(scenario.record, scenario.checkedIds, scenario.timeline, '2026-12-25T10:00:00Z');
    expect(payload.evidenceChecklist.gatheredItems.some((i) => i.id === 'no_third_profile_check')).toBe(true);
    expect(payload.chronology[0].referenceMasked).toBe('TKT-****-512');
  });

  it('supports scenario 3: changed provider and historical batch', () => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === 'changed_provider');
    expect(scenario).toBeTruthy();

    const checklist = buildDocumentChecklist(scenario.record);
    expect(checklist.some((i) => i.id === 'outgoing_release_noc')).toBe(true);
    expect(checklist.some((i) => i.id === 'provider_handover_log')).toBe(true);
    expect(checklist.some((i) => i.id === 'legacy_register_extract')).toBe(true);

    const custody = getCustodyGuidance(scenario.record);
    const employer = custody.find((c) => c.id === 'employer');
    const trainingProvider = custody.find((c) => c.id === 'training_provider');
    expect(employer.contextualNotes.join(' ')).toContain('Old Deccan Foundry Works');
    expect(trainingProvider.contextualNotes.join(' ')).toMatch(/before 2018/i);

    const md = exportAsMarkdown(scenario.record, scenario.checkedIds, scenario.timeline, '2026-12-25T10:00:00Z');
    expect(md).toContain('Old Deccan Foundry Works');
    expect(md).toContain('Historical / legacy batch (before 2018)');
    expect(md).toContain('Source publication date:');
    expect(md).toContain('Last verified:');
    expect(md).toContain('Provenance: https://');
  });

  it('supports scenario 4: incomplete assessment', () => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === 'incomplete_assessment');
    expect(scenario).toBeTruthy();

    const checklist = buildDocumentChecklist(scenario.record);
    expect(checklist.some((i) => i.id === 'practical_marks_proof')).toBe(true);
    expect(checklist.some((i) => i.id === 'assessment_slip_masked')).toBe(true);
    expect(checklist.some((i) => i.id === 'btp_internal_eval')).toBe(true);
    expect(checklist.some((i) => i.id === 'legacy_migration_comparison')).toBe(true);

    const custody = getCustodyGuidance(scenario.record);
    expect(custody[0].id).toBe('training_provider');

    const json = JSON.parse(
      exportAsJson(scenario.record, scenario.checkedIds, scenario.timeline, '2026-12-25T10:00:00Z')
    );
    expect(json.record.discrepancyType).toMatch(/assessment/i);
    expect(json.evidenceChecklist.missingItems.some((i) => i.id === 'practical_marks_proof')).toBe(true);
  });

  it('supports scenario 5: portal downtime fallback routing and checklist', () => {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === 'portal_downtime');
    expect(scenario).toBeTruthy();

    const checklist = buildDocumentChecklist(scenario.record);
    expect(checklist.some((i) => i.id === 'downtime_evidence')).toBe(true);
    expect(checklist.some((i) => i.id === 'downtime_alt_channel_draft')).toBe(true);

    const routing = resolveOfficialRouting(scenario.record);
    expect(routing.downtimeAlert.active).toBe(true);
    expect(routing.downtimeAlert.severity).toBe('warning');
    expect(routing.channels.some((c) => c.id === 'msde_directory' && c.role.includes('Downtime'))).toBe(true);
    expect(routing.channels.some((c) => c.id === 'cpgrams' && c.role.includes('Downtime'))).toBe(true);
    expect(routing.channels[0].isSelectedOutageAffected).toBe(true);

    const txt = exportAsPlainText(scenario.record, scenario.checkedIds, scenario.timeline, '2026-12-25T10:00:00Z');
    expect(txt).toContain('Portal availability reported: down');
    expect(txt).toContain('Blocked by portal downtime');
  });

  it('exports honest provenance instead of filling an unknown source date', () => {
    const scenario = SAMPLE_SCENARIOS.find((item) => item.id === 'spelling_correction');
    const payload = buildExportPayload(scenario.record, scenario.checkedIds, scenario.timeline);
    expect(payload.record.portalSourceDate).toBeNull();
    expect(payload.record.portalSourceDateLabel).toMatch(/not stated/i);
    expect(payload.routingChannels[0].sourceUrl).toMatch(/^https:\/\//);
    const needsReview = payload.routingChannels.find(
      (channel) => channel.sourceReviewStatus === 'needs_manual_review'
    );
    expect(needsReview).toMatchObject({
      sourceReviewLabel: 'Needs manual source review',
      lastReviewed: null,
    });
  });

  it('validates contract period and warns on historical batch mismatch', () => {
    const reversed = validateContractPeriod({
      contractStart: '2024-06-01',
      contractEnd: '2023-06-01',
      batchEra: 'current_2022_plus',
    });
    expect(reversed.valid).toBe(false);
    expect(reversed.warnings.join(' ')).toMatch(/earlier than the contract start/i);

    const legacyMismatch = validateContractPeriod({
      contractStart: '2016-05-01',
      contractEnd: '2018-04-30',
      batchEra: 'current_2022_plus',
    });
    expect(legacyMismatch.valid).toBe(false);
    expect(legacyMismatch.warnings.join(' ')).toMatch(/before 2018/i);
    expect(legacyMismatch.durationMonths).toBeGreaterThan(23);
  });

  it('persists only with consent and sanitizes before writing via safeStorageWrite', () => {
    const mem = createMemoryStorage();
    expect(
      saveNavigatorState(
        { consentEnabled: false, record: { trade: 'Fitter' }, checkedIds: [], timeline: [] },
        mem
      )
    ).toBe(false);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveNavigatorState(
      {
        consentEnabled: true,
        record: sanitizeRecord({
          trade: 'Electrician',
          notes: 'Do not keep 1234 5678 9012 or qr=SUPERSECRETVALUE',
        }),
        checkedIds: ['official_domain_verified'],
        timeline: [],
      },
      mem
    );
    expect(saved).toBe(true);

    const raw = mem.getItem(STORAGE_KEY);
    expect(raw).not.toContain('1234 5678 9012');
    expect(raw).not.toContain('SUPERSECRETVALUE');
    expect(inspectStorageWrite(STORAGE_KEY, raw, 'localStorage').allowed).toBe(true);

    const loaded = loadNavigatorState(mem);
    expect(loaded.consentEnabled).toBe(true);
    expect(loaded.record.trade).toBe('Electrician');

    clearNavigatorState(mem);
    expect(loadNavigatorState(mem).consentEnabled).toBe(false);
  });
});
