// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import IrrigationCanalScheduleVerificationHub from './IrrigationCanalScheduleVerificationHub.jsx';
import { clearAllHubStorage } from './storage.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <IrrigationCanalScheduleVerificationHub {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearAllHubStorage();
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  clearAllHubStorage();
});

describe('IrrigationCanalScheduleVerificationHub UI', () => {
  it('renders loading and recoverable error states', async () => {
    const user = userEvent.setup();
    renderHub({ initialLoadState: 'loading' });
    expect(screen.getByRole('status').textContent).toMatch(/Loading Irrigation Verification Hub/i);

    cleanup();
    renderHub({ initialLoadState: 'error' });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to initialize/i);
    await user.click(screen.getByRole('button', { name: /Reload Hub/i }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Irrigation Canal Schedule & Water-Release Notice Verification Hub/i,
      }),
    ).toBeTruthy();
  });

  it('shows non-government disclaimer, fallback warning for Other State/UT, and conflict alert for Kukadi', async () => {
    const user = userEvent.setup();
    renderHub();

    expect(screen.getByText(/Unofficial verification aid/i)).toBeTruthy();
    expect(screen.getByText(/5-Stage Verification Workflow/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Jurisdiction Framework/i), 'OTHER');
    expect(screen.getByText(/no verified rule summary/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Jurisdiction Framework/i), 'MH');
    await user.selectOptions(
      screen.getByLabelText(/Canal System \(Illustrative Reference\)/i),
      'mh-kukadi-rabi',
    );
    expect(screen.getByText(/Conflicting official notices exist/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Inspect All Notices & Conflicts/i }));
    expect(
      screen.getByRole('heading', { name: /Active Conflicting Official Notices/i }),
    ).toBeTruthy();
    expect(screen.getByText(/1100 cusecs vs 650 cusecs/i)).toBeTruthy();
  });

  it('handles search empty state and Reset Filters recovery', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /2\. Notices & Conflicts/i }));
    const search = screen.getByLabelText(/Search reference, title, or office/i);
    await user.type(search, 'zzznonexistentcanal999');

    expect(screen.getByText(/No matching official reference notices/i)).toBeTruthy();
    const resetButtons = screen.getAllByRole('button', { name: /Reset Filters/i });
    await user.click(resetButtons[resetButtons.length - 1]);
    expect(screen.getByText(/Rabi First Rotation Programme \(Amended Notice v2\)/i)).toBeTruthy();
  });

  it('tracks checklist progress, auto-redacts PII reminders, and previews CSV/JSON', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /3\. Checklist & Export/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    // checkboxes[0] is compact print layout, remaining are checklist items
    await user.click(checkboxes[1]);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    await user.type(
      screen.getByLabelText(/Reminder note/i),
      'Owner: Sample Person phone 9876543210 confirm turn hours',
    );
    await user.click(screen.getByRole('button', { name: /Save Local Reminder/i }));
    expect(screen.getByText(/\[REDACTED-NAME\]/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Preview Formula-Safe CSV/i }));
    expect(screen.getByLabelText(/CSV export preview/i).textContent).toContain('official_reference_notice');

    await user.click(screen.getByRole('button', { name: /Preview Segregated JSON/i }));
    expect(screen.getByLabelText(/JSON export preview/i).textContent).toContain('unverifiedCommunityReports');
  });

  it('rejects non-official URLs and saves allowlisted HTTPS correction drafts', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /4\. Sources & Freshness/i }));
    await user.type(
      screen.getByLabelText(/Official HTTPS URL/i),
      'https://example.com/fake-notice',
    );
    await user.type(
      screen.getByLabelText(/Discrepancy Summary/i),
      'Broken link found while checking portal bulletin.',
    );
    await user.click(screen.getByRole('button', { name: /Save Local Correction Draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Only official HTTPS/i);

    const urlInput = screen.getByLabelText(/Official HTTPS URL/i);
    await user.clear(urlInput);
    await user.type(urlInput, 'https://wrd.maharashtra.gov.in/updated-order');
    await user.click(screen.getByRole('button', { name: /Save Local Correction Draft/i }));
    expect(screen.getByText(/Local Draft · Not Official/i)).toBeTruthy();
  });

  it('keeps unverified community observations strictly separated from official counts', async () => {
    const user = userEvent.setup();
    renderHub();

    const officialBefore = screen.getByTestId('icsvh-official-count').textContent;
    expect(screen.getByTestId('icsvh-community-count').textContent).toContain('0');

    await user.click(screen.getByRole('tab', { name: /5\. Community Reports/i }));
    await user.type(
      screen.getByLabelText(/Neutral Field Observation/i),
      'No water reached tail distributary; phone 9876543210 reported locally.',
    );
    await user.click(screen.getByRole('button', { name: /Save Unverified Community Report/i }));

    expect(screen.getByTestId('icsvh-official-count').textContent).toBe(officialBefore);
    expect(screen.getByTestId('icsvh-community-count').textContent).toContain('1');
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();
    expect(screen.getByText(/Official fact:/i).parentElement.textContent).toMatch(
      /Official fact:\s*No/i,
    );
  });

  it('supports keyboard tablist navigation, Hindi toggle, safe tel: links, and Clear Local Data', async () => {
    const user = userEvent.setup();
    renderHub();

    const firstTab = screen.getByRole('tab', { name: /1\. Verify Workflow/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /2\. Notices & Conflicts/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /6\. Authorities & Glossary/i }).getAttribute('aria-selected')).toBe('true');
    const emergencyLink = screen.getByRole('link', { name: '112' });
    expect(emergencyLink.getAttribute('href')).toBe('tel:112');

    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(
      within(screen.getByRole('tablist')).getByRole('tab', { name: /सत्यापन कार्यप्रवाह/i }),
    ).toBeTruthy();
    expect(screen.getByText(/हिंदी इंटरफ़ेस अनुवाद अनौपचारिक/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /स्थानीय डेटा हटाएँ/i }));
    expect(screen.getByLabelText(/Language/i).value).toBe('en');
  });
});
