// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import Page from '../../pages/PublicBusPassComparisonPage';
import { categories, rules, checklist, sourceStatus } from './rules';

it.each(categories)('keeps %s schemes and source context separate', (category) => {
  const pair = rules.filter((r) => r.category === category);
  expect(pair).toHaveLength(2);
  expect(pair[0].agency).not.toEqual(pair[1].agency);
  expect(pair[0].area).not.toEqual(pair[1].area);
  for (const r of pair) {
    expect(new URL(r.url).hostname).toMatch(/^(dtc.delhi|mtcbus.tn)\.gov\.in$/);
    expect(r.checked).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(r).toHaveProperty('effective');
    expect(checklist(r, true, true).join()).toContain('both stops');
    expect(checklist(r, false, false).join()).not.toContain('both stops');
  }
});
it('does not transfer DTC documents or first-month requirements to MTC renewal', () => {
  const [delhi, chennai] = rules.filter((r) => r.category === 'Student');
  expect(checklist(delhi, false, false).join()).toContain('School-attested');
  const list = checklist(chennai, true, false).join();
  expect(list).toContain('sales counters');
  expect(list).not.toMatch(/School-attested|first month/);
  expect(
    checklist(
      rules.find((r) => r.name === 'Senior citizen tokens'),
      true,
      false,
    ).join(),
  ).toContain('Renewal channel unverified');
});
it('flags expiration, missing dates and future records', () => {
  const r = { ...rules[0], checked: '2026-01-01' };
  expect(sourceStatus(r, '2026-03-31')).toMatch(/unverified/);
  expect(sourceStatus(r, '2026-04-01')).toMatch(/Outdated/);
  expect(sourceStatus({ ...r, expires: '2026-01-02' }, '2026-01-03')).toMatch(/Expired/);
  expect(sourceStatus({ ...r, checked: '2026-02-30' }, '2026-03-01')).toMatch(/Unverified/);
  expect(sourceStatus({ ...r, effective: '2026-04-01' }, '2026-01-03')).toMatch(/Future/);
});
it('resets stale selections and offers print and public-source corrections without uploads', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    act(() => root.render(<Page />));
    const section = host.querySelector('.pass-rules');
    expect(section.querySelectorAll('article')).toHaveLength(2);
    expect(section.querySelectorAll('input:not([type=checkbox])')).toHaveLength(0);
    expect(section.querySelectorAll('a[href*="/issues/new"]')).toHaveLength(2);
    act(() => section.querySelector('article input').click());
    expect(section.querySelector('article [role=status]').textContent).toMatch(/^1 of/);
    const stage = section.querySelectorAll('select')[1];
    act(() => {
      stage.value = 'renew';
      stage.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(section.querySelector('article input').checked).toBe(false);
    expect(section.textContent).toContain('Student ID showing renewal dates');
    act(() => section.querySelector('button').click());
    expect(print).toHaveBeenCalledOnce();
  } finally {
    act(() => root.unmount());
    print.mockRestore();
    vi.unstubAllGlobals();
  }
});
