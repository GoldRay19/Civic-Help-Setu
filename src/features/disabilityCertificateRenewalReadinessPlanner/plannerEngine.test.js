import { describe, it, expect } from 'vitest';
import {
  APPOINTMENT_CHECKLIST,
  OFFICIAL_SOURCES,
} from './data.js';
import {
  detectSensitiveContent,
  isOfficialIndianGovHost,
  redactSensitiveContent,
  safeHref,
  validateSourceCheck,
} from './guards.js';
import {
  buildExportData,
  buildExportText,
  clearDraft,
  computeReadiness,
  createInitialDraft,
  evaluateRenewalWindow,
  evaluateSourceFreshness,
  filterList,
  getChannelsForJurisdiction,
  getJurisdiction,
  getPathway,
  getRecordsForPathway,
  loadDraft,
  parseIsoDate,
  sanitizeDraft,
  saveDraft,
} from './plannerEngine.js';

describe('guards & privacy safeguards', () => {
  it('accepts only clean https URLs and rejects unsafe schemes or credentials', () => {
    expect(safeHref('https://www.swavlambancard.gov.in/')).toBe('https://www.swavlambancard.gov.in/');
    expect(safeHref('http://www.swavlambancard.gov.in/')).toBeNull();
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeHref('https://user:pass@example.gov.in/')).toBeNull();
    expect(safeHref('not-a-url')).toBeNull();
  });

  it('recognizes official .gov.in and .nic.in domains strictly', () => {
    expect(isOfficialIndianGovHost('www.swavlambancard.gov.in')).toBe(true);
    expect(isOfficialIndianGovHost('ccdisabilities.nic.in')).toBe(true);
    expect(isOfficialIndianGovHost('fake-gov.in.example.com')).toBe(false);
    expect(isOfficialIndianGovHost('evilgov.in')).toBe(false);
  });

  it('detects and redacts sensitive identifiers and clinical cues', () => {
    const sample =
      'Aadhaar 1234 5678 9012, phone 9876543210, email citizen@example.com, PAN ABCDE1234F, ICD F32.1, diagnosis: severe, OTP: 445566';
    const findings = detectSensitiveContent(sample);
    const codes = findings.map((f) => f.code);
    expect(codes).toEqual(
      expect.arrayContaining(['aadhaar', 'phone', 'email', 'pan', 'icd', 'medical-text', 'credential']),
    );
    const redacted = redactSensitiveContent(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('F32.1');
    expect(redacted).not.toContain('445566');
    expect(redacted).toContain('[REDACTED]');
  });

  it('validates custom source metadata including future, stale, missing dates, and non-gov hosts', () => {
    expect(
      validateSourceCheck({ url: 'http://depwd.gov.in', lastVerifiedAt: '2026-12-01' }, '2026-12-30').valid,
    ).toBe(false);

    const future = validateSourceCheck(
      { url: 'https://depwd.gov.in', lastVerifiedAt: '2027-01-10' },
      '2026-12-30',
    );
    expect(future.valid).toBe(false);
    expect(future.errors.join(' ')).toMatch(/future/i);

    const staleNonGov = validateSourceCheck(
      { url: 'https://example.org/info', lastVerifiedAt: '2026-01-01' },
      '2026-12-30',
    );
    expect(staleNonGov.valid).toBe(true);
    expect(staleNonGov.warnings.join(' ')).toMatch(/\.gov\.in/);
    expect(staleNonGov.warnings.join(' ')).toMatch(/180 days/);

    const missingDate = validateSourceCheck(
      { url: 'https://depwd.gov.in/', lastVerifiedAt: '' },
      '2026-12-30',
    );
    expect(missingDate.valid).toBe(true);
    expect(missingDate.warnings.join(' ')).toMatch(/unverified/i);

    const piiUrl = validateSourceCheck(
      { url: 'https://depwd.gov.in/?id=9876543210', lastVerifiedAt: '2026-12-20' },
      '2026-12-30',
    );
    expect(piiUrl.valid).toBe(false);
  });
});

