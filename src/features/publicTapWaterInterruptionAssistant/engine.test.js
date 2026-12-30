// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildComplaintSummary,
  buildCsvExport,
  detectJurisdictionMismatch,
  evaluateComplaintDraft,
  prepareLogEntry,
  resolveRoutingAndEscalation,
} from './engine.js';
import { clearSavedState, loadSavedState, saveState, STORAGE_KEY } from './storage.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';

describe('mismatched jurisdiction detection (#7864)', () => {
  it('flags incomplete service-area selection', () => {
    const res = detectJurisdictionMismatch({ stateCode: 'DL', areaType: '', authorityId: '' });
    expect(res.isComplete).toBe(false);
    expect(res.blocking).toBe(true);
    expect(res.issues[0].code).toBe('selection_incomplete');
  });

  it('passes matching state, area type, authority, and corridor', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'DL',
      areaType: 'urban_metro',
      authorityId: 'djb-delhi',
      corridorHint: 'Ward 78 Karol Bagh',
    });
    expect(res.hasMismatch).toBe(false);
    expect(res.severity).toBe('ok');
    expect(res.blocking).toBe(false);
  });

  it('blocks state vs authority mismatch and suggests matching local body', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'MH',
      areaType: 'municipal_ulb',
      authorityId: 'djb-delhi',
      corridorHint: 'Andheri West',
    });
    expect(res.hasMismatch).toBe(true);
    expect(res.severity).toBe('error');
    expect(res.blocking).toBe(true);
    expect(res.issues.some((i) => i.code === 'state_authority_mismatch')).toBe(true);
    expect(res.issues.find((i) => i.code === 'state_authority_mismatch').suggestedAuthorityId).toBe(
      'bmc-mumbai'
    );
  });

  it('flags rural village paired with an urban municipal board', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'KA',
      areaType: 'rural_gp',
      authorityId: 'bwssb-bengaluru',
      corridorHint: 'Gram Panchayat tank',
    });
    expect(res.blocking).toBe(true);
    expect(res.issues.some((i) => i.code === 'area_type_mismatch')).toBe(true);
    expect(res.issues.find((i) => i.code === 'area_type_mismatch').suggestedAuthorityId).toBe(
      'rural-gp-jjm'
    );
  });

  it('flags urban metro area paired with rural Gram Panchayat route', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'TN',
      areaType: 'urban_metro',
      authorityId: 'rural-gp-jjm',
      corridorHint: 'Adyar',
    });
    expect(res.blocking).toBe(true);
    expect(res.issues.find((i) => i.code === 'area_type_mismatch').suggestedAuthorityId).toBe(
      'cmwssb-chennai'
    );
  });

  it('flags cantonment/parastatal boundary paired with a city corporation', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'MH',
      areaType: 'cantonment_parastatal',
      authorityId: 'pmc-pune',
      corridorHint: 'Pune Cantt',
    });
    expect(res.blocking).toBe(true);
    expect(res.issues.find((i) => i.code === 'area_type_mismatch').suggestedAuthorityId).toBe(
      'cantonment-parastatal-check'
    );
  });

  it('detects conflicting city keyword in corridor hint even when state/authority match', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'KA',
      areaType: 'urban_metro',
      authorityId: 'bwssb-bengaluru',
      corridorHint: 'Andheri West, Mumbai',
    });
    expect(res.blocking).toBe(true);
    expect(res.issues.some((i) => i.code === 'locality_hint_mismatch')).toBe(true);
    expect(res.issues.find((i) => i.code === 'locality_hint_mismatch').suggestedAuthorityId).toBe(
      'bmc-mumbai'
    );
  });

  it('warns on rural or cantonment keyword in corridor hint for urban authority', () => {
    const ruralHint = detectJurisdictionMismatch({
      stateCode: 'DL',
      areaType: 'urban_metro',
      authorityId: 'djb-delhi',
      corridorHint: 'Near Gram Panchayat office',
    });
    expect(ruralHint.severity).toBe('warning');
    expect(ruralHint.issues[0].suggestedAuthorityId).toBe('rural-gp-jjm');

    const canttHint = detectJurisdictionMismatch({
      stateCode: 'TS',
      areaType: 'urban_metro',
      authorityId: 'hmwssb-hyderabad',
      corridorHint: 'Secunderabad Cantonment zone',
    });
    expect(canttHint.severity).toBe('warning');
    expect(canttHint.issues[0].suggestedAuthorityId).toBe('cantonment-parastatal-check');
  });

  it('warns without inventing details for unsure or unlisted local body', () => {
    const unsure = detectJurisdictionMismatch({
      stateCode: 'OTHER',
      areaType: 'unsure',
      authorityId: 'national-other-fallback',
      corridorHint: 'Town main bazaar',
    });
    expect(unsure.severity).toBe('warning');
    expect(unsure.issues.some((i) => i.code === 'jurisdiction_unsure')).toBe(true);

    const routing = resolveRoutingAndEscalation(
      { stateCode: 'OTHER', areaType: 'municipal_ulb', authorityId: 'national-other-fallback' },
      DEFAULT_REFERENCE_DATE
    );
    expect(routing.authority.helpline).toBeNull();
    expect(routing.mismatch.issues[0].code).toBe('fallback_unlisted_body');
  });

  it('unblocks prep when boundary override is explicitly confirmed while preserving mismatch warning', () => {
    const res = detectJurisdictionMismatch({
      stateCode: 'MH',
      areaType: 'municipal_ulb',
      authorityId: 'djb-delhi',
      boundaryOverrideConfirmed: true,
    });
    expect(res.hasMismatch).toBe(true);
    expect(res.blocking).toBe(false);
  });
});

