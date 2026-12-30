import { describe, expect, it } from 'vitest';
import { FEATURE, buildPreparationNote, classifyRecord, filterRecords, isSafeSourceUrl, parseIsoDate, summarizeRecords, validateRecord } from './model.js';

const today = new Date('2026-12-30T12:00:00.000Z');

describe('ElevatorSafetyComplaintNavigator information model', () => {
  it('provides a domain-specific guide with safe process stages', () => {
    expect(FEATURE.title).toContain('NSOC26');
    expect(FEATURE.stages.length).toBeGreaterThanOrEqual(4);
    expect(FEATURE.checklist.length).toBeGreaterThanOrEqual(6);
    expect(FEATURE.privacy.length).toBeGreaterThanOrEqual(2);
  });
  it('accepts only HTTPS sources without embedded credentials', () => {
    expect(isSafeSourceUrl('https://department.gov.in/public-record')).toBe(true);
    expect(isSafeSourceUrl('http://example.org')).toBe(false);
    expect(isSafeSourceUrl('https://user:secret@example.org')).toBe(false);
  });
  it('validates real calendar dates and required public source fields', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-12-30')?.toISOString()).toContain('2026-12-30');
    expect(validateRecord({ title:'Notice', jurisdiction:'District', sourceUrl:'https://example.gov.in', publicationDate:'2026-12-30', lastChecked:'2026-12-01' })).toContain('Last-checked date cannot be earlier than the publication date.');
  });
  it('marks records unverified or stale rather than asserting official validity', () => {
    expect(classifyRecord({ sourceUrl:'https://example.gov.in' }, today)).toBe('Unverified');
    expect(classifyRecord({ sourceUrl:'https://example.gov.in', lastChecked:'2025-01-01' }, today)).toBe('Outdated source');
    expect(classifyRecord({ sourceUrl:'https://example.gov.in', lastChecked:'2026-12-20' }, today)).toBe('Reviewed recently');
  });
  it('filters records by text, category and review status', () => {
    const records=[{title:'Public notice',jurisdiction:'North district',category:FEATURE.categories[0],sourceUrl:'https://example.gov.in',lastChecked:'2026-12-20'}];
    expect(filterRecords(records,{query:'north'})).toHaveLength(1);
    expect(filterRecords(records,{category:FEATURE.categories[0],status:'Reviewed recently',today})).toHaveLength(1);
  });
  it('summarizes source states and prepares a neutral local enquiry note', () => {
    const records=[{title:'Notice',sourceUrl:'https://example.gov.in',lastChecked:'2026-12-20'}];
    expect(summarizeRecords(records,today).total).toBe(1);
    const note=buildPreparationNote({jurisdiction:'<script>Town',concern:'Public information request',notes:'Please clarify',records});
    expect(note).not.toContain('<script>');
    expect(note).toContain('not an official finding');
  });
});