describe('plannerEngine core logic & failure states', () => {
  it('validates strict calendar dates', () => {
    expect(parseIsoDate('2026-12-30')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('30-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('evaluates all source freshness statuses accurately', () => {
    const swavlamban = OFFICIAL_SOURCES.find((s) => s.id === 'src-swavlamban');
    const ka = OFFICIAL_SOURCES.find((s) => s.id === 'src-ka-dwdsc');
    const od = OFFICIAL_SOURCES.find((s) => s.id === 'src-od-ssepd');
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-divyang');
    const roster = OFFICIAL_SOURCES.find((s) => s.id === 'src-district-camp-roster');

    expect(evaluateSourceFreshness(swavlamban, '2026-12-30').status).toBe('verified');
    expect(evaluateSourceFreshness(swavlamban, '2027-12-30').status).toBe('outdated');
    expect(evaluateSourceFreshness(ka, '2026-12-30').status).toBe('outdated');
    expect(evaluateSourceFreshness(od, '2026-12-30').status).toBe('conflicting');
    expect(evaluateSourceFreshness(up, '2026-12-30').status).toBe('unavailable');
    expect(evaluateSourceFreshness(roster, '2026-12-30').status).toBe('unverified');
    expect(evaluateSourceFreshness({ url: 'javascript:bad', status: 'verified', lastVerifiedAt: '2026-12-30' }, '2026-12-30').status).toBe('unverified');
  });

  it('falls back gracefully for unknown pathway and jurisdiction IDs', () => {
    expect(getPathway('unknown').id).toBe('renewal');
    expect(getJurisdiction('IN-ZZ').id).toBe('IN-NATIONAL');
    const channels = getChannelsForJurisdiction('IN-UP', '2026-12-30');
    expect(channels.some((c) => c.id === 'src-swavlamban')).toBe(true);
    expect(channels.find((c) => c.id === 'src-up-divyang').freshness.status).toBe('unavailable');
    expect(channels.find((c) => c.id === 'src-district-camp-roster').freshness.status).toBe('unverified');
  });

  it('computes pathway-specific records, filtering, and readiness safely', () => {
    const personal = getRecordsForPathway('correction-personal');
    const medical = getRecordsForPathway('correction-medical');
    expect(personal.some((r) => r.id === 'rec-correction-proof')).toBe(true);
    expect(personal.some((r) => r.id === 'rec-medical-history')).toBe(false);
    expect(medical.some((r) => r.id === 'rec-medical-history')).toBe(true);
    expect(medical.some((r) => r.id === 'rec-surrender-note')).toBe(true);

    expect(filterList(personal, 'no-such-term-xyz', (r) => [r.label])).toHaveLength(0);
    const readiness = computeReadiness(
      personal,
      APPOINTMENT_CHECKLIST,
      { 'rec-existing-cert': 'ready', 'rec-identity-proof': 'needs-correction' },
      ['appt-confirm-venue'],
    );
    expect(readiness.readyRecords).toBe(1);
    expect(readiness.needsCorrectionRecords).toBe(1);
    expect(readiness.doneAppointment).toBe(1);
    expect(readiness.percent).toBeGreaterThan(0);

    expect(computeReadiness([], [], {}, []).percent).toBe(0);
  });

  it('computes non-guaranteed 9-month renewal calendar prompt edge cases', () => {
    expect(evaluateRenewalWindow('', '2026-12-30').state).toBe('empty');
    expect(evaluateRenewalWindow('2026-02-31', '2026-12-30').state).toBe('invalid');
    expect(evaluateRenewalWindow('2026-12-01', '2026-12-30').state).toBe('expired');
    expect(evaluateRenewalWindow('2027-06-01', '2026-12-30').state).toBe('in-window');
    expect(evaluateRenewalWindow('2028-06-01', '2026-12-30').state).toBe('early');
  });

  it('handles corrupt, unavailable, and throwing storage gracefully and redacts on save/export', () => {
    const corruptStorage = {
      getItem: () => '{broken json',
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    const loaded = loadDraft(corruptStorage);
    expect(loaded.error).toMatch(/could not be read/i);
    expect(loaded.draft).toEqual(createInitialDraft());

    const saved = saveDraft(corruptStorage, createInitialDraft());
    expect(saved.saved).toBe(false);
    expect(saved.error).toMatch(/could not save/i);
    expect(clearDraft(corruptStorage)).toBe(false);

    const sanitized = sanitizeDraft({
      pathwayId: 'bogus',
      jurisdictionId: 'bogus',
      recordStatuses: { 'rec-existing-cert': 'ready', 'unknown-id': 'ready', 'rec-photos': 'bad-status' },
      appointmentChecked: ['appt-confirm-venue', 'appt-confirm-venue', 'bad-id'],
      notes: 'Call 9876543210 on Monday',
      expiryDate: '2026-99-99',
    });
    expect(sanitized.pathwayId).toBe('renewal');
    expect(sanitized.recordStatuses).toEqual({ 'rec-existing-cert': 'ready' });
    expect(sanitized.appointmentChecked).toEqual(['appt-confirm-venue']);
    expect(sanitized.notes).toBe('Call [REDACTED] on Monday');
    expect(sanitized.expiryDate).toBe('');

    const exportData = buildExportData(
      {
        ...createInitialDraft(),
        jurisdictionId: 'IN-KA',
        notes: 'Aadhaar 1234 5678 9012',
        expiryDate: '2027-05-01',
      },
      '2026-12-30',
    );
    expect(exportData.officialSourceReferences.length).toBeGreaterThan(0);
    expect(exportData.localChecklistSelections.notes).toBe('Aadhaar [REDACTED]');
    expect(exportData.localChecklistSelections.sensitiveContentRedacted).toBe(true);
    expect(exportData.localChecklistSelections.expiryDate).toBeUndefined();
    expect(exportData.disclaimers.notMedicalDetermination).toMatch(/not a medical determination/i);

    const exportText = buildExportText(
      { ...createInitialDraft(), notes: 'email test@example.com' },
      '2026-12-30',
    );
    expect(exportText).not.toContain('test@example.com');
    expect(exportText).toContain('OFFICIAL SOURCE REFERENCES');
    expect(exportText).toContain('not a medical determination');
  });
});