describe('draft evaluation, log preparation & exports', () => {
  it('validates date ordering, redacts PII, tracks required evidence, and flags water quality urgency', () => {
    const evalResult = evaluateComplaintDraft({
      interruptionType: 'quality_or_odour',
      impactBand: 'multiple_lanes_or_ward',
      noticeStatus: 'no_notice_found',
      startDate: '2026-12-30',
      endDate: '2026-12-28',
      corridorHint: 'Ward 12 Flat No 9A',
      expectedSlot: '6 AM - 8 AM',
      notes: 'Muddy sewage smell. Call 9876543210.',
      priorComplaintRef: 'DJB-991042',
      evidenceChecks: {
        supply_window_logged: true,
      },
    });

    expect(evalResult.isValid).toBe(false);
    expect(evalResult.errors.endDate).toContain('earlier than the start date');
    expect(evalResult.hasPrivacyRedactions).toBe(true);
    expect(evalResult.scrubbed.corridorHint).toContain('[REDACTED_DOOR_NO]');
    expect(evalResult.scrubbed.notes).toContain('[REDACTED_PHONE]');
    expect(evalResult.scrubbed.maskedRef).toBe('[MASKED_REF:***1042]');
    expect(evalResult.evidenceProgress.completedRequired).toBe(1);
    expect(evalResult.evidenceProgress.totalRequired).toBe(3);
    expect(evalResult.evidenceProgress.readyForOfficialFiling).toBe(false);
    expect(evalResult.isUrgentQuality).toBe(true);
  });

  it('rejects reversed times in slot log entry and scrubs sensitive text', () => {
    const bad = prepareLogEntry({
      date: '2026-12-30',
      startTime: '10:00',
      endTime: '08:00',
      interruptionType: 'intermittent_supply',
      observation: 'Phone 9876543210',
    });
    expect(bad.validation.valid).toBe(false);
    expect(bad.entry.hadRedactions).toBe(true);
    expect(bad.entry.observation).toBe('Phone [REDACTED_PHONE]');
  });

  it('builds a redacted non-guarantee complaint summary with verified source URLs and dates', () => {
    const summary = buildComplaintSummary({
      selection: {
        stateCode: 'DL',
        areaType: 'urban_metro',
        authorityId: 'djb-delhi',
        corridorHint: 'Ward 78 near Metro Gate 2',
      },
      draft: {
        interruptionType: 'quality_or_odour',
        impactBand: 'building_or_lane',
        noticeStatus: 'no_notice_found',
        startDate: '2026-12-29',
        endDate: '2026-12-30',
        expectedSlot: '6 AM - 8 AM',
        notes: 'Brown water, Aadhaar 1234 5678 9012',
        priorComplaintRef: 'DJB-2026-7788',
        evidenceChecks: {
          supply_window_logged: true,
          public_landmark_only: true,
          official_notice_reviewed: true,
        },
      },
      logEntries: [
        {
          id: '1',
          date: '2026-12-29',
          startTime: '06:00',
          endTime: '08:00',
          interruptionType: 'quality_or_odour',
          observation: 'Discoloured flow',
        },
      ],
      referenceDate: '2026-12-30',
    });

    expect(summary).toContain('DRAFT ONLY — NOT submitted');
    expect(summary).toContain('No restoration deadline, fee exemption, or outcome is guaranteed');
    expect(summary).toContain('SAFETY FLAG');
    expect(summary).toContain('[REDACTED_AADHAAR]');
    expect(summary).toContain('[MASKED_REF:***7788]');
    expect(summary).toContain('https://delhijalboard.delhi.gov.in');
    expect(summary).toContain('2026-12-30');
    expect(summary).toContain('Level 3');
  });

  it('builds a formula-safe redacted CSV export', () => {
    const csv = buildCsvExport({
      selection: {
        stateCode: 'KA',
        areaType: 'urban_metro',
        authorityId: 'bwssb-bengaluru',
        corridorHint: 'Indiranagar 100ft Road',
      },
      logEntries: [
        {
          id: 'l1',
          date: '2026-12-30',
          startTime: '06:00',
          endTime: '07:30',
          interruptionType: 'complete_outage',
          observation: '=HYPERLINK("http://evil") 9876543210',
        },
      ],
      referenceDate: '2026-12-30',
    });

    expect(csv).toContain('"\'=HYPERLINK(""http://evil"") [REDACTED_PHONE]"');
    expect(csv).toContain('DRAFT ONLY - NOT OFFICIAL RECORD');
  });
});

