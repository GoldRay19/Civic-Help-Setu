// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConsumerHelplineEvidenceOrganiser from './ConsumerHelplineEvidenceOrganiser.jsx';
import { STORAGE_KEY } from './engine.js';

describe('ConsumerHelplineEvidenceOrganiser UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders plain-language guidance, privacy warnings, single h1, and no sensitive credential inputs', () => {
    render(<ConsumerHelplineEvidenceOrganiser />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to evidence organiser/i)).toBeTruthy();
    expect(screen.getByText(/not a government portal/i)).toBeTruthy();
    expect(screen.getByText(/Do not enter sensitive payment credentials/i)).toBeTruthy();
    expect(document.querySelector('input[type="password"]')).toBeNull();
    expect(screen.getByRole('heading', { name: /Plain-language steps/i })).toBeTruthy();
  });

  it('supports keyboard tab navigation across sections', async () => {
    const user = userEvent.setup();
    render(<ConsumerHelplineEvidenceOrganiser />);

    const overviewTab = screen.getByRole('tab', { name: /Steps & Overview/i });
    overviewTab.focus();

    await user.keyboard('{ArrowRight}');
    const purchaseTab = screen.getByRole('tab', { name: /Purchase & Invoices/i });
    expect(purchaseTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(purchaseTab);

    await user.keyboard('{End}');
    const sourcesTab = screen.getByRole('tab', { name: /Official Sources/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(sourcesTab);

    await user.keyboard('{Home}');
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('runs the primary journey: validation, redaction, evidence & comms, summary export, and clear', async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    window.URL.createObjectURL = createObjectURL;
    window.URL.revokeObjectURL = revokeObjectURL;
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<ConsumerHelplineEvidenceOrganiser />);

    await user.click(screen.getByRole('tab', { name: /Purchase & Invoices/i }));

    // Trigger validation failure first
    await user.click(screen.getByRole('button', { name: /Save purchase details/i }));
    expect(screen.getByText(/Enter the seller, marketplace, or service provider name/i)).toBeTruthy();

    // Fill valid purchase with a sensitive card number that must be redacted
    await user.type(screen.getByLabelText(/Seller \/ service provider/i), 'Demo Appliances');
    await user.type(screen.getByLabelText(/Product or service/i), 'Water purifier');
    await user.type(screen.getByLabelText(/Purchase date/i), '2026-10-15');
    await user.type(screen.getByLabelText(/Amount paid in INR/i), '12999');
    await user.type(
      screen.getByLabelText(/What went wrong/i),
      'Stopped dispensing. Card 4111 2222 3333 4444',
    );
    await user.type(screen.getByLabelText(/Remedy \/ relief requested/i), 'Repair or refund');
    await user.click(screen.getByRole('button', { name: /Save purchase details/i }));

    expect(screen.getByText(/Sensitive details were redacted before saving/i)).toBeTruthy();
    const stored = window.localStorage.getItem(STORAGE_KEY) || '';
    expect(stored).not.toContain('4111 2222 3333 4444');
    expect(stored).toContain('[REDACTED_CARD]');

    // Add invoice evidence
    await user.type(screen.getByLabelText(/Document label/i), 'Tax invoice PDF');
    await user.click(screen.getByRole('button', { name: /Add evidence record/i }));
    expect(screen.getByText('Tax invoice PDF')).toBeTruthy();

    // Add communication record
    await user.click(screen.getByRole('tab', { name: /Communications/i }));
    await user.type(screen.getByLabelText(/^Date \*/i), '2026-11-02');
    await user.type(
      screen.getByLabelText(/Factual summary/i),
      'Emailed grievance desk; UPI user@oksbi noted',
    );
    await user.click(screen.getByRole('button', { name: /Add communication record/i }));
    expect(screen.getByText(/Sensitive details were redacted from this communication note/i)).toBeTruthy();

    // Summary & export
    await user.click(screen.getByRole('tab', { name: /Summary & Export/i }));
    const preview = screen.getByLabelText(/Generated complaint summary draft/i);
    expect(preview.textContent).toContain('Demo Appliances');
    expect(preview.textContent).toContain('Tax invoice PDF');
    expect(preview.textContent).toContain('https://consumerhelpline.gov.in/');
    expect(preview.textContent).not.toContain('4111 2222 3333 4444');
    expect(preview.textContent).not.toContain('user@oksbi');

    await user.click(screen.getByRole('button', { name: /Export JSON bundle/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchorClick).toHaveBeenCalledTimes(1);

    // Inline confirmation clear
    await user.click(screen.getByRole('button', { name: /Clear local data/i }));
    await user.click(screen.getByRole('button', { name: /Confirm clear/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows official source URLs, jurisdiction labels, verification dates, and filters caution items', async () => {
    const user = userEvent.setup();
    render(<ConsumerHelplineEvidenceOrganiser />);

    await user.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByRole('link', { name: 'https://consumerhelpline.gov.in/' })).toBeTruthy();
    expect(
      screen.getAllByRole('link', { name: 'https://e-jagriti.gov.in/' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Superseded — use e-Jagriti/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable \/ Incomplete/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(/i)).toBeTruthy();
    expect(screen.getByText(/Not listed — verify with the local commission registry/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Active verified/i }));
    expect(screen.queryByText(/Superseded — use e-Jagriti/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'https://consumerhelpline.gov.in/' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Stale, legacy & warnings/i }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText(/Conflicting guidance warning/i)).toBeTruthy();
  });

  it('shows graceful error message when clipboard copy fails', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });

    render(<ConsumerHelplineEvidenceOrganiser />);
    await user.click(screen.getByRole('tab', { name: /Summary & Export/i }));
    await user.click(screen.getByRole('button', { name: /Copy summary text/i }));

    expect(screen.getByRole('alert').textContent).toContain('Could not copy to clipboard');
  });
});
