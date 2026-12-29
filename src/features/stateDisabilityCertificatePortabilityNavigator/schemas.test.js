import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_VARIANTS,
  ESCALATION_LADDER,
  JURISDICTION_PROFILES,
  SERVICE_TRACKS,
  SOURCE_CATALOG,
  SYNTHETIC_SAMPLE_CASES,
} from './catalog.js';
import { detectSensitiveContent } from './privacy.js';
import {
  createEmptyDraft,
  isHttpsUrl,
  isValidIsoDate,
  normalizeDraftState,
  validateDocumentVariant,
  validateDraftState,
  validateEscalationStep,
  validateJurisdictionRecord,
  validateMilestoneEntry,
  validateServiceTrack,
  validateSourceRecord,
} from './schemas.js';

describe('schemas & catalog integrity', () => {
  const sourceIds = new Set(SOURCE_CATALOG.map((s) => s.id));

  it('validates every official source record in SOURCE_CATALOG', () => {
    expect(SOURCE_CATALOG.length).toBeGreaterThanOrEqual(15);
    expect(sourceIds.size).toBe(SOURCE_CATALOG.length);
    for (const source of SOURCE_CATALOG) {
      expect(validateSourceRecord(source), source.id).toEqual({ valid: true, errors: [] });
    }
  });

  it('validates every jurisdiction profile and its source references', () => {
    expect(JURISDICTION_PROFILES.length).toBeGreaterThanOrEqual(7);
    for (const profile of JURISDICTION_PROFILES) {
      expect(validateJurisdictionRecord(profile, sourceIds), profile.id).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('validates every service track, document variant, and escalation step', () => {
    for (const track of SERVICE_TRACKS) {
      expect(validateServiceTrack(track, sourceIds), track.id).toEqual({
        valid: true,
        errors: [],
      });
    }
    for (const doc of DOCUMENT_VARIANTS) {
      expect(validateDocumentVariant(doc, sourceIds), doc.id).toEqual({
        valid: true,
        errors: [],
      });
    }
    for (const step of ESCALATION_LADDER) {
      expect(validateEscalationStep(step, sourceIds), step.level).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('ensures synthetic sample cases contain zero real PII or clinical identifiers', () => {
    for (const sample of SYNTHETIC_SAMPLE_CASES) {
      expect(sample.id).toMatch(/^SAMPLE-/);
      const serialized = JSON.stringify(sample.draft);
      const check = detectSensitiveContent(serialized);
      expect(check.hasSensitive, `${sample.id}: ${JSON.stringify(check.findings)}`).toBe(false);
      const normalized = normalizeDraftState(sample.draft);
      expect(validateDraftState(normalized)).toEqual({ valid: true, errors: [] });
    }
  });

  it('rejects invalid dates, non-HTTPS URLs, and malformed records', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isHttpsUrl('http://example.gov.in')).toBe(false);
    expect(isHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpsUrl('https://www.swavlambancard.gov.in/')).toBe(true);

    expect(validateSourceRecord({ id: 'x', status: 'active', url: 'http://bad' }).valid).toBe(false);
    expect(validateMilestoneEntry({ date: 'bad', stage: 'ms-9', note: '' }).valid).toBe(false);
    expect(validateMilestoneEntry({ date: '2026-12-29', stage: 'ms-2', note: 'Saved acknowledgement alias.' }).valid).toBe(true);
  });

  it('normalizes corrupted or partial draft values safely', () => {
    const empty = createEmptyDraft();
    expect(normalizeDraftState(null)).toEqual(empty);
    const partial = normalizeDraftState({
      expiryDate: 'not-a-date',
      certificateType: 'bogus',
      selectedTrackId: 'bad-track',
      accessibilityNeeds: ['hearing'],
      milestoneChecks: { 'ms-1': true, 'ms-99': true },
      diaryEntries: [{ date: '2026-12-29', stage: 'ms-2', note: 'Valid entry' }, { date: 'bad', note: '' }],
    });
    expect(partial.expiryDate).toBe('');
    expect(partial.certificateType).toBe('temporary');
    expect(partial.selectedTrackId).toBe('temporary_renewal');
    expect(partial.accessibilityNeeds).toEqual(['general', 'hearing']);
    expect(partial.milestoneChecks).toEqual({ 'ms-1': true });
    expect(partial.diaryEntries).toHaveLength(1);
  });
});
