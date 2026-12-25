// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import LibraryCorrectionModal from './LibraryCorrectionModal';
import LibraryAccess from './LibraryAccess';
import { citations, confirmed, fields, matches, records, stale } from './accessRecords';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('../../context/ToastContext', () => ({ useToast: () => ({ toast }) }));
vi.mock('../common/AccessibleModal', () => ({ default: ({ children }) => children }));

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

function mount(onCorrect = vi.fn()) {
  const view = render(<LibraryAccess onCorrect={onCorrect} />);
  fireEvent.click(screen.getByText(/Compare library membership/));
  return view;
}

it('links every published field to a dated HTTPS source and exports all citations', () => {
  const exported = citations(records);
  expect(new Set(records.map(item => item.id)).size).toBe(records.length);
  for (const record of records) {
    for (const [field, [value, ...indices]] of Object.entries(record.facts)) {
      expect(fields[field]).toBeTruthy();
      expect(value).toBeTruthy();
      expect(indices.length).toBeGreaterThan(0);
      for (const index of indices) {
        const source = record.sources[index];
        expect(new URL(source.url).protocol).toBe('https:');
        expect(exported).toContain(source.url);
        expect(exported).toContain(source.checked);
      }
    }
  }
});

it('distinguishes unpublished information and open and licensed materials', () => {
  expect(records.filter(item => matches(item, ' KONKANI ', 'loans')).map(item => item.id)).toEqual(['goa-state']);
  expect(records.filter(item => matches(item, '', 'open')).map(item => item.id)).toEqual(['ndli-discovery']);
  expect(records.find(item => item.id === 'ndli-discovery').facts.restricted[0]).toMatch(/login/);
});

it('flags missing, future and 90-day-old evidence', () => {
  const source = { checked: '2026-01-01' };
  expect(stale({}, Date.now())).toBe(true);
  expect(stale(source, Date.parse('2025-12-31'))).toBe(true);
  expect(stale(source, Date.parse('2026-03-31'))).toBe(false);
  expect(stale(source, Date.parse('2026-04-01'))).toBe(true);
});

it('excludes pending and unsourced corrections from confirmed history', () => {
  const entry = { field: 'fees', date: '2026-01-01', source: 0, summary: 'Updated', status: 'institution-confirmed' };
  expect(confirmed({ ...records[0], corrections: [entry, { ...entry, source: 4 }, { ...entry, status: 'pending' }] })).toEqual([entry]);
});

it('filters, resets and sends the selected institution to the correction form', () => {
  const correct = vi.fn();
  mount(correct);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'no such place' } });
  expect(screen.getByRole('status').textContent).toContain('No matches');
  fireEvent.click(screen.getByText('Reset comparison'));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'technology' } });
  fireEvent.click(screen.getByText('Suggest correction'));
  expect(correct.mock.calls[0][0].id).toBe('du-braille');
  expect(screen.getByText(/Reciprocal borrowing is unconfirmed/)).toBeTruthy();
});

it('retains only selected IDs across remounts and clears them on demand', () => {
  const view = mount();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Palika' } });
  fireEvent.click(screen.getByRole('button', { name: /Save NDMC/ }));
  expect(Object.values(sessionStorage)).toEqual(['["ndmc-central"]']);
  view.unmount();
  mount();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('button', { name: /Save NDMC/ }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByText('Clear saved list'));
  expect(sessionStorage.length).toBe(0);
});

it('continues in memory when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error(); });
  mount();
  fireEvent.click(screen.getByRole('button', { name: /Save NDMC/ }));
  expect(screen.getByRole('alert').textContent).toContain('Tab storage unavailable');
  expect(screen.getByText('Export saved citations').disabled).toBe(false);
});

it('never claims a failed submission reached the review queue', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const { container } = render(<LibraryCorrectionModal isOpen onClose={vi.fn()} library={records[0]} />);
  fireEvent.change(screen.getByLabelText(/Proposed Correction/), { target: { value: 'Please check opening hours' } });
  fireEvent.change(screen.getByLabelText(/Official Authority/), { target: { value: records[0].sources[0].url } });
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(toast.success).not.toHaveBeenCalled();
  expect(screen.queryByText(/Submission Queued/)).toBeNull();
});
