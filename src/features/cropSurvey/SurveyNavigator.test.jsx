// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { render, cleanup, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SurveyNavigator from './SurveyNavigator';
import Workspace from '../../pages/CropInsuranceClaimWorkspace';
import * as rules from './rules';
import {
  parse,
  warning,
  day,
  windowText,
  timestamp,
  addContact,
  missingSurvey,
} from './model';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const { records, national } = parse(rules);
const base = rules.default[0];
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
it('uses a 72 hour India time boundary across leap day', () => {
  const start = '2024-02-28T17:30';
  expect(day('2023-02-29')).toBe(false);
  const end = timestamp('2024-03-02T17:30');
  expect(windowText(start, 72, end)).toContain('Report immediately');
  expect(windowText(start, 72, end + 1)).toContain('elapsed');
  expect(windowText('bad', 72, end)).toContain('valid past');
});
it('rejects cross-jurisdiction URLs and duplicates, flags conflicting dates and stale rules', () => {
  for (const patch of [
    { url: national.url },
    { published: '2025-02-29' },
    { crops: [] },
  ])
    expect(() =>
      parse({ ...rules, default: [{ ...base, ...patch }] }),
    ).toThrow();
  expect(() => parse({ ...rules, default: [base, base] })).toThrow();
  expect(warning(records[0], national, '2027-04-01')).toContain('Stale');
  expect(
    warning(records[0], { ...national, verified: '2023-12-01' }, base.verified),
  ).toContain('Conflicting');
});
it('requires a reference for the latest survey acknowledgement', () => {
  const e = { stage: 'Loss reported', time: '2025-07-20T09:00', ref: '' };
  const a = addContact([], e);
  expect(missingSurvey(a)).toBeTruthy();
  expect(() => addContact(a, { ...e, ref: '12345' })).toThrow();
  expect(
    missingSurvey(
      addContact(a, { ...e, stage: 'Survey acknowledged', ref: 'A3' }),
    ),
  ).toBe(false);
});
it('uses the existing tab, flags incomplete evidence, excludes references and resets changed crops', async () => {
  vi.setSystemTime(new Date('2026-12-28T00:00:00Z'));
  render(
    <MemoryRouter>
      <Workspace />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Survey delay navigator'));
  await screen.findByLabelText('Scheme, state and season');
  change('Scheme, state and season', records[0].id);
  change('District', 'Ganjam');
  change('Notified crop', 'Maize');
  change('Loss category', 'Localised calamity');
  expect(screen.getByText(/5 outstanding/)).toBeTruthy();
  change('Contact time (India)', '2025-09-10T08:00');
  change(/Acknowledgement suffix/, 'AB12');
  fireEvent.click(screen.getByText('Add contact'));
  expect(
    screen.getByText(/Survey acknowledgement reference missing/, {
      selector: 'p',
    }),
  ).toBeTruthy();
  expect(document.querySelector('.survey-summary').textContent).not.toContain(
    'AB12',
  );
  change('Notified crop', 'Paddy');
  expect(screen.getByText(/No contacts recorded/)).toBeTruthy();
  change('Loss category', 'Post-harvest loss');
  expect(screen.getByText(/14 days after harvest/)).toBeTruthy();
  change('Scheme, state and season', records[1].id);
  expect(screen.queryByText('Maize')).toBeNull();
  expect(screen.getByLabelText('District').value).toBe('');
});
it('retries failed loading and keeps the superseded notice visible', async () => {
  vi.setSystemTime(new Date('2026-12-28T00:00:00Z'));
  const load = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValue({
      ...rules,
      default: [
        base,
        { ...base, status: 'corrected', version: 2, crops: ['Paddy'] },
      ],
    });
  render(<SurveyNavigator load={load} />);
  fireEvent.click(await screen.findByText('Retry'));
  await screen.findByLabelText('Scheme, state and season');
  change('Scheme, state and season', records[0].id);
  expect(screen.getByText('Superseded')).toBeTruthy();
  expect(screen.queryByText('Maize')).toBeNull();
});

it('requires review before copying and never shares private suffixes or exact times', async () => {
  vi.setSystemTime(new Date('2026-12-28T00:00:00Z'));
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  try {
    render(<SurveyNavigator />);
    await screen.findByLabelText('Scheme, state and season');
    change('Scheme, state and season', records[0].id);
    change('District', 'Mayurbhanj');
    change('Notified crop', 'Paddy');
    change('Loss category', 'Post-harvest loss');
    const button = screen.getByText('Copy summary');
    expect(button.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('I reviewed this summary'));
    change('Contact time (India)', '2025-10-01T10:12');
    change(/Acknowledgement suffix/, 'XY42');
    fireEvent.click(screen.getByText('Add contact'));
    expect(button.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText('I reviewed this summary'));
    fireEvent.click(button);
    expect(await screen.findByText(/Reviewed summary copied/)).toBeTruthy();
    const text = writeText.mock.calls[0][0];
    expect(text).toContain(base.url);
    expect(text).not.toMatch(/XY42|10:12|Mayurbhanj/);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('blocks the calculator when an amended source is unavailable', async () => {
  render(
    <SurveyNavigator
      load={async () => ({
        ...rules,
        default: [{ ...base, status: 'unavailable' }],
      })}
    />,
  );
  await screen.findByLabelText('Scheme, state and season');
  change('Scheme, state and season', records[0].id);
  expect(screen.getByRole('alert').textContent).toMatch(/unavailable/);
  expect(screen.queryByLabelText('Loss category')).toBeNull();
});
