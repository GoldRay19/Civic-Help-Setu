import { describe, expect, it } from 'vitest';
import {
  cleanText,
  detectSensitiveContent,
  redactSensitiveText,
  safeExternalUrl,
  validateImpactReport,
} from './privacy.js';
import {
  STORAGE_KEY,
  clearHubState,
  createDefaultState,
  loadHubState,
  saveHubState,
} from './storage.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
}

describe('emergencyElectricityWaterOutageImpactHub privacy and storage', () => {
  it('blocks direct PII identifiers in impact reports', () => {
    const samples = [
      'Aadhaar 2345 6789 0123 affected by outage',
      'PAN ABCDE1234F on my electricity receipt',
      'Please call 9876543210 about feeder outage',
      'Email resident@example.com with updates',
      'Refund requested via user@okhdfcbank UPI',
      'Consumer no: DL12345678 has no supply',
      'Power cut outside Flat 402 since morning',
      'Do not share OTP 445566 with anyone',
    ];

    for (const sample of samples) {
      const check = detectSensitiveContent(sample);
      expect(check.hasSensitive, sample).toBe(true);
      expect(check.piiFindings.length, sample).toBeGreaterThan(0);
    }
  });

  it('blocks sensitive health and household vulnerability details', () => {
    const samples = [
      'Family member uses an oxygen concentrator during night',
      'Dialysis equipment stopped working in our block',
      'Pregnant resident needs backup power urgently',
      'Newborn infant in house with no water supply',
      'Elderly parent living alone cannot carry buckets',
      'BPL family without electricity after storm',
      'Person using wheelchair stuck without lift power',
    ];

    for (const sample of samples) {
      const check = detectSensitiveContent(sample);
      expect(check.hasSensitive, sample).toBe(true);
      expect(check.vulnerabilityFindings.length, sample).toBeGreaterThan(0);
    }
  });

  it('validates clean public-impact reports and rejects unsafe ones', () => {
    const valid = validateImpactReport({
      utility: 'electricity',
      jurisdictionId: 'IN-DL',
      locality: 'Rohini Sector 7 main road',
      category: 'power_cut',
      impactScope: 'multiple_blocks',
      observedAt: '2026-12-30T08:30',
      summary: 'Streetlights and feeder supply off across three blocks since morning.',
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors).toEqual({});

    const invalid = validateImpactReport({
      utility: 'water',
      jurisdictionId: 'IN-DL',
      locality: 'Flat 12',
      category: 'no_supply',
      impactScope: 'single_street',
      observedAt: 'not-a-date',
      summary: 'Patient on ventilator needs water and call 9876543210.',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.locality).toBeTruthy();
    expect(invalid.errors.observedAt).toBeTruthy();
    expect(invalid.errors.summary).toBeTruthy();
  });

  it('sanitizes HTML tags, redacts sensitive text, and rejects unsafe URL schemes', () => {
    expect(cleanText('<script>alert(1)</script>Rohini Ward')).toBe('Rohini Ward');
    expect(safeExternalUrl('javascript:alert(1)')).toBe('');
    expect(safeExternalUrl('data:text/html,<script>1</script>')).toBe('');
    expect(safeExternalUrl('https://power.delhi.gov.in')).toBe('https://power.delhi.gov.in/');
    const redacted = redactSensitiveText('Call 9876543210, insulin at House 18');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(redacted).toContain('[REDACTED_HEALTH_DETAIL]');
    expect(redacted).toContain('[REDACTED_ADDRESS]');
  });

  it('keeps localStorage off by default, clears on revoke, and recovers from corrupt JSON', () => {
    const storage = createMemoryStorage();

    expect(saveHubState({ consentToSave: false, jurisdictionId: 'IN-KA' }, storage)).toEqual({
      saved: false,
      reason: 'consent_not_granted',
    });
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const saved = saveHubState(
      {
        consentToSave: true,
        jurisdictionId: 'IN-DL',
        utility: 'water',
        lowBandwidthMode: true,
        localReports: [
          {
            id: 'r1',
            utility: 'water',
            jurisdictionId: 'IN-DL',
            locality: 'Karol Bagh Ward',
            category: 'no_supply',
            impactScope: 'multiple_blocks',
            observedAt: '',
            summary: 'No piped water pressure since 08:00.',
            createdAt: '2026-12-30T09:00:00Z',
          },
          {
            id: 'r2',
            utility: 'electricity',
            jurisdictionId: 'IN-DL',
            locality: 'Flat 99',
            category: 'power_cut',
            impactScope: 'single_street',
            observedAt: '',
            summary: 'Power off',
            createdAt: '2026-12-30T09:00:00Z',
          },
        ],
      },
      storage
    );
    expect(saved.saved).toBe(true);

    const loaded = loadHubState(storage);
    expect(loaded.consentToSave).toBe(true);
    expect(loaded.utility).toBe('water');
    expect(loaded.lowBandwidthMode).toBe(true);
    // Redacted placeholder markers stay safe when sanitized
    expect(loaded.localReports.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(loaded.localReports)).not.toContain('Flat 99');

    clearHubState(storage);
    expect(loadHubState(storage)).toEqual(createDefaultState());

    storage.setItem(STORAGE_KEY, '{broken-json');
    expect(loadHubState(storage)).toEqual(createDefaultState());
    expect(saveHubState({ consentToSave: true }, null)).toEqual({
      saved: false,
      reason: 'storage_unavailable',
    });
  });
});
