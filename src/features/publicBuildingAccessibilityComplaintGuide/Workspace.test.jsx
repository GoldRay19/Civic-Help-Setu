// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import PublicBuildingAccessibilityComplaintGuide from './Workspace.jsx';
import { GUIDE_META } from './data.js';

const REF_DATE = '2026-12-30';

describe('PublicBuildingAccessibilityComplaintGuide Workspace', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders cleanly during SSR without window errors or unsafe markup', () => {
    const html = renderToStaticMarkup(
      <PublicBuildingAccessibilityComplaintGuide referenceDate={REF_DATE} />,
    );
    expect(html).toContain('Public Building Accessibility Barrier Complaint Guide');
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).not.toContain('dangerouslySetInnerHTML');
    expect(html).not.toContain('type="file"');
  });

  it('completes the primary complaint preparation journey with export and privacy confirmation', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(<PublicBuildingAccessibilityComplaintGuide referenceDate={REF_DATE} />);

    // Step 1
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Public Building Accessibility Barrier Complaint Guide',
    );
    await user.click(screen.getByRole('radio', { name: /Accessible toilet or washroom/i }));
    await user.click(screen.getByRole('radio', { name: /Municipal or local body facility/i }));
    await user.selectOptions(screen.getByLabelText(/State or Union Territory/i), 'Maharashtra');
    await user.type(screen.getByLabelText(/District, city, or town/i), 'Pune');
    await user.type(screen.getByLabelText(/Public building name or type/i), 'Central Public Library');
    await user.click(screen.getByRole('button', { name: /Continue to facts & evidence/i }));

    // Step 2
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Step 2 of 4');
    fireEvent.change(screen.getByLabelText(/Date barrier was observed/i), {
      target: { value: '2026-12-28' },
    });
    await user.type(
      screen.getByLabelText(/Factual description of the barrier/i),
      'The accessible washroom door is permanently locked and has no grab rails inside.',
    );
    await user.click(screen.getByRole('checkbox', { name: /Date, approximate time, and public area noted/i }));
    await user.click(screen.getByRole('button', { name: /Continue to authority & links/i }));

    // Step 3: Authority mapping & verified sources
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Step 3 of 4');
    expect(screen.getByText(/Municipal Commissioner/i)).toBeTruthy();
    expect(screen.getByText(/Commissionerate for Persons with Disabilities, Maharashtra/i)).toBeTruthy();
    expect(screen.getAllByText(/Verified 2026-12-26/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Unavailable when checked/i)).toBeTruthy();
    expect(screen.getByText(/No unsupported guarantees/i)).toBeTruthy();

    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThanOrEqual(3);
    links.forEach((link) => {
      expect(link.getAttribute('href')?.startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.textContent).toContain('opens in a new tab');
    });

    await user.click(screen.getByRole('button', { name: /Continue to review & export/i }));

    // Step 4: Review & export
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Step 4 of 4');
    const copyBtn = screen.getByRole('button', { name: /Copy draft text/i });
    const downloadBtn = screen.getByRole('button', { name: /Download \.txt draft/i });
    expect(copyBtn.disabled).toBe(true);
    expect(downloadBtn.disabled).toBe(true);

    await user.click(
      screen.getByRole('checkbox', { name: /I reviewed this draft and removed sensitive personal details/i }),
    );
    expect(copyBtn.disabled).toBe(false);

    await user.click(copyBtn);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('Central Public Library');
    expect(writeText.mock.calls[0][0]).toContain('last verified: 2026-12-26');
    expect(screen.getByRole('status').textContent).toMatch(/copied to clipboard/i);

    await user.click(screen.getByRole('button', { name: /Save draft in this browser/i }));
    expect(window.localStorage.getItem(GUIDE_META.storageKey)).toContain('Central Public Library');
    await user.click(screen.getByRole('button', { name: /Clear saved browser copy/i }));
    expect(window.localStorage.getItem(GUIDE_META.storageKey)).toBeNull();
  });

  it('supports keyboard tab navigation and error-summary focus management', async () => {
    const user = userEvent.setup();
    render(<PublicBuildingAccessibilityComplaintGuide referenceDate={REF_DATE} />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    await user.keyboard('{End}');
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[3]);

    await user.keyboard('{Home}');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    // Submit empty Step 1 to trigger accessible error summary
    await user.click(screen.getByRole('button', { name: /Continue to facts & evidence/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts[0].textContent).toMatch(/Fix these details/i);

    const stateErrorBtn = screen.getByRole('button', { name: /Select a State or Union Territory/i });
    await user.click(stateErrorBtn);
    expect(document.activeElement).toBe(screen.getByLabelText(/State or Union Territory/i));
    expect(screen.getByLabelText(/State or Union Territory/i).getAttribute('aria-invalid')).toBe('true');
  });

  it('warns and lets users redact sensitive data in the description', async () => {
    const user = userEvent.setup();
    render(<PublicBuildingAccessibilityComplaintGuide referenceDate={REF_DATE} />);

    await user.click(screen.getByRole('tab', { name: /2\. Facts & evidence/i }));
    const textarea = screen.getByLabelText(/Factual description of the barrier/i);
    await user.type(
      textarea,
      'My phone 9876543210 was noted because the front entrance ramp is broken.',
    );

    expect(screen.getByRole('alert').textContent).toMatch(/Possible sensitive details spotted/i);
    await user.click(screen.getByRole('button', { name: /Redact flagged details/i }));
    expect(textarea.value).not.toContain('9876543210');
    expect(textarea.value).toContain('[REDACTED_PHONE]');
  });

  it('shows clear warnings for unconfirmed jurisdictions and outdated verification dates', async () => {
    const user = userEvent.setup();
    render(<PublicBuildingAccessibilityComplaintGuide referenceDate="2027-08-01" />);

    await user.click(screen.getByRole('radio', { name: /State or UT Government office/i }));
    await user.selectOptions(screen.getByLabelText(/State or Union Territory/i), 'Kerala');
    await user.click(screen.getByRole('tab', { name: /3\. Authority & links/i }));

    expect(screen.getByText(/not pre-verified in this directory/i)).toBeTruthy();
    expect(screen.getAllByText(/Outdated \(/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Unavailable when checked/i)).toBeTruthy();
  });

  it('handles corrupted localStorage and clipboard failure states gracefully', async () => {
    window.localStorage.setItem(GUIDE_META.storageKey, '{bad json');

    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    render(<PublicBuildingAccessibilityComplaintGuide referenceDate={REF_DATE} />);

    expect(screen.getByRole('alert').textContent).toMatch(/corrupted/i);

    await user.click(screen.getByRole('tab', { name: /4\. Review & export/i }));
    await user.click(
      screen.getByRole('checkbox', { name: /I reviewed this draft and removed sensitive personal details/i }),
    );
    await act(async () => {
      await user.click(screen.getByRole('button', { name: /Copy draft text/i }));
    });
    expect(screen.getByText(/Could not copy automatically/i)).toBeTruthy();
  });
});
