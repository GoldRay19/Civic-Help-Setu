// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../../pages/NSOC26GuideCatalogue';
import Navigator from './Navigator';

afterEach(cleanup);
const button = name => screen.getByRole('button', { name });
const fill = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
function start(state = 'Kerala') {
  fill('Workplace jurisdiction', state);
  fill('Topic', 'contribution');
  fill('Situation', 'Records disagree');
  fireEvent.click(button('Prepare my enquiry'));
}

describe('Labour welfare guide', () => {
  it('opens through the guide route, filters sources and supports keyboard navigation', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/nsoc26-guides/5440']}><Routes>
      <Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} />
    </Routes></MemoryRouter>);
    await screen.findByLabelText('Topic');
    start();
    expect(screen.getByRole('note').textContent).toMatch(/rates.*disagree/);
    expect(screen.getByRole('link', { name: 'Frequently asked questions' }).href).toContain('labourwelfarefund.in/faq');
    fill('Search official sources', 'unlisted office');
    expect(screen.getByText(/No matching sources/)).toBeTruthy();
    button('History and notes').focus();
    await user.keyboard('{Enter}');
    expect(document.activeElement.getAttribute('aria-label')).toBe('History and notes');
    expect(screen.getByText(/No updates yet/)).toBeTruthy();
  });

  it('tracks correspondence, validates notes, protects downloads and clears the page', () => {
    render(<Navigator />);
    start('Goa');
    expect(screen.getByRole('link', { name: 'About Welfare Board' }).href).toContain('labour.goa.gov.in');
    fireEvent.click(button('History and notes'));
    for (const event of ['sent', 'receipt']) {
      fill('Event', event);
      fill('Office involved', 'Board office');
      fill('Event date', '2025-03-23');
      fireEvent.click(button('Record update'));
    }
    expect(screen.getByRole('list', { name: 'User-recorded updates' }).children).toHaveLength(2);
    fill('Note type', 'Community observation');
    fill('Short note', 'OTP 123456');
    fireEvent.click(button('Add note'));
    expect(screen.getByRole('alert').textContent).toMatch(/credentials/);
    fill('Short note', 'Rumour excluded');
    fireEvent.click(button('Add note'));
    expect(screen.getByText(/Community observation · Unverified/)).toBeTruthy();
    fireEvent.click(button('Checklist and enquiry'));
    expect(screen.queryByText(/Rumour excluded/)).toBeNull();
    const download = button('Download enquiry and checklist');
    expect(download.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I have reviewed/));
    expect(download.disabled).toBe(false);
    fireEvent.click(screen.getByLabelText(/Employer remittance/));
    expect(download.disabled).toBe(true);
    fireEvent.click(button('Clear and start again'));
    fireEvent.click(button('Confirm clear'));
    expect(screen.getByLabelText('Topic').value).toBe('');
  });

  it('does not suggest a board for an ambiguous workplace and warns offline', () => {
    render(<Navigator />);
    start('Jurisdiction unclear');
    expect(screen.getByText(/No confirmed route/)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    try {
      fireEvent(window, new Event('offline'));
      expect(screen.getByText(/Offline/)).toBeTruthy();
    } finally {
      delete window.navigator.onLine;
    }
  });
});
