import { describe, expect, it } from 'vitest';
import {
  generalizeCoordinates,
  isSafeOfficialUrl,
  sanitizeClearanceRecord,
  scanCorrectionNotes,
} from './privacy.js';
import { CLEARANCE_RECORDS } from './catalog.js';

describe('environmental clearance privacy safeguards', () => {
  it('allows only HTTPS URLs on approved official authority hosts without credentials', () => {
    expect(isSafeOfficialUrl('https://parivesh.nic.in/')).toBe(true);
    expect(isSafeOfficialUrl('https://sub.mpcb.gov.in/report.pdf')).toBe(true);
    expect(isSafeOfficialUrl('http://parivesh.nic.in/')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('ftp://parivesh.nic.in/file.pdf')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@parivesh.nic.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://evil.example.com/fake.pdf')).toBe(false);
    expect(isSafeOfficialUrl('https://parivesh.nic.in.evil.com/')).toBe(false);
    expect(isSafeOfficialUrl('')).toBe(false);
    expect(isSafeOfficialUrl(null)).toBe(false);
  });

  it('generalizes coordinates when ecological sensitivity requires protection', () => {
    const generalized = generalizeCoordinates(
      { lat: 17.659932, lng: 75.906418 },
      { requiresGeneralization: true, gridZone: 'Basin Grid MH-SOL-17', reason: 'Sensitive habitat' },
    );
    expect(generalized.isGeneralized).toBe(true);
    expect(generalized.lat).toBe(17.65);
    expect(generalized.lng).toBe(75.9);
    expect(generalized.displayLabel).toContain('Basin Grid MH-SOL-17');
    expect(generalized.displayLabel).not.toContain('17.659932');

    const normal = generalizeCoordinates(
      { lat: 19.076012, lng: 72.877712 },
      { requiresGeneralization: false },
    );
    expect(normal.isGeneralized).toBe(false);
    expect(normal.lat).toBe(19.076);
    expect(normal.lng).toBe(72.8777);

    const missing = generalizeCoordinates(null, { requiresGeneralization: true, gridZone: 'Zone A' });
    expect(missing.lat).toBeNull();
    expect(missing.displayLabel).toBe('Zone A');
  });

  it('strips restricted personal and ecological coordinate keys from records', () => {
    const mh = CLEARANCE_RECORDS.find((r) => r.id === 'EC-DEMO-MH-2024-0192');
    const safe = sanitizeClearanceRecord(mh);
    expect(safe.exactGps).toBeUndefined();
    expect(safe.nestingSiteLatLng).toBeUndefined();
    expect(safe.inspectorPersonalId).toBeUndefined();
    expect(safe.redactedFieldCount).toBeGreaterThanOrEqual(3);
    expect(safe.safeCoordinates.isGeneralized).toBe(true);
    expect(safe.safeSourceUrl).toBe('https://mpcb.gov.in/');
  });

  it('flags high-precision coordinates, sensitive habitat terms, and personal identifiers in notes', () => {
    const clean = scanCorrectionNotes('Corrected turbidity unit from mg/1 to mg/l on p. 44.');
    expect(clean.hasWarnings).toBe(false);

    const risky = scanCorrectionNotes(
      'Near nesting site 17.661144, 75.908212; contact test@example.com or 9876543210, ID 1234 5678 9012',
    );
    expect(risky.hasWarnings).toBe(true);
    const types = risky.findings.map((f) => f.type);
    expect(types).toContain('high_precision_coordinates');
    expect(types).toContain('sensitive_ecology');
    expect(types).toContain('email');
    expect(types).toContain('phone');
    expect(types).toContain('id_number');
  });
});
