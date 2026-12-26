import { describe, expect, it } from 'vitest';
import {
  CONNECTOR_STANDARDS,
  CORRECTION_TYPES,
  FORBIDDEN_PRIVACY_KEYS,
  NOTICE_TYPES,
  findForbiddenKeysDeep,
  isSafeHttpsUrl,
  isValidIsoDate,
  isValidIsoDateTime,
} from './schemas.js';

describe('evChargingStationExplorer schemas (#5508)', () => {
  it('defines expected connector standards, notice types, and correction types', () => {
    expect(CONNECTOR_STANDARDS).toEqual(
      expect.arrayContaining(['CCS2', 'Type2', 'CHAdeMO', 'Bharat DC-001', 'Bharat AC-001', 'LECCS'])
    );
    expect(NOTICE_TYPES).toEqual([
      'tariff_revision',
      'temporary_closure',
      'maintenance',
      'commissioning',
    ]);
    expect(CORRECTION_TYPES.length).toBeGreaterThanOrEqual(6);
  });

  it('validates ISO dates, timestamps, and https URLs strictly', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);

    expect(isValidIsoDateTime('2026-12-26T09:56:00Z')).toBe(true);
    expect(isValidIsoDateTime('not-a-timestamp')).toBe(false);

    expect(isSafeHttpsUrl('https://evyatra.beeindia.gov.in/')).toBe(true);
    expect(isSafeHttpsUrl('http://insecure.example.com')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
  });

  it('blocks payment credentials, vehicle registration numbers, and travel histories in object keys', () => {
    expect(FORBIDDEN_PRIVACY_KEYS).toEqual(
      expect.arrayContaining([
        'cardNumber',
        'cvv',
        'upiId',
        'vehicleRegistration',
        'licensePlate',
        'travelHistory',
        'gpsBreadcrumbs',
      ])
    );

    const dirty = {
      id: 'st-1',
      meta: {
        vehicleRegistration: 'DL01AB1234',
        payment: { upiId: 'user@okaxis' },
        tripHistory: [{ lat: 28.6, lng: 77.2 }],
      },
    };
    const found = findForbiddenKeysDeep(dirty);
    expect(found).toEqual(
      expect.arrayContaining([
        'meta.vehicleRegistration',
        'meta.payment.upiId',
        'meta.tripHistory',
      ])
    );
  });
});
