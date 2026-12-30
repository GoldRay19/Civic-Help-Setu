import { describe, expect, it } from 'vitest';
import guide from './issue-7884-mandi-market-rate-transparency.js';

describe('issue 7884 mandi market rate transparency guide', () => {
  it('captures provenance and both observation and retrieval dates', () => {
    expect(guide.id).toBe('7884');
    expect(guide.workflow.fields.map((field) => field.name)).toEqual(expect.arrayContaining(['market', 'commodity', 'observationDate', 'retrievedAt', 'sourceUrl']));
  });
  it('explains wholesale price fields without promising a farmer sale price', () => {
    expect(guide.focus).toMatch(/wholesale/i);
    expect(guide.scenarios.map((scenario) => scenario.response).join(' ')).toMatch(/guarantee|retail/i);
    expect(guide.steps.map((step) => step.detail).join(' ')).toMatch(/minimum, modal and maximum/i);
  });
  it('links official market data sources and avoids hard-coded market prices', () => {
    expect(guide.sourceHints.join(' ')).toMatch(/agmarknet|data.gov.in/i);
    expect(JSON.stringify(guide)).not.toMatch(/₹\s?\d{2,}/);
  });

  it('requires distinct market observation and portal retrieval dates', () => {
    const names = guide.workflow.fields.map((field) => field.name);
    expect(names).toContain('observationDate');
    expect(names).toContain('retrievedAt');
    expect(names.indexOf('observationDate')).not.toBe(names.indexOf('retrievedAt'));
  });
  it('keeps checklist and workflow identifiers unique', () => {
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
    const names = guide.workflow.fields.map((field) => field.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it('has official source links and explicit stale-data handling', () => {
    expect(guide.sourceHints.every((hint) => /https?:\/\//.test(hint))).toBe(true);
    expect(guide.scenarios.map((scenario) => scenario.response).join(' ')).toMatch(/old market value|current/i);
  });

});
