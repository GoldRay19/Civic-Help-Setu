// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import LakeReview from './LakeReview';
import { validate, missing, matches, csv, day } from './model';
import { archive } from './records';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const now = Date.parse(archive.sources.progress.checked);
it('indexes authority, basin and case and keeps sampling points distinct', () => {
  const [lake] = matches(
    validate(archive, now).lakes,
    'Thenpennai authority 125/2017 Bellandur',
  );
  expect(missing(lake)).toEqual(['2020-10']);
  expect(csv(lake, archive.sources).split('\r\n')).toHaveLength(5);
  expect(lake.phases.map((p) => p.date)).toContain('2020-11-23');
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
});
it('rejects wrong jurisdictions, reversed dates, duplicate points and invalid links', () => {
  for (const mutate of [
    (d) => (d.lakes[0].jurisdiction = 'Other'),
    (d) => (d.lakes[0].points[0].end = '2020-09-08'),
    (d) => d.lakes[0].points.push(d.lakes[0].points[0]),
    (d) => (d.sources.progress.url = 'https://example.org/'),
  ]) {
    const d = structuredClone(archive);
    mutate(d);
    expect(() => validate(d, now)).toThrow();
  }
  expect(() => validate(archive, now - 1)).toThrow();
});
async function start(load) {
  vi.setSystemTime(now + 91 * 86400000);
  render(<LakeReview load={load} />);
  fireEvent.click(screen.getByText('Explore lake projects'));
  return within(screen.getByRole('region'));
}
it('filters, changes units, prints only public data and prepares a private handoff', async () => {
  const ui = await start();
  const search = await ui.findByRole('searchbox');
  expect(document.activeElement).toBe(search);
  fireEvent.change(search, { target: { value: 'Varthur' } });
  fireEvent.change(ui.getByLabelText('Chart parameter'), {
    target: { value: 'conductivity' },
  });
  expect(ui.getByText('706')).toBeTruthy();
  fireEvent.change(ui.getByLabelText('Date observed'), {
    target: { value: '2025-01-01' },
  });
  fireEvent.click(ui.getByText('Prepare report'));
  expect(ui.getByText(/Unverified observation/)).toBeTruthy();
  expect(ui.getByText(/Janaspandana/).href).toBe(archive.sources.grievance.url);
  vi.spyOn(window, 'print').mockImplementation(() =>
    expect(document.querySelector('.lake-print').textContent).not.toContain(
      'Visible dumping',
    ),
  );
  fireEvent.click(ui.getByText('Print lake summary'));
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.change(ui.getByLabelText('Lake'), { target: { value: 'varthur' } });
  fireEvent.change(search, { target: { value: 'Bellandur' } });
  expect(ui.queryByText(/Unverified observation/)).toBeNull();
});
it('retries failed retrieval and shows amended standards, notices and responses', async () => {
  const d = structuredClone(archive);
  d.lakes[0].documents = ['Target', 'Notice', 'Response'].flatMap((kind) =>
    [1, 2].map((version) => ({
      kind,
      version,
      date: '2021-06-02',
      detail: 'Fixture revision',
      source: 'progress',
    })),
  );
  const ui = await start(
    vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(d),
  );
  fireEvent.click(await ui.findByText('Retry'));
  await ui.findByRole('searchbox');
  expect(ui.getAllByText(/Superseded/)).toHaveLength(3);
  expect(ui.getAllByText(/Stale source/).length).toBeGreaterThan(0);
});

it('keeps related public objections separate from tender and approval evidence', async () => {
  const ui = await start();
  fireEvent.change(await ui.findByLabelText('Lake'), {
    target: { value: 'varthur' },
  });
  expect(ui.getByText(/local objections/)).toBeTruthy();
  expect(ui.getByText(/Approved plan document unavailable/)).toBeTruthy();
});
