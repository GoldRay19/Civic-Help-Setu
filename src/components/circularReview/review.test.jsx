// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { setCurrentActor } from '../../services/accessControl';
import { align, catalogue, reviewPacket, notes } from './model';
import { records } from './records';
import CircularReview from './CircularReview';

const source = records[0],
  now = Date.parse(source.checked);
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  setCurrentActor(null);
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('rejects duplicates, invalid dates, wrong office, jurisdiction and swapped citations', () => {
  for (const patch of [
    { published: '2025-02-29' },
    { authority: 'Other' },
    { jurisdiction: 'State' },
    { url: records[1].url },
    { clauses: [] },
    { checked: null },
  ]) {
    expect(() => catalogue([{ ...source, ...patch }], now)).toThrow();
  }
  expect(() => catalogue([source, source], now)).toThrow(/Duplicate/);
});
it('preserves review history and flags stale and conflicting revisions', () => {
  const [latest, old] = catalogue(
    [source, { ...source, version: 2, status: 'conflicting' }],
    now + 91 * 86400000,
  );
  expect(latest.flags).toEqual(['conflicting', 'stale']);
  expect(old.flags).toContain('superseded');
});
it('identifies missing wording, numbers and language-specific glossary differences', () => {
  const [, subject, workshop] = source.clauses;
  expect(align(workshop, 'hi').flags).toContain('Check glossary wording');
  expect(align(workshop, 'mr').flags).toEqual([]);
  expect(align({ ...subject, hi: null }, 'hi').flags).toContain(
    'Incomplete translation',
  );
  expect(align({ ...subject, hi: 'योग' }, 'hi').flags).toContain(
    'Check numbers',
  );
});
it('checks permissions in the packet builder and blocks matching a flagged clause', () => {
  const [r] = catalogue(records, now);
  const choices = [notes[1], notes[1], notes[2]];
  setCurrentActor({ role: 'citizen' });
  expect(() => reviewPacket(r, 'hi', choices)).toThrow();
  setCurrentActor({ role: 'admin' });
  expect(reviewPacket(r, 'hi', choices).status).toBe('Editorial draft only');
  expect(() =>
    reviewPacket(
      r,
      'hi',
      choices.map(() => notes[1]),
    ),
  ).toThrow();
});
async function click(label) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}
it('focuses controls, isolates drafts, prints evidence and clears selections', async () => {
  vi.setSystemTime(now);
  render(<CircularReview />);
  await click('Review circulars');
  expect(document.activeElement).toBe(
    screen.getByLabelText('Circular and version'),
  );
  const note = () => screen.getByLabelText('My note for audience');
  const choose = (lang) =>
    fireEvent.change(screen.getByLabelText('Draft language'), {
      target: { value: lang },
    });
  fireEvent.change(note(), { target: { value: notes[1] } });
  expect(screen.getByText(/1 of 3 reviewed/)).toBeTruthy();
  choose('mr');
  expect(note().value).toBe(notes[0]);
  choose('hi');
  expect(note().value).toBe(notes[1]);
  vi.spyOn(window, 'print').mockImplementation(() =>
    expect(document.querySelector('.cr-print a').href).toBe(source.url),
  );
  await click('Print review');
  expect(window.print).toHaveBeenCalledOnce();
  await click('Clear review');
  expect(note().value).toBe(notes[0]);
});
it('handles offline, invalid data, empty results and retry', async () => {
  vi.setSystemTime(now);
  render(
    <CircularReview
      offline
      load={vi
        .fn()
        .mockResolvedValueOnce([{}])
        .mockResolvedValueOnce([])
        .mockResolvedValue(records)}
    />,
  );
  expect(screen.getByText(/Offline/)).toBeTruthy();
  await click('Review circulars');
  expect(screen.getByText(/Could not load/)).toBeTruthy();
  await click('Retry');
  expect(screen.getByText(/No circulars/)).toBeTruthy();
  await click('Retry');
  expect(screen.getByLabelText('Draft language')).toBeTruthy();
});
