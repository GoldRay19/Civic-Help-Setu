// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import SocietyAudit from './SocietyAudit';
import { review, guidance, statuses } from './model';
import sources from './sources';
const now = Date.parse(sources[0].checked);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('isolates registered jurisdictions and flags expired guidance at the boundary', () => {
  const records = review(sources, 'Kerala', now + 90 * 86400000 - 1);
  expect(records.every((r) => r.state === 'Kerala' && !r.problem)).toBe(true);
  expect(review(sources, 'Delhi', now + 90 * 86400000)[0].problem).toMatch(
    /Stale/,
  );
  expect(() => review(sources, 'Other')).toThrow();
});
it('rejects duplicate, malformed, unavailable and cross-state records', () => {
  const first = sources[0];
  expect(review([first, first], 'Kerala', now)[0].problem).toMatch(
    /Conflicting/,
  );
  for (const patch of [
    { url: 'javascript:void(0)' },
    { state: 'Delhi' },
    { checked: '2026-02-30' },
    { summary: '' },
    { status: 'unavailable' },
  ])
    expect(
      review([{ ...first, ...patch }], 'Kerala', now)[0].problem,
    ).toBeTruthy();
  expect(review([], 'Delhi')[0].problem).toMatch(/unavailable/);
  expect(guidance([statuses[2]])).toMatch(/Absence online/);
  expect(guidance([statuses[3]])).toMatch(/both versions/);
});
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
it('labels record checks, warns about unsupported conclusions and resets on changes', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<SocietyAudit />);
  fireEvent.click(screen.getByText('Open record check'));
  expect(await screen.findByLabelText('Registered jurisdiction')).toBe(
    document.activeElement,
  );
  change('Registered jurisdiction', 'Kerala');
  change('Society type', 'credit');
  screen.getByText(/member statement/);
  change(/Audit · compare/, statuses[2]);
  change(/dated audit source/, 'complete');
  screen.getByText(/without a matching/);
  screen.getByText(/1 of 3 checked/);
  change('Financial year', '2023');
  screen.getByText(/0 of 3 checked/);
  change('Registered jurisdiction', 'Delhi');
  expect(screen.queryByText(/CAMIS/)).toBeNull();
  expect(
    screen.getAllByRole('link').every((a) => a.hostname === 'rcs.delhi.gov.in'),
  ).toBe(true);
  change('Registered jurisdiction', 'other');
  expect(screen.queryByRole('link')).toBeNull();
  screen.getByText(/No verified route/);
});
it('supports retry on missing data and withholds stale summaries', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now + 91 * 86400000);
  render(
    <SocietyAudit
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(sources)}
    />,
  );
  fireEvent.click(screen.getByText('Open record check'));
  await screen.findByText(/Sources unavailable/);
  fireEvent.click(screen.getByText('Retry sources'));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText('Retry sources'));
  await screen.findByLabelText('Registered jurisdiction');
  change('Registered jurisdiction', 'Kerala');
  expect(screen.getAllByRole('alert')).toHaveLength(3);
  expect(screen.queryByText(sources[0].summary)).toBeNull();
});
