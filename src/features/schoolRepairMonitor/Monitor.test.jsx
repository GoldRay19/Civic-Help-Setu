// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../../pages/NSOC26GuideCatalogue.jsx';
import Monitor from './Monitor.jsx';
import { directory } from './sources.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const button = name => screen.getByRole('button', { name });
const field = name => screen.getByLabelText(name);
const change = (name, value) => fireEvent.change(field(name), { target: { value } });

function start(area) {
  change('School alias', 'Example School');
  change('School authority', area);
  change('Facility to follow up', 'classrooms');
  fireEvent.click(button('Start record'));
}

it('opens from catalogue search, follows an enquiry by keyboard and gates the export', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/nsoc26-guides']}>
    <Routes>
      <Route path="/nsoc26-guides" element={<NSOC26GuideCatalogue/>}/>
      <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue/>}/>
    </Routes>
  </MemoryRouter>);
  change('Find a guide', 'School Infrastructure Safety Disclosure');
  await user.click(screen.getByRole('link', { name: /School Infrastructure Safety Disclosure/ }));
  await screen.findByLabelText('School alias');
  start('delhi');
  expect(screen.getByRole('link', { name: /Routine School Inspection/ }).getAttribute('href')).toBe(directory.inspection.url);
  button('Repair history').focus();
  await user.keyboard('{Enter}');
  expect(document.activeElement.textContent).toBe('Repair history');
  expect(screen.getByText(/No updates yet/)).toBeTruthy();
  const log = type => {
    change('Event', type);
    change('Event date', '2024-02-29');
    change('Office involved', 'School office');
    if (type === 'receipt') change('Acknowledged request', 'E1');
    fireEvent.click(button('Add update'));
  };
  log('request');
  log('receipt');
  expect(screen.getByRole('list', { name: 'updates' }).textContent).toContain('For E1');
  change('Search updates', 'unmatched');
  expect(screen.getByText(/No matching entries/)).toBeTruthy();
  await user.click(button('Enquiry and checklist'));
  const download = button(/Download enquiry/);
  expect(download.disabled).toBe(true);
  await user.click(field(/I checked/));
  expect(download.disabled).toBe(false);
  await user.click(field(/Confirm the school/));
  expect(download.disabled).toBe(true);
  expect(screen.getByText(/\[x\] Confirm the school/)).toBeTruthy();
});

it('keeps the reviewed preview available when the browser blocks downloads', () => {
  render(<Monitor/>);
  start('unknown');
  fireEvent.click(button('Enquiry and checklist'));
  fireEvent.click(field(/I checked/));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => { throw new Error('Blocked'); });
  fireEvent.click(button(/Download enquiry/));
  expect(screen.getByRole('alert').textContent).toContain('Copy the reviewed preview');
  expect(screen.getByText(/Regarding Example School/)).toBeTruthy();
});

it('handles unsupported authorities, offline hints, private observations and deletion', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  render(<Monitor/>);
  change('School alias', '1234 5678 9000');
  change('School authority', 'unknown');
  change('Facility to follow up', 'sanitation');
  fireEvent.click(button('Start record'));
  expect(screen.getByRole('alert').textContent).toContain('Remove personal details');
  start('unknown');
  expect(screen.getByText(/Local reporting route unavailable/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Grievance/ })).toBeNull();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByText(/Offline/)).toBeTruthy();
  fireEvent.click(button('Private notes'));
  change('Source of note', 'Community observation');
  change('Observation date', '2025-02-20');
  change(/Brief description/, 'Example observation');
  fireEvent.click(button('Add note'));
  expect(screen.getByText(/Unverified.*Example observation/)).toBeTruthy();
  fireEvent.click(button('Enquiry and checklist'));
  expect(screen.queryByText(/Example observation/)).toBeNull();
  fireEvent.click(button('Private notes'));
  fireEvent.click(button('Delete note 1'));
  expect(screen.getByText('No private notes.')).toBeTruthy();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  fireEvent.click(button('Clear private record'));
  expect(field('School alias').value).toBe('');
  expect(write).not.toHaveBeenCalled();
});

it('flags a stale public reference and links the notice to an inspection entry', () => {
  render(<Monitor/>);
  start('maharashtra');
  expect(screen.getByRole('link', { name: /Aaple Sarkar/ }).getAttribute('href')).toBe(directory.grievance.url);
  fireEvent.click(button('Notices'));
  change('Document category', 'Inspection report');
  change('Source availability', 'Unavailable');
  change('Public document title', 'Sample inspection');
  change('Issuing office', 'Example school office');
  change(/Last checked/, '2020-01-01');
  fireEvent.click(button('Add notice'));
  expect(screen.getByText(/Stale source/)).toBeTruthy();
  fireEvent.click(button('Repair history'));
  change('Event', 'inspection');
  change('Event date', '2025-03-15');
  change('Office involved', 'Education office');
  change(/Linked notice/, 'N1');
  fireEvent.click(button('Add update'));
  expect(screen.getByRole('list', { name: 'updates' }).textContent).toContain('Education office · N1');
});
