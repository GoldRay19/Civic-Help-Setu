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
import {
  align,
  catalogue,
  compareVersions,
  freshnessStatus,
  officialSourceUrl,
  reviewPacket,
  notes,
  STATUS_EXPLANATIONS,
} from './model';
import { records } from './records';
import CircularReview from './CircularReview';

const source = records[0],
  now = Date.parse(source.checked);

function makeRegionalRecord(overrides = {}) {
  return {
    id: 'STATE-MH-2026-01',
    authority: 'Example State Department',
    jurisdiction: 'Maharashtra',
    jurisdictionLevel: 'state',
    geography: 'Maharashtra (statewide)',
    ruleVersion: 'GR-2026-01',
    title: 'Sample Notice',
    published: '2026-10-01',
    checked: '2026-12-26T06:31:08Z',
    url: 'https://example.gov.in/notices/2026-01.pdf',
    version: 1,
    status: 'verified',
    reason: 'Synthetic test fixture for validation.',
    clauses: [
      {
        id: 'clause-1',
        source: 'Organize Yoga Workshops and Seminars',
        term: 'Workshops',
        hi: 'योग कार्यशालाएँ आयोजित करें',
        mr: 'योग कार्यशाळा आयोजित करा',
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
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

it('validates central, state, district and local jurisdiction records and rejects unsafe URLs', () => {
  for (const level of ['central', 'state', 'district', 'local']) {
    const [item] = catalogue(
      [
        makeRegionalRecord({
          id: `${level.toUpperCase()}-2026-01`,
          jurisdictionLevel: level,
          url: `https://${level}.nic.in/notice.pdf`,
        }),
      ],
      now,
    );
    expect(item.jurisdictionLevel).toBe(level);
    expect(item.geography).toBe('Maharashtra (statewide)');
    expect(item.ruleVersion).toBe('GR-2026-01');
  }
  expect(officialSourceUrl('https://portal.gov.in/doc.pdf')).toBe(
    'https://portal.gov.in/doc.pdf',
  );
  expect(officialSourceUrl('http://portal.gov.in/doc.pdf')).toBe('');
  expect(officialSourceUrl('https://example.org/doc.pdf')).toBe('');
  expect(officialSourceUrl('https://user:pass@portal.gov.in/doc.pdf')).toBe('');
  expect(officialSourceUrl('https://portal.gov.in:8443/doc.pdf')).toBe('');
  for (const patch of [
    { jurisdictionLevel: 'international' },
    { geography: '   ' },
    { ruleVersion: '' },
    { url: 'https://example.org/fake.pdf' },
    { url: 'http://example.gov.in/insecure.pdf' },
  ]) {
    expect(() => catalogue([makeRegionalRecord(patch)], now)).toThrow();
  }
  // Legacy CBSE record without jurisdictionLevel/geography/ruleVersion stays valid.
  const legacy = { ...source };
  delete legacy.jurisdictionLevel;
  delete legacy.geography;
  delete legacy.ruleVersion;
  const [validated] = catalogue([legacy], now);
  expect(validated.jurisdictionLevel).toBe('central');
  expect(validated.ruleVersion).toBeNull();
});

it('computes freshness thresholds and tracks revision diffs across versions', () => {
  expect(freshnessStatus(source.checked, now)).toEqual({
    level: 'Recent',
    days: 0,
    stale: false,
  });
  expect(freshnessStatus(source.checked, now + 30 * 86400000).level).toBe(
    'Recent',
  );
  expect(freshnessStatus(source.checked, now + 31 * 86400000).level).toBe(
    'Review due',
  );
  expect(freshnessStatus(source.checked, now + 90 * 86400000).stale).toBe(
    false,
  );
  expect(freshnessStatus(source.checked, now + 91 * 86400000)).toEqual({
    level: 'Outdated',
    days: 91,
    stale: true,
  });
  expect(freshnessStatus('invalid', now).level).toBe('Unknown');
  expect(freshnessStatus(source.checked, now - 1000).level).toBe('Unknown');

  const v1 = makeRegionalRecord({ version: 1, checked: '2026-11-01T00:00:00Z' });
  const v2 = makeRegionalRecord({
    version: 2,
    status: 'conflicting',
    ruleVersion: 'GR-2026-01-A',
    checked: '2026-12-26T06:31:08Z',
  });
  const validated = catalogue([v1, v2], now);
  const diffs = compareVersions(validated, v1.id);
  expect(diffs).toEqual([
    {
      from: 1,
      to: 2,
      changes: ['status', 'last-verified date', 'rule version'],
    },
  ]);
  expect(compareVersions([validated[0]], v1.id)).toEqual([]);
});

it('handles guided jurisdiction checks, mismatch warnings, stages, checklist and privacy', async () => {
  vi.setSystemTime(now);
  render(<CircularReview />);
  await click('Review circulars');

  expect(
    screen.getByText(/Information and navigation aid only/i),
  ).toBeTruthy();
  expect(document.querySelector('input[type="file"]')).toBeNull();
  const links = screen.getAllByRole('link', {
    name: /Original English circular/i,
  });
  expect(links.length).toBeGreaterThanOrEqual(1);
  for (const link of links) {
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  }

  // Guided jurisdiction mismatch & unsure paths stay in memory only.
  fireEvent.change(
    screen.getByLabelText('Which authority issued your notice?'),
    { target: { value: 'local' } },
  );
  expect(screen.getByText(/Jurisdiction mismatch/i)).toBeTruthy();
  expect(screen.getByText(/ward or panchayat/i)).toBeTruthy();

  fireEvent.change(
    screen.getByLabelText('What stage are you at?'),
    { target: { value: 'escalate' } },
  );
  expect(screen.getByText(/share only public identifiers/i)).toBeTruthy();

  const firstCheck = screen.getAllByRole('checkbox')[0];
  fireEvent.click(firstCheck);
  expect(screen.getByText(/1 of 4 prepared/)).toBeTruthy();

  // Zero persistence for guided choices and no localStorage usage.
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);

  // Print view carries full provenance metadata.
  vi.spyOn(window, 'print').mockImplementation(() => {
    const printText = document.querySelector('.cr-print').textContent;
    expect(printText).toContain(source.authority);
    expect(printText).toContain(source.ruleVersion);
    expect(printText).toContain('Recent');
    expect(printText).toContain(source.url);
  });
  await click('Print review');
  expect(window.print).toHaveBeenCalledOnce();
});

it('suppresses links for unavailable/offline records, blocks matching, and exposes status explanations', async () => {
  vi.setSystemTime(now);
  const unavailable = { ...source, status: 'unavailable' };
  render(<CircularReview load={vi.fn().mockResolvedValue([unavailable])} />);
  await click('Review circulars');

  expect(screen.queryByRole('link', { name: /Original English/i })).toBeNull();
  expect(
    screen.getAllByText(/Official link currently unavailable/i).length,
  ).toBeGreaterThanOrEqual(1);
  expect(
    screen.getAllByText(new RegExp(STATUS_EXPLANATIONS.unavailable)).length,
  ).toBeGreaterThanOrEqual(1);
  const noteSelect = screen.getByLabelText('My note for audience');
  expect(
    [...noteSelect.options].map((option) => option.value),
  ).not.toContain('Meaning matches');

  // Allowlisted packet excludes personal/free-text fields.
  setCurrentActor({ role: 'admin' });
  const [validRecord] = catalogue([source], now);
  const packet = reviewPacket(validRecord, 'hi', [notes[2], notes[2], notes[2]]);
  expect(Object.keys(packet).sort()).toEqual([
    'authority',
    'choices',
    'created',
    'freshness',
    'geography',
    'id',
    'jurisdictionLevel',
    'lang',
    'lastVerified',
    'ruleVersion',
    'source',
    'status',
    'version',
  ]);
});

it('disables open button and announces loading state while fetching records', async () => {
  let resolveLoad;
  const pending = new Promise((resolve) => {
    resolveLoad = resolve;
  });
  render(<CircularReview load={() => pending} />);
  const openBtn = screen.getByRole('button', { name: 'Review circulars' });
  await act(async () => {
    fireEvent.click(openBtn);
  });
  expect(screen.getByText('Loading circulars…')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry' }).disabled).toBe(true);
  await act(async () => {
    resolveLoad(records);
  });
  expect(screen.getByLabelText('Circular and version')).toBeTruthy();
});
