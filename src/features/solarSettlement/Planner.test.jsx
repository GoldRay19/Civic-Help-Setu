// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Guide from '../../pages/RooftopSolarNetMeteringGuidePage';
import route from '../../learn/routes/rooftop-solar-planner';
import Planner from './Planner.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function openPlanner() {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-26T10:00:00Z'));
  render(<Planner />);
}
const change = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });

it('links the existing guide to the lazy planner', async () => {
  render(<MemoryRouter><Guide /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /first solar bill/ }).getAttribute('href')).toBe('/learn/' + route[0].path);
  expect((await route[0].load()).default).toBe(Planner);
});

it('keeps checklist progress scoped to the utility and clears readings on a switch', () => {
  openPlanner();
  change(/State and DISCOM/, 'brpl');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Application' }));
  change('Solar generation', '100');
  expect(screen.getByText('1 of 8 steps reviewed')).toBeTruthy();
  change(/State and DISCOM/, 'msedcl');
  expect(screen.getByText('0 of 7 steps reviewed')).toBeTruthy();
  expect(screen.getByLabelText('Solar generation').value).toBe('');
  change(/Application position/, 'earlier');
  expect(screen.getByText(/Earlier approval/)).toBeTruthy();
});

it('prints accessible labels, dated references, review marks and entered figures', () => {
  openPlanner();
  change(/State and DISCOM/, 'brpl');
  change('Solar generation', '100');
  change('Home consumption', '125');
  change('Measured export (kWh)', '0');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Commissioning' }));
  expect(screen.getByText(/Calculated grid import/).textContent).toContain('25 kWh');
  expect(screen.getByText('100 kWh').className).toContain('ssp-print');
  expect(screen.getByText('[x]')).toBeTruthy();
  expect(screen.getAllByRole('link').some(link => link.href.includes('derc.gov.in'))).toBe(true);
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: /Print checklist/ }));
  expect(print).toHaveBeenCalledOnce();
});

it('discloses unknown rules and missing tariffs, with no credential or upload inputs', () => {
  openPlanner();
  change(/State and DISCOM/, 'other');
  expect(screen.getByText(/Local rules unavailable/)).toBeTruthy();
  change('Worksheet model', 'gross');
  expect(screen.getByText(/No tariff entered/)).toBeTruthy();
  expect(document.querySelector('input[type=password], input[type=file]')).toBeNull();
});
