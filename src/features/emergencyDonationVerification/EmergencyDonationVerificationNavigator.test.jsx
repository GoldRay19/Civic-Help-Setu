// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDonationVerificationNavigator from './EmergencyDonationVerificationNavigator.jsx';
import { clearLocalDraft } from './storage.js';

function renderNavigator() {
  return render(
    <MemoryRouter>
      <EmergencyDonationVerificationNavigator />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearLocalDraft();
});

afterEach(() => {
  cleanup();
});

describe('EmergencyDonationVerificationNavigator', () => {
  it('renders safety disclaimer, official sources, and stale/unavailable/conflicting scenarios', () => {
    renderNavigator();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Emergency Donation and Relief Fund Legitimacy Verification Navigator/i,
      }),
    ).toBeTruthy();
    const disclaimerText = screen.getByRole('note').textContent || '';
    expect(disclaimerText).toMatch(/does\s+not\s+collect payment credentials/i);
    expect(disclaimerText).toMatch(/does\s+not\s+accept or process donations/i);
    expect(disclaimerText).toMatch(/never\s+labels an organisation legitimate/i);
    expect(screen.getByText(/Prime Minister's National Relief Fund/i)).toBeTruthy();
    expect(screen.getByText(/Sample District Flood Relief Appeal/i)).toBeTruthy();
    expect(screen.getByText(/Sample Coastal Relief Drive/i)).toBeTruthy();
    expect(screen.getByText(/Sample Emergency Appeal Mirror/i)).toBeTruthy();
  });

  it('supports view state previews (loading, empty, error with retry, unavailable)', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('button', { name: 'Loading' }));
    expect(screen.getByText(/Loading relief fund references/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Empty' }));
    expect(screen.getByText(/No relief fund records available/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Unavailable Source' }));
    expect(screen.getByText(/Official Source Currently Unavailable/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Error' }));
    expect(screen.getByText(/Unable to refresh verification directory/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/Prime Minister's National Relief Fund/i)).toBeTruthy();
  });

  it('filters directory records and displays empty state when no match is found', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.type(screen.getByLabelText(/Search Institution or Portal/i), 'nonexistent-query-xyz');
    expect(screen.getByText(/No matching channels found/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('heading', { name: /Indian Red Cross Society/i })).toBeTruthy();
  });

  it('supports keyboard tab navigation and offline lookalike link testing', async () => {
    const user = userEvent.setup();
    renderNavigator();

    const firstTab = screen.getByRole('tab', { name: 'Channels & Sources' });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const lookalikeTab = screen.getByRole('tab', { name: 'Lookalike Link Check' });
    expect(lookalikeTab.getAttribute('aria-selected')).toBe('true');

    await user.click(screen.getByRole('button', { name: /Test: Subdomain spoof/i }));
    expect(screen.getByText(/High risk — possible lookalike or unsafe link/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Test: Listed official domain/i }));
    expect(
      screen.getByText(/Matches listed authoritative domain — still verify page directly/i),
    ).toBeTruthy();
  });

  it('flags changed payment details and forwarded appeals in the comparator tab', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: 'Changed Details Check' }));
    await user.type(screen.getByLabelText(/Received Institution/i), 'Fake Relief Trust');
    await user.type(screen.getByLabelText(/Published Payment Label/i), 'ALT-PAY-DEMO');
    await user.type(screen.getByLabelText(/Notification Date/i), '2025-05-01');
    await user.type(screen.getByLabelText(/Source URL Cited/i), 'https://pmnrf-gov-in.example');

    expect(
      screen.getByText(/Do not transfer funds — changed details, missing authority/i),
    ).toBeTruthy();
    expect(screen.getByText(/CHANGED_INSTITUTION|Institution name differs/i)).toBeTruthy();
  });

  it('evaluates forwarded-request red flags and displays official reporting channels', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: 'Forwards & Reporting' }));
    await user.click(
      screen.getByLabelText(/Arrived only as a forwarded WhatsApp/i),
    );
    expect(screen.getByText(/Stop — do not transfer money or share credentials/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://cybercrime.gov.in/' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'https://pgportal.gov.in/' })).toBeTruthy();
  });

  it('blocks saving payment credentials and redacts sensitive info in local prep drafts', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: 'Local Prep Sheet' }));
    await user.type(screen.getByLabelText(/Institution \/ Fund Name/i), 'Sample Relief Drive');
    await user.type(
      screen.getByLabelText(/Non-sensitive observation notes/i),
      'Asked for OTP 654321 and phone 9876543210',
    );
    await user.click(screen.getByRole('button', { name: /Save Redacted Local Draft/i }));

    expect(screen.getAllByText(/Remove sensitive payment credentials before saving/i).length).toBeGreaterThan(0);

    await user.clear(screen.getByLabelText(/Non-sensitive observation notes/i));
    await user.type(
      screen.getByLabelText(/Non-sensitive observation notes/i),
      'Seen in WhatsApp forward mentioning helper@example.org and IFSC SBIN0001234',
    );
    await user.click(screen.getByRole('button', { name: /Save Redacted Local Draft/i }));
    expect(screen.getByText(/Saved locally in this browser only after privacy redaction/i)).toBeTruthy();
    expect(screen.queryByText(/helper@example\.org/)).toBeNull();
    expect(screen.queryByText(/SBIN0001234/)).toBeNull();
  });
});