describe('opt-in local storage sanitization', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSavedState();
  });

  it('masks complaint references and strips forbidden keys when saving and loading', () => {
    const saved = saveState({
      selection: {
        stateCode: 'DL',
        areaType: 'urban_metro',
        authorityId: 'djb-delhi',
        corridorHint: 'Karol Bagh Flat 12',
        aadhaar: '123456789012',
      },
      draft: {
        priorComplaintRef: 'DJB-2026-9999',
        notes: 'Email abc@example.com',
        phone: '9876543210',
      },
      logEntries: [
        {
          id: 'e1',
          date: '2026-12-30',
          interruptionType: 'low_pressure',
          observation: 'Call 9876543210',
          mobile: '9876543210',
        },
      ],
    });
    expect(saved.ok).toBe(true);

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toContain('9999"'); // stored masked, not raw full ID
    expect(raw).toContain('[MASKED_REF:***9999]');
    expect(raw).not.toContain('123456789012');
    expect(raw).not.toContain('9876543210');
    expect(raw).not.toContain('abc@example.com');

    const loaded = loadSavedState();
    expect(loaded.selection.corridorHint).toContain('[REDACTED_DOOR_NO]');
    expect(loaded.draft.priorComplaintRef).toBe('[MASKED_REF:***9999]');

    clearSavedState();
    expect(loadSavedState()).toBeNull();
  });

  it('ignores corrupted or outdated schema versions', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: '0.0.1' }));
    expect(loadSavedState()).toBeNull();

    window.localStorage.setItem(STORAGE_KEY, '{not-json');
    expect(loadSavedState()).toBeNull();
  });
});
