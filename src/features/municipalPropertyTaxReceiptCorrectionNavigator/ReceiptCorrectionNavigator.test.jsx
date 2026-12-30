// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReceiptCorrectionNavigator from './ReceiptCorrectionNavigator.jsx';

describe('ReceiptCorrectionNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('completes the primary journey with keyboard tab navigation, official links, and redacted draft', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<ReceiptCorrectionNavigator />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to navigator content/i)).toBeTruthy();

    // Terminology decoder matches BBMP from "SAS"
    fireEvent.change(screen.getByLabelText(/Unsure which municipality term/i), {
      target: { value: 'SAS' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Use Bruhat Bengaluru Mahanagara Palike/i }));

    fireEvent.change(screen.getByLabelText(/Receipt or account discrepancy/i), {
      target: { value: 'payment_debited_no_receipt' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language description/i), {
      target: { value: 'Paid via UPI user@okicici with UTR 998877665544, still shows unpaid.' },
    });

    expect(screen.getByText(/Sensitive data warning/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Show correction steps & official links/i }));

    // Steps & official portal verification details visible
    expect(screen.getByRole('heading', { name: /Step 2: Plain-language steps & official sources/i })).toBeTruthy();
    const bbmpLink = screen.getByRole('link', { name: /Open BBMP Property Tax Portal/i });
    expect(bbmpLink.getAttribute('href')).toBe('https://bbmptax.karnataka.gov.in/');
    expect(bbmpLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);

    // Keyboard navigation across tabs
    const stepsTab = screen.getByRole('tab', { name: /2\. Steps & official portals/i });
    fireEvent.keyDown(stepsTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Step 3: Safe offline document checklist/i })).toBeTruthy();

    const firstDoc = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstDoc);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    const docsTab = screen.getByRole('tab', { name: /3\. Safe document checklist/i });
    fireEvent.keyDown(docsTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Step 4: Redacted correction request draft/i })).toBeTruthy();

    const draftText = screen.getByTestId('mtrc-draft-output').textContent;
    expect(draftText).toContain('Bruhat Bengaluru Mahanagara Palike');
    expect(draftText).not.toContain('user@okicici');
    expect(draftText).not.toContain('998877665544');
    expect(draftText).toContain('No outcome or refund is guaranteed');
    expect(screen.getByText(/Outcomes, refunds, and timelines are not guaranteed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Copy redacted draft/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(screen.getAllByText(/copied to clipboard/i).length).toBeGreaterThan(0);
  });

  it('shows inline validation errors when submitting without required selections', () => {
    render(<ReceiptCorrectionNavigator />);
    fireEvent.click(screen.getByRole('button', { name: /Show correction steps & official links/i }));
    expect(screen.getByText(/Select your municipality/i)).toBeTruthy();
    expect(screen.getByText(/Select the receipt or account discrepancy/i)).toBeTruthy();
  });

  it('surfaces stale warnings for PMC, unavailable link notice for Other, and clipboard failure fallback', async () => {
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    render(<ReceiptCorrectionNavigator />);
    fireEvent.change(screen.getByLabelText(/Municipality \/ local body/i), { target: { value: 'pmc' } });
    fireEvent.change(screen.getByLabelText(/Receipt or account discrepancy/i), {
      target: { value: 'wrong_property_account' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Show correction steps & official links/i }));

    expect(screen.getByText(/Outdated \(/i)).toBeTruthy();
    expect(screen.getByText(/Verification needed:/i)).toBeTruthy();
    expect(screen.getByText(/Official link unavailable/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /1\. Find authority & issue/i }));
    fireEvent.change(screen.getByLabelText(/Municipality \/ local body/i), { target: { value: 'other' } });
    fireEvent.click(screen.getByRole('button', { name: /Show correction steps & official links/i }));
    expect(screen.getByText(/not in the pre-verified directory/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Correction draft/i }));
    fireEvent.click(screen.getByRole('button', { name: /Copy redacted draft/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Could not copy automatically/i).length).toBeGreaterThan(0);
    });
  });
});
