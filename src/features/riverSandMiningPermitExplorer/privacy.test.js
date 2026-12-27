import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  redactCitizenText,
  sanitizePublicPermitRecord,
  validateCitizenObservation,
} from './privacy.js';

describe('privacy: redaction and enforcement protection', () => {
  it('redacts vehicle plates, phones, emails, Aadhaar, PAN, and exact personal GPS', () => {
    const text =
      'Saw truck MH-12-AB-1234 and UP32 CD 9999 near gate. Contact 9876543210 or test@example.com, ID 1234 5678 9012, PAN ABCDE1234F at 20.01552, 73.78154.';
    const { sanitizedText, redactions } = redactCitizenText(text);
    expect(sanitizedText).not.toContain('MH-12-AB-1234');
    expect(sanitizedText).not.toContain('UP32 CD 9999');
    expect(sanitizedText).not.toContain('9876543210');
    expect(sanitizedText).not.toContain('test@example.com');
    expect(sanitizedText).not.toContain('1234 5678 9012');
    expect(sanitizedText).not.toContain('ABCDE1234F');
    expect(sanitizedText).not.toContain('20.01552, 73.78154');
    expect(sanitizedText).toContain('[VEHICLE-REDACTED]');
    expect(sanitizedText).toContain('[PHONE-REDACTED]');
    expect(sanitizedText).toContain('[EMAIL-REDACTED]');
    expect(sanitizedText).toContain('[ID-REDACTED]');
    expect(sanitizedText).toContain('[PAN-REDACTED]');
    expect(sanitizedText).toContain('[PERSONAL-COORDS-REDACTED]');
    expect(redactions.length).toBeGreaterThanOrEqual(5);
  });

  it('does not corrupt official permit IDs when scanning text', () => {
    const { sanitizedText, redactions } = redactCitizenText(
      'Checking boundary board for MH-RSM-2026-001 and UP-RSM-2026-004.'
    );
    expect(sanitizedText).toContain('MH-RSM-2026-001');
    expect(sanitizedText).toContain('UP-RSM-2026-004');
    expect(redactions).toHaveLength(0);
  });

  it('blocks sensitive enforcement operation details and accusatory legal claims', () => {
    const blockedRaid = validateCitizenObservation({
      permitId: 'MH-RSM-2026-001',
      observedDate: '2026-12-20',
      landmarkRef: 'Bridge approach',
      summary: 'Heard about the surprise raid schedule and night patrol route near the ghat.',
    });
    expect(blockedRaid.valid).toBe(false);
    expect(blockedRaid.errors.some((e) => e.toLowerCase().includes('enforcement'))).toBe(true);

    const blockedAccusation = validateCitizenObservation({
      permitId: 'MH-RSM-2026-001',
      observedDate: '2026-12-20',
      landmarkRef: 'West bank',
      summary: 'This site is illegal confirmed with bribery confirmed.',
    });
    expect(blockedAccusation.valid).toBe(false);
    expect(blockedAccusation.errors.some((e) => e.toLowerCase().includes('accusations'))).toBe(true);
  });

  it('returns an unverified local-only observation record with auto-redaction applied', () => {
    const res = validateCitizenObservation({
      permitId: 'MH-RSM-2026-001',
      observedDate: '2026-12-21',
      landmarkRef: 'Public road bend',
      summary: 'Observed vehicle MH-15-XY-4321 parked beside faded sign board.',
    });
    expect(res.valid).toBe(true);
    expect(res.record.layer).toBe('citizen_observation');
    expect(res.record.verificationStatus).toBe('unverified');
    expect(res.record.storedLocallyOnly).toBe(true);
    expect(res.record.redactionsApplied).toBe(true);
    expect(res.record.summary).not.toContain('MH-15-XY-4321');
    expect(res.record.summary).toContain('[VEHICLE-REDACTED]');
  });

  it('strips prohibited sensitive keys recursively from public permit exports', () => {
    const removed = [];
    const cleaned = sanitizePublicPermitRecord(
      {
        id: 'MH-RSM-2026-001',
        vehicleRegistration: 'MH-12-AB-1234',
        raidSchedule: '02:00 AM',
        nested: {
          driverName: 'Hidden',
          safeField: 'kept',
        },
      },
      removed
    );
    expect(cleaned.id).toBe('MH-RSM-2026-001');
    expect(cleaned.vehicleRegistration).toBeUndefined();
    expect(cleaned.raidSchedule).toBeUndefined();
    expect(cleaned.nested.driverName).toBeUndefined();
    expect(cleaned.nested.safeField).toBe('kept');
    expect(removed).toEqual(['vehicleRegistration', 'raidSchedule', 'driverName']);
  });

  it('neutralizes spreadsheet formula prefixes in CSV cells', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('-100')).toBe("'-100");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");
    expect(escapeCsvCell('Nashik, MH')).toBe('"Nashik, MH"');
    expect(escapeCsvCell('Safe value')).toBe('Safe value');
  });
});
