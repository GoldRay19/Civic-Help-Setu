// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DisclosureIndex from './DisclosureIndex';
import { catalogue } from './disclosures';
import { flags, readDraft, validateIndex } from './disclosureModel';

const [metro, road] = catalogue;
const checked = Date.parse(metro.checked);
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('keeps agency boundaries, unique events and sequential, dated amendments', () => {
  expect(validateIndex(catalogue, checked)).toEqual(catalogue);
  const amended = { ...metro, checked: '2026-12-27T10:00:00Z', version: 2, review: 'Updated source' };
  expect(validateIndex([metro, amended], Date.parse(amended.checked))).toEqual([amended]);
  expect(() => validateIndex([metro, metro], checked)).toThrow();
  for (const patch of [
    { jurisdiction: road.jurisdiction }, { agency: road.agency }, { url: road.url },
    { date: '2024-02-30' }, { checked: 'unknown' }, { events: [] }, { review: '' },
    { events: [...metro.events, metro.events[0]] }, { status: 'approved' }, { version: 3 }
  ]) expect(() => validateIndex([{ ...metro, ...patch }], checked)).toThrow();
});

it('flags source gaps and expiry without losing conflicts', () => {
  expect(flags(road, checked)).toBe('incomplete');
  expect(flags(metro, checked + 90 * 86400000 - 1)).toBe('conflicting');
  expect(flags(metro, checked + 90 * 86400000)).toBe('conflicting · stale');
  for (const status of ['unavailable', 'superseded', 'unverified'])
    expect(flags({ ...metro, status }, checked)).toContain(status);
});

it('denies public record edits through drafts and rejects cross-contract recovery', () => {
  const data = { id: metro.id, version: 1, answers: [0, 1, 2, 3] };
  expect(readDraft(JSON.stringify(data), metro)).toEqual(data.answers);
  expect(() => readDraft(JSON.stringify(data), road)).toThrow();
  for (const patch of [{ status: 'verified' }, { version: 2 }, { answers: [0, 0, 0, 8] }])
    expect(() => readDraft(JSON.stringify({ ...data, ...patch }), metro)).toThrow();
});

it('recovers from failure and empty results while offline', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(catalogue);
  render(<DisclosureIndex online={false} load={load} />);
  expect(screen.getByText(/Offline/)).toBeTruthy();
  fireEvent.click(screen.getByText('Open disclosure index'));
  expect(screen.getByText(/Loading disclosure/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry index'));
  await screen.findByText(/No published records/);
  fireEvent.click(screen.getByText('Retry index'));
  expect(await screen.findByLabelText('Contract and agency')).toBe(document.activeElement);
});

it('guides the resident through checks, print and local recovery without changing the source', async () => {
  render(<DisclosureIndex online />);
  fireEvent.click(screen.getByText('Open disclosure index'));
  const select = await screen.findByLabelText('Contract and agency');
  fireEvent.change(select, { target: { value: metro.id } });
  expect(screen.getByRole('progressbar', { name: 'Review progress' }).value).toBe(0);
  fireEvent.change(screen.getByLabelText('My check · Award'), { target: { value: '2' } });
  expect(screen.getByText('1 of 4 steps reviewed')).toBeTruthy();
  const print = document.querySelector('.contract-review-print');
  expect(print.textContent).toContain(metro.url);
  expect(print.textContent).toContain('Award · Request a copy');
  fireEvent.click(screen.getByText('Clear choices'));
  const file = { name: 'check.json', size: 90, text: async () => JSON.stringify({
    id: metro.id, version: 1, answers: [1, 2, 1, 3]
  }) };
  fireEvent.change(screen.getByLabelText(/Restore saved/), { target: { files: [file] } });
  await screen.findByText('4 of 4 steps reviewed');
  fireEvent.change(select, { target: { value: road.id } });
  expect(screen.getByText('0 of 4 steps reviewed')).toBeTruthy();
  expect(screen.getAllByText(/Reference unavailable/)).toHaveLength(3);
});
