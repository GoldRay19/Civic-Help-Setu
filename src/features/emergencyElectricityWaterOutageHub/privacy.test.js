import { describe, expect, it } from 'vitest';
import {
  cleanText,
  detectSensitiveData,
  redactSensitiveText,
  safeExternalUrl,
} from './privacy.js';

describe('emergencyElectricityWaterOutageHub privacy guards', () => {
  it('blocks personal identifiers', () => {
    expect(detectSensitiveData('Aadhaar 1234 5678 9012').hasBlockedData).toBe(true);
    expect(detectSensitiveData('PAN ABCDE1234F').hasBlockedData).toBe(true);
    expect(detectSensitiveData('Call 9876543210').hasBlockedData).toBe(true);
    expect(detectSensitiveData('Email user@example.org').hasBlockedData).toBe(true);
    expect(detectSensitiveData('UPI rahul@ybl').hasBlockedData).toBe(true);
    expect(detectSensitiveData('Meter no MTR-998877').hasBlockedData).toBe(true);
    expect(detectSensitiveData('Flat No 12B').hasBlockedData).toBe(true);
    expect(detectSensitiveData('OTP 456789').hasBlockedData).toBe(true);
  });

  it('blocks sensitive health and medical details', () => {
    const cases = [
      'Patient uses an oxygen concentrator at home',
      'Weekly dialysis affected by outage',
      'Ventilator backup running low',
      'Pregnant resident on second floor',
      'Uses wheelchair and cannot climb stairs',
    ];
    for (const sample of cases) {
      const res = detectSensitiveData(sample);
      expect(res.hasBlockedData).toBe(true);
      expect(res.categories).toContain('health');
    }
  });

  it('blocks household vulnerability and socioeconomic details', () => {
    const cases = [
      'BPL ration card household',
      'Senior living alone with no backup',
      'Low monthly income family',
      'Infant at home without water',
    ];
    for (const sample of cases) {
      const res = detectSensitiveData(sample);
      expect(res.hasBlockedData).toBe(true);
      expect(res.categories).toContain('vulnerability');
    }
  });

  it('allows neutral infrastructure descriptions', () => {
    const res = detectSensitiveData(
      'Feeder supply off across east block market road since 10:15 AM.'
    );
    expect(res.hasBlockedData).toBe(false);
    expect(res.findings).toHaveLength(0);
  });

  it('redacts sensitive fragments and strips HTML/scripts', () => {
    const redacted = redactSensitiveText(
      '<script>alert(1)</script>Dialysis needed at Flat No 12A, call 9876543210.'
    );
    expect(redacted).not.toContain('<script>');
    expect(redacted).toContain('[REDACTED_HEALTH_INFO]');
    expect(redacted).toContain('[REDACTED_ADDRESS]');
    expect(redacted).toContain('[REDACTED_PHONE]');
    expect(cleanText('<b>Water</b> off')).toBe('Water off');
  });

  it('allows only safe http(s) URLs', () => {
    expect(safeExternalUrl('https://delhijalboard.delhi.gov.in')).toBe(
      'https://delhijalboard.delhi.gov.in/'
    );
    expect(safeExternalUrl('javascript:alert(1)')).toBe('');
    expect(safeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeExternalUrl('')).toBe('');
  });
});
