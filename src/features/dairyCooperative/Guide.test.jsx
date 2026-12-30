// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/dairy-cooperative-grievance-guide';
import Guide from './Guide';
import { checkSource, national, paymentStatus, states, todayInIndia } from './guideData';

beforeEach(() => vi.setSystemTime(new Date('2026-12-30T18:30:00Z')));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function open() {
  render(<MemoryRouter><Guide /></MemoryRouter>);
}
function choose(label, value) {
  fireEvent.change(screen.getByRole('combobox', { name: label }), { target: { value } });
}
const topic = /What do you need help/;

it('loads through Learn and starts with admission records and no assumed state', async () => {
  expect((await routes[0].load()).default).toBe(Guide);
  open();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Membership/);
  expect(screen.getByText(/No state portal has been verified/)).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /admission form/ })).toBeTruthy();
  expect(screen.queryByRole('link', { name: /grievance portal/ })).toBeNull();
});

it('uses the written date in India and distinguishes unknown, invalid, upcoming, due and late', () => {
  vi.setSystemTime(new Date('2026-12-30T18:29:59Z'));
  expect(todayInIndia()).toBe('2026-12-30');
  vi.setSystemTime(new Date('2026-12-30T18:30:00Z'));
  expect(todayInIndia()).toBe('2026-12-31');
  expect(paymentStatus('')).toMatch(/unknown/);
  expect(paymentStatus('2026-02-29')).toMatch(/Check the date/);
  expect(paymentStatus('2027-01-01')).toMatch(/not arrived/);
  expect(paymentStatus('2026-12-31')).toMatch(/today/);
  expect(paymentStatus('2026-12-30')).toMatch(/payment trace/);
});

it('helps trace delayed payment and clears the date when the state changes', () => {
  open();
  choose(topic, 'delayed');
  const label = /Scheduled payment date/;
  expect(screen.getByText(/Due date unknown/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText(label), { target: { value: '2026-12-25' } });
  expect(screen.getByText(/scheduled date has passed/)).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /Transfer reference/ })).toBeTruthy();
  choose('Society state', 'tamilNadu');
  expect(screen.getByLabelText(label).value).toBe('');
  expect(screen.getByText(/district milk producers/)).toBeTruthy();
  expect(screen.getByText(/Deputy Registrar/)).toBeTruthy();
});

it('routes quality disputes to the selected union and department without mixing states', () => {
  open();
  choose('Society state', 'kerala');
  choose(topic, 'quality');
  expect(screen.getByText(/retained sample/)).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /fat and SNF readings/ })).toBeTruthy();
  expect(screen.getByText(/district Quality Control Officer/)).toBeTruthy();
  expect(screen.getByText(/Malabar/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /public grievance portal/ }).href).toBe('https://cmo.kerala.gov.in/');
  choose('Society state', 'tamilNadu');
  expect(screen.queryByText(/Malabar/)).toBeNull();
  expect(screen.queryByRole('link', { name: /Kerala/ })).toBeNull();
  expect(screen.getByText(/district union’s quality team/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /CM Helpline portal/ }).href).toBe('https://cmhelpline.tnega.org/portal/en/home');
});

it('requests a register search for missing records without inferring admission', () => {
  open();
  choose(topic, 'missing');
  expect(screen.getByText(/supplier code alone cannot establish membership/i)).toBeTruthy();
  expect(screen.getByText(/written search result/)).toBeTruthy();
  const receipt = screen.getByRole('checkbox', { name: /Share receipt/ });
  fireEvent.click(receipt);
  expect(screen.getByRole('status').textContent).toBe('1 of 3 records ready');
  fireEvent.click(screen.getByRole('button', { name: 'Clear checklist' }));
  expect(receipt.checked).toBe(false);
  fireEvent.click(receipt);
  choose(topic, 'procurement');
  expect(screen.getByRole('status').textContent).toBe('0 of 3 records ready');
  expect(screen.getByRole('checkbox', { name: /reason for any rejection/ })).toBeTruthy();
});

it('explains statement reconciliation and requests itemised deductions', () => {
  open();
  choose(topic, 'statement');
  expect(screen.getByText(/compare the net amount/)).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: /Deduction authorisations/ })).toBeTruthy();
  expect(screen.getByText(/corrected statement/)).toBeTruthy();
});

it('checks every source and flags expired, invalid or unavailable references', () => {
  const sources = [...national, ...Object.values(states).flatMap(state => state.sources)];
  for (const item of sources) expect(checkSource(item)).toEqual({ url: item.url, warning: '' });
  const item = national[0];
  expect(checkSource(item, '2027-06-28').warning).toBe('');
  expect(checkSource(item, '2027-06-29').warning).toMatch(/overdue/);
  for (const change of [
    { checked: '2027-01-01' }, { checked: '2026-02-30' }, { checked: null },
    { url: null }, { url: 'https://www.nddb.coop.example.org/' }, { url: 'http://milma.com/' },
  ]) {
    expect(checkSource({ ...item, ...change }).url).toBe('');
  }
});
