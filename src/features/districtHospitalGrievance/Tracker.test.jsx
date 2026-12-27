// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Catalogue from '../../pages/NSOC26GuideCatalogue.jsx';
import Tracker from './Tracker.jsx';
import { directory } from './routes.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const field = name => screen.getByLabelText(name);
const button = name => screen.getByRole('button', { name });
const click = name => fireEvent.click(button(name));
const change = (name, value) => fireEvent.change(field(name), { target: { value } });

function start(area) {
  change('District and hospital', area);
  change('Administrative concern', 'BILLING_DISPUTE');
  click('Prepare enquiry');
}

function addEvent(type) {
  change('Event type', type);
  change('Event date', '2024-02-29');
  change('Office involved', 'Hospital office');
  if (type === 'receipt') change('Acknowledged contact', 'E1');
  if (type === 'notice') change('Notice type', 'Correction requested');
  click('Add event');
}

it('opens from catalogue search and follows a request through to the reviewed checklist by keyboard', async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={['/nsoc26-guides']}>
    <Routes>
      <Route path="/nsoc26-guides" element={<Catalogue/>}/>
      <Route path="/nsoc26-guides/:issueId" element={<Catalogue/>}/>
    </Routes>
  </MemoryRouter>);
  change('Find a guide', 'District Public Hospital Patient Grievance');
  await user.click(screen.getByRole('link', { name: /District Public Hospital Patient Grievance/ }));
  await screen.findByLabelText('District and hospital');
  start('satara');
  expect(screen.getByRole('link', { name: 'Grievance Redressal' }).getAttribute('href')).toBe(directory.nhm.url);
  expect(screen.getAllByText(/Last verified 2026-12-26/)).toHaveLength(3);
  button('Response history').focus();
  await user.keyboard('{Enter}');
  expect(document.activeElement.textContent).toBe('Response history');
  expect(screen.getByText(/No events recorded. You can/)).toBeTruthy();
  addEvent('sent');
  addEvent('receipt');
  addEvent('notice');
  const history = screen.getByRole('list', { name: 'User-entered status history' });
  expect(history.textContent).toContain('For E1');
  expect(history.textContent).toContain('Correction requested');
  change(/Search history/, 'no matches');
  expect(screen.getByText(/No matching events/)).toBeTruthy();
  change(/Search history/, 'Hospital office');
  expect(history.children.length).toBe(3);
  click('Checklist and enquiry');
  const download = button(/Download text/);
  expect(download.disabled).toBe(true);
  await user.click(field(/I reviewed/));
  expect(download.disabled).toBe(false);
  await user.click(field(/Notice and any clarification/));
  expect(download.disabled).toBe(true);
  expect(screen.getByText(/\[x\] Notice and any clarification/)).toBeTruthy();
});

it('displays source flags in the export, supports local correction and clears flags with the record', () => {
  render(<Tracker/>);
  start('kannur');
  const page = screen.getByRole('link', { name: /Help · Chief Minister/ });
  expect(page.getAttribute('href')).toBe(directory.kerala.url);
  fireEvent.click(field(/Unavailable or disputed · Help/));
  expect(screen.getByText(/You marked this page/)).toBeTruthy();
  expect(screen.queryByText(directory.kerala.guidance)).toBeNull();
  click('Checklist and enquiry');
  expect(screen.getByText(/You marked this page/)).toBeTruthy();
  click('Official routes');
  fireEvent.click(field(/Unavailable or disputed · Help/));
  expect(screen.queryByText(/You marked this page/)).toBeNull();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  click('Clear record and start over');
  expect(field('District and hospital').value).toBe('');
  expect(document.activeElement.textContent).toBe('Choose a hospital and concern');
});

it('keeps notes separate and private, rejects identifiers and retains the checklist offline', () => {
  const write = vi.spyOn(Storage.prototype, 'setItem');
  render(<Tracker/>);
  start('other');
  expect(screen.getByText(/No verified local reporting route/)).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByText(/Offline/)).toBeTruthy();
  click('Private notes');
  change('Entry type', 'Community observation');
  change(/Reminder without/, 'UHID:12345678');
  click('Add private entry');
  expect(screen.getByRole('alert').textContent).toContain('without numbers');
  change(/Reminder without/, 'Example observation');
  click('Add private entry');
  expect(screen.getByText('Community observation · unverified')).toBeTruthy();
  click('Checklist and enquiry');
  expect(screen.queryByText(/Example observation/)).toBeNull();
  expect(screen.getByText(/No verified local route/)).toBeTruthy();
  click('Private notes');
  click('Delete Community observation 1');
  expect(screen.getByText('No private entries yet.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});

it('offers a copy fallback if downloading fails', () => {
  render(<Tracker/>);
  start('other');
  click('Checklist and enquiry');
  fireEvent.click(field(/I reviewed/));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => { throw new Error('Blocked'); });
  click(/Download text/);
  expect(screen.getByRole('alert').textContent).toContain('Copy the reviewed preview');
  expect(screen.getByText(/Draft enquiry for the responsible office/)).toBeTruthy();
});
