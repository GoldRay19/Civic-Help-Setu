import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  ROLES,
  buildSafeExportPayload,
  detectSensitiveData,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  rowsToSafeCsv,
  sanitizeCorrectionSubmission,
  stripForbiddenKeys,
} from './privacy.js';

describe('evChargingStationExplorer privacy & access controls (#5508)', () => {
  it('detects and redacts payment credentials, vehicle registration numbers, travel histories, and PII', () => {
    const raw =
      'Driver: Rahul Verma drove from Sector 18 to Connaught Place at 09:15 in DL01AB1234, paid via rahul@okaxis card 4111 1111 1111 1111 cvv 456 phone 9876543210.';
    const findings = detectSensitiveData(raw);
    const categories = findings.map((f) => f.category);

    expect(categories).toContain('payment_credential');
    expect(categories).toContain('vehicle_registration');
    expect(categories).toContain('travel_history');
    expect(categories).toContain('personal_identifier');

    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('DL01AB1234');
    expect(redacted).not.toContain('rahul@okaxis');
    expect(redacted).not.toContain('4111 1111 1111 1111');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('Rahul Verma');
    expect(redacted).toContain('[REDACTED-VEHICLE-REG]');
    expect(redacted).toContain('[REDACTED-PAYMENT]');
    expect(redacted).toContain('[REDACTED-TRAVEL-HISTORY]');
    expect(redacted).toContain('[REDACTED-NAME]');

    // Non-timestamped travel phrasing with vehicle reg should redact both cleanly
    const tripOnly = redactSensitiveText('Travelled from Noida Sec 18 to Gurgaon CyberHub in MH12CD5678.');
    expect(tripOnly).toBe('[REDACTED-TRAVEL-HISTORY] in [REDACTED-VEHICLE-REG].');

    // Factual tariff date/rate changes must not trigger false travel-history warnings
    expect(
      detectSensitiveData('Tariff revised from Rs 13.20 to Rs 14.50 effective 2026-10-01 to 2027-03-31.')
    ).toEqual([]);
  });

  it('recursively strips forbidden keys from submissions and exports', () => {
    const cleaned = stripForbiddenKeys({
      stationId: 'st_1',
      cardNumber: '4111222233334444',
      nested: {
        licensePlate: 'MH12DE1433',
        gpsBreadcrumbs: [[19.06, 72.86]],
        note: 'Valid tariff issue',
      },
    });
    expect(cleaned).toEqual({
      stationId: 'st_1',
      nested: { note: 'Valid tariff issue' },
    });

    const sanitized = sanitizeCorrectionSubmission({
      stationId: 'st_1',
      correctionType: 'missing_tariff',
      summary: 'Tariff board missing for MH12CD5678 near gate',
      vehicleRegistration: 'MH12CD5678',
    });
    expect(sanitized.redactedCount).toBeGreaterThanOrEqual(1);
    expect(sanitized.sanitized).not.toHaveProperty('vehicleRegistration');
    expect(sanitized.sanitized.summary).toContain('[REDACTED-VEHICLE-REG]');
  });

  it('neutralizes CSV formula injection and excludes public submissions for public viewers', () => {
    const csv = rowsToSafeCsv(
      [{ key: 'name', label: 'Station' }],
      [{ name: '=CMD("calc")' }, { name: '+1234' }]
    );
    expect(csv).toContain("'=CMD");
    expect(csv).toContain("'+1234");

    expect(resolveRole('unknown_admin')).toBe(ROLES.PUBLIC_VIEWER);
    expect(hasPermission('unknown_admin', PERMISSIONS.TRIAGE_CORRECTION)).toBe(false);
    expect(hasPermission(ROLES.REVIEWER, PERMISSIONS.TRIAGE_CORRECTION)).toBe(true);

    const publicPayload = buildSafeExportPayload({
      role: ROLES.PUBLIC_VIEWER,
      includePublicSubmissions: true,
      stations: [{ id: 'st_1', cardNumber: '9999' }],
      corrections: [{ id: 'corr-1' }],
    });
    expect(publicPayload.publicSubmissions).toBeUndefined();
    expect(publicPayload.stations[0]).not.toHaveProperty('cardNumber');
  });
});
