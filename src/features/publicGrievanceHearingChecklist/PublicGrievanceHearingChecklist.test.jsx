// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PublicGrievanceHearingChecklist from './PublicGrievanceHearingChecklist.jsx';
import { STORAGE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PublicGrievanceHearingChecklist UI', () => {
  it('completes the primary user journey from jurisdiction setup through printable output', async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    render(<PublicGrievanceHearingChecklist />);

    // Non-guarantee disclaimer and official Central sources with outdated caveat are visible
    expect(screen.getByText(/No outcome is guaranteed/i)).toBeTruthy();
    expect(screen.getAllByText(/https:\/\/pgportal\.gov\.in\//).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Outdated \/ Superseded/i).length).toBeGreaterThan(0);

    // Switch to Bihar and verify authoritative URL and last-verified date
    await user.selectOptions(screen.getByLabelText(/^Jurisdiction$/i), 'bihar');
    expect(screen.getAllByText(/https:\/\/lokshikayat\.bihar\.gov\.in\//).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2026-12-30/).length).toBeGreaterThan(0);

    await user.type(screen.getByLabelText(/Office or authority name/i), 'District PGRO Cell');
    await user.type(screen.getByLabelText(/Hearing date/i), '2027-01-18');

    // Step 2: add two out-of-order chronology events and verify date sorting
    await user.click(screen.getByRole('tab', { name: /2\. Chronology/i }));
    await user.type(screen.getByLabelText(/Event date/i), '2026-12-05');
    await user.type(screen.getByLabelText(/What happened on this date/i), 'Second reminder filed.');
    await user.click(screen.getByRole('button', { name: /Add chronology event/i }));

    await user.type(screen.getByLabelText(/Event date/i), '2026-11-01');
    await user.type(screen.getByLabelText(/What happened on this date/i), 'First written complaint.');
    await user.click(screen.getByRole('button', { name: /Add chronology event/i }));

    const chronologyItems = screen.getByRole('heading', { name: /Your sorted timeline \(2\)/i })
      .nextElementSibling;
    const textContent = chronologyItems.textContent;
    expect(textContent.indexOf('2026-11-01')).toBeLessThan(textContent.indexOf('2026-12-05'));

    // Step 3: add valid masked reference hint
    await user.click(screen.getByRole('tab', { name: /3\. References/i }));
    await user.type(screen.getByLabelText(/Masked number or hint/i), 'Diary 114/2026');
    await user.click(screen.getByRole('button', { name: /Add reference hint/i }));
    expect(screen.getAllByText(/Diary 114\/2026/).length).toBeGreaterThan(0);

    // Step 4: tick a preset record and add a custom record
    await user.click(screen.getByRole('tab', { name: /4\. Supporting Records/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    await user.type(screen.getByLabelText(/Record description/i), 'Water meter photo printout');
    await user.click(screen.getByRole('button', { name: /Add supporting record/i }));
    expect(screen.getAllByText(/Water meter photo printout/).length).toBeGreaterThan(0);

    // Step 5: add a custom question
    await user.click(screen.getByRole('tab', { name: /5\. Questions/i }));
    await user.type(
      screen.getByLabelText(/Question text/i),
      'Will the inspection report copy be provided?',
    );
    await user.click(screen.getByRole('button', { name: /Add question/i }));
    expect(screen.getAllByText(/Will the inspection report copy be provided\?/).length).toBeGreaterThan(0);

    // Step 6: Review & Print
    await user.click(screen.getByRole('tab', { name: /6\. Review & Print/i }));
    const packet = screen.getByRole('article', { name: /Printable hearing preparation summary/i });
    expect(within(packet).getByText(/District PGRO Cell/)).toBeTruthy();
    expect(within(packet).getByText(/First written complaint\./)).toBeTruthy();
    expect(within(packet).getByText(/Diary 114\/2026/)).toBeTruthy();
    expect(within(packet).getByText(/Water meter photo printout/)).toBeTruthy();
    expect(within(packet).getByText(/does not guarantee officer attendance/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Print full checklist/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('supports keyboard arrow, Home, and End navigation on the section tablist', async () => {
    render(<PublicGrievanceHearingChecklist />);
    const firstTab = screen.getByRole('tab', { name: /1\. Setup & Sources/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Chronology/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /6\. Review & Print/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowLeft' });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows honest unavailable guidance for unlisted jurisdictions and validates URLs', async () => {
    const user = userEvent.setup();
    render(<PublicGrievanceHearingChecklist />);

    await user.selectOptions(screen.getByLabelText(/^Jurisdiction$/i), 'other_unavailable');
    expect(screen.getByText(/Unavailable in this catalog/i)).toBeTruthy();
    expect(screen.getByText(/will not guess local helplines/i)).toBeTruthy();

    const portalInput = screen.getByLabelText(/Official portal URL/i);
    await user.type(portalInput, 'http://insecure.gov.in');
    fireEvent.blur(portalInput);
    expect(screen.getByRole('alert').textContent).toMatch(/https:\/\//i);
  });

  it('rejects sensitive data, handles missing consent, storage failure, print failure, offline mode, and download', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:mock-checklist');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });

    render(<PublicGrievanceHearingChecklist initialOffline />);
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    // Sensitive data rejected when adding reference hint
    await user.click(screen.getByRole('tab', { name: /3\. References/i }));
    await user.type(screen.getByLabelText(/Masked number or hint/i), '1234 5678 9012');
    await user.click(screen.getByRole('button', { name: /Add reference hint/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/12-digit ID/i);

    // Review & Print: save without consent fails
    await user.click(screen.getByRole('tab', { name: /6\. Review & Print/i }));
    await user.click(screen.getByRole('button', { name: /Save draft locally/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/permission box/i);

    // Quota failure on opt-in save
    await user.click(screen.getByRole('checkbox', { name: /Save this draft only in this browser/i }));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    await user.click(screen.getByRole('button', { name: /Save draft locally/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Could not save to browser storage/i);

    // Print failure handled gracefully
    vi.spyOn(window, 'print').mockImplementation(() => {
      throw new Error('Print blocked');
    });
    await user.click(screen.getByRole('button', { name: /Print full checklist/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Could not open the print dialog/i);

    // Plain-text download triggers blob creation
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await user.click(screen.getByRole('button', { name: /Download plain-text/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Two-step clear resets checklist
    await user.click(screen.getByRole('button', { name: /Clear checklist/i }));
    await user.click(screen.getByRole('button', { name: /Confirm clear all/i }));
    const statuses = screen.getAllByRole('status').map((el) => el.textContent).join(' ');
    expect(statuses).toMatch(/cleared/i);

    vi.unstubAllGlobals();
  });

  it('recovers gracefully from corrupt localStorage data', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt');
    render(<PublicGrievanceHearingChecklist />);
    expect(screen.getByRole('status').textContent).toMatch(/could not be read/i);
  });
});
