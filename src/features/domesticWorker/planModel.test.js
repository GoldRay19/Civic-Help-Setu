import { describe, expect, it } from 'vitest';
import { today } from './catalog';
import {
  CASE_EVENT_TYPES,
  CHECKLIST_ITEMS,
  EVIDENCE_ITEMS,
  blankDraft,
  buildPlanSummary,
  isValidPlanDraft,
  restorePlanDraft,
} from './planModel';

const sourceId = 'dl-wages';
const baseRow = {
  id: sourceId,
  title: 'District labour office information',
  topic: 'Wages',
  tip: 'Ask the official office which process applies.',
  area: 'DL',
  authority: 'Delhi Labour Department',
  url: 'https://labour.delhi.gov.in/labour/whom-contact-district-offices',
  checked: '2026-12-24',
  published: null,
};

describe('domestic-worker private plan model', () => {
  it('creates an empty, jurisdiction-scoped local draft', () => {
    expect(blankDraft('MH')).toMatchObject({ version: 2, area: 'MH', date: today(), events: [], note: '' });
    expect(blankDraft('unsupported').area).toBe('IN');
  });

  it('restores the existing version-1 draft without adding unsupported fields', () => {
    const restored = restorePlanDraft({
      version: 1,
      source: sourceId,
      date: today(),
      evidence: [EVIDENCE_ITEMS[0], EVIDENCE_ITEMS[0]],
      note: 'A short private note',
    }, sourceId, 'DL');
    expect(restored).toMatchObject({
      version: 2,
      area: 'DL',
      evidence: [EVIDENCE_ITEMS[0]],
      note: 'A short private note',
      checklist: [],
      events: [],
    });
  });

  it('restores bounded version-2 events and deduplicates checklist and evidence selections', () => {
    const restored = restorePlanDraft({
      version: 2,
      source: sourceId,
      date: today(),
      area: 'MH',
      district: 'Pune',
      evidence: [EVIDENCE_ITEMS[0], EVIDENCE_ITEMS[0]],
      checklist: [CHECKLIST_ITEMS[0], CHECKLIST_ITEMS[0]],
      note: '',
      events: [{ type: CASE_EVENT_TYPES[2], date: today(), authority: 'District office', reference: 'Receipt note', note: 'User-entered' }],
    }, sourceId);
    expect(restored.area).toBe('MH');
    expect(restored.district).toBe('Pune');
    expect(restored.evidence).toEqual([EVIDENCE_ITEMS[0]]);
    expect(restored.checklist).toEqual([CHECKLIST_ITEMS[0]]);
    expect(restored.events).toHaveLength(1);
  });

  it('rejects mismatched sources, malformed dates, unknown values, and oversized text', () => {
    const valid = { ...blankDraft('DL'), source: sourceId };
    expect(() => restorePlanDraft({ ...valid, source: 'other' }, sourceId)).toThrow();
    expect(() => restorePlanDraft({ ...valid, date: '2025-02-31' }, sourceId)).toThrow();
    expect(() => restorePlanDraft({ ...valid, evidence: ['medical diagnosis'] }, sourceId)).toThrow();
    expect(() => restorePlanDraft({ ...valid, district: 'x'.repeat(81) }, sourceId)).toThrow();
    expect(() => restorePlanDraft({ ...valid, events: [{ ...CASE_EVENT_TYPES[0], date: today() }] }, sourceId)).toThrow();
    expect(() => restorePlanDraft({
      ...valid,
      events: [{ type: CASE_EVENT_TYPES[0], date: '2999-01-01', authority: '', reference: '', note: '' }],
    }, sourceId)).toThrow();
    expect(isValidPlanDraft(blankDraft('DL'))).toBe(true);
    expect(isValidPlanDraft({ ...blankDraft('DL'), date: 'not-a-date' })).toBe(false);
  });

  it('exports dated source provenance and labels user entries without claiming a submission', () => {
    const draft = {
      ...blankDraft('DL'),
      district: 'North',
      events: [{ type: CASE_EVENT_TYPES[3], date: today(), authority: 'Office', reference: 'user ref', note: 'User says acknowledgement received' }],
    };
    const summary = buildPlanSummary(draft, baseRow, []);
    expect(summary).toContain('user-entered information, not verified findings');
    expect(summary).toContain('https://labour.delhi.gov.in/labour/whom-contact-district-offices');
    expect(summary).toContain('Checked 2026-12-24');
    expect(summary).toContain('reference entered by user: user ref');
    expect(summary).toContain('No application was submitted by this tool.');
    expect(summary).toContain('No state-specific source is indexed');
    expect(summary).not.toMatch(/₹|minimum wage is|eligible for/i);
  });
});
