// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WorkplaceAccommodation from './WorkplaceAccommodation';
import { addEvent, chronology, draft, law, stages } from './guide';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = () => render(<MemoryRouter><WorkplaceAccommodation /></MemoryRouter>);
const entry = { date: '2024-02-29', stage: 'Request', record: 'Request copy' };
const today = '2024-03-01';

it.each([{ date: '2023-02-29' }, { date: '2024-03-02' }, { date: '' }, { stage: 'constructor' }, { record: 'personal notes' }])('rejects invalid chronology %j', fields => {
  expect(() => addEvent([], { ...entry, ...fields }, today)).toThrow();
});

it('sorts, drops extra data and prevents duplicates', () => {
  const events = addEvent([{ ...entry, date: today }], { ...entry, private: 'secret' }, today);
  expect(chronology(events)).toBe('Private chronology • user recorded, unverified\n2024-02-29 | Request | Request copy\n2024-03-01 | Request | Request copy');
  expect(() => addEvent(events, entry, today)).toThrow(/already/);
});

it('offers six distinct stage templates and a human clarification route', () => {
  expect(new Set(Object.keys(stages).map(stage => draft(stage, 'Braille', false))).size).toBe(6);
  mount();
  expect(screen.getByRole('link', { name: /Rights of Persons/ }).getAttribute('href')).toBe(law.url);
  fireEvent.change(screen.getByLabelText('Employment context'), { target: { value: 'State government' } });
  expect(screen.getByText(/applicable state service rules/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Communication preference'), { target: { value: 'Braille' } });
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('alert').textContent).toContain('Human review');
  expect(screen.getByText(/Please review/).textContent).toContain('using Braille');
  expect(screen.queryByLabelText('Planning step')).toBeNull();
});

it('allows removal and forgets events after navigation without browser storage', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  const view = mount();
  const add = () => {
    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: entry.date } });
    fireEvent.click(screen.getByText('Add event'));
  };
  add();
  fireEvent.click(screen.getByRole('button', { name: /Remove 2024/ }));
  expect(screen.getByText(/Download chronology/).disabled).toBe(true);
  add();
  expect(screen.getByText(/Download chronology/).disabled).toBe(false);
  view.unmount();
  mount();
  expect(screen.getByText('No events recorded.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});
