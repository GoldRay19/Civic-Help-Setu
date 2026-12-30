// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PublicBusConcessionAppealGuide from './PublicBusConcessionAppealGuide.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PublicBusConcessionAppealGuide UI', () => {
  it('renders single h1, safeguards, and handles jurisdiction changes including outdated and unavailable', () => {
    render(<PublicBusConcessionAppealGuide />);
    expect(screen.getAllByRole('heading', { level: 1 }).length).toBe(1);
    expect(screen.getByText(/Not affiliated with any State Road Transport Corporation/i)).toBeTruthy();
    expect(screen.getByText(/do not apply to Indian Railways trains or Metro rail/i)).toBeTruthy();

    const operatorSelect = screen.getByLabelText(/State \/ Bus Operator/i);

    fireEvent.change(operatorSelect, { target: { value: 'uttar_pradesh_upsrtc' } });
    expect(screen.getByRole('alert').textContent).toContain('exceeding the 90-day review window');

    fireEvent.change(operatorSelect, { target: { value: 'other_unlisted' } });
    expect(screen.getByRole('alert').textContent).toContain('Operator-specific portal data is unavailable');
    expect(screen.getByText(/Official URL unavailable/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all guide sections', () => {
    render(<PublicBusConcessionAppealGuide />);
    const firstTab = screen.getByRole('tab', { name: /1\. Renewal guide/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const checklistTab = screen.getByRole('tab', { name: /2\. Evidence checklist/i });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(checklistTab);

    fireEvent.keyDown(checklistTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: /4\. Official sources/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Authoritative official sources and verification dates/i)).toBeTruthy();

    fireEvent.keyDown(sourcesTab, { key: 'ArrowLeft' });
    const appealTab = screen.getByRole('tab', { name: /3\. Rejection & appeal/i });
    expect(appealTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(appealTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('completes the primary renewal checklist and redacted appeal note journey', () => {
    render(<PublicBusConcessionAppealGuide />);

    fireEvent.change(screen.getByLabelText(/State \/ Bus Operator/i), {
      target: { value: 'gujarat_gsrtc' },
    });
    fireEvent.change(screen.getByLabelText(/Passenger Category/i), {
      target: { value: 'student' },
    });
    fireEvent.change(screen.getByLabelText(/Current Pass Status/i), {
      target: { value: 'rejected' },
    });
    expect(screen.getByText(/Rejection received: switch to Rejection & Appeal Routes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\. Evidence checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    fireEvent.click(screen.getByRole('tab', { name: /3\. Rejection & appeal/i }));
    fireEvent.change(screen.getByLabelText(/What rejection or issue occurred/i), {
      target: { value: 'payment_pending' },
    });
    expect(screen.getAllByText(/National Consumer Helpline|e-Daakhil/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Date rejection or issue occurred/i), {
      target: { value: '2027-01-10' },
    });
    expect(screen.getByRole('alert').textContent).toContain('cannot be later than 2026-12-30');
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted note/i }));
    expect(screen.getByText(/Fix the highlighted form errors/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Date rejection or issue occurred/i), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'Debited twice; contact 9876543210 Aadhaar 1234 5678 9012' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Sensitive pattern detected');

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted note/i }));
    const preview = screen.getByText(/Generated redacted note preview/i).parentElement.textContent;
    expect(preview).toContain('Gujarat State Road Transport Corporation');
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('1234 5678 9012');
  });

  it('handles clipboard failure gracefully and supports load-error retry state', async () => {
    render(<PublicBusConcessionAppealGuide initialError="Simulated snapshot outage" />);
    expect(screen.getByRole('alert').textContent).toContain('Simulated snapshot outage');

    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByText(/Step 1: Select jurisdiction and passenger profile/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Rejection & appeal/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted note/i }));
    fireEvent.click(screen.getByRole('button', { name: /Copy note/i }));
    expect(await screen.findByText(/Clipboard access unavailable/i)).toBeTruthy();
  });

  it('renders official links with HTTPS and external tab safety attributes', () => {
    render(<PublicBusConcessionAppealGuide />);
    fireEvent.click(screen.getByRole('tab', { name: /4\. Official sources/i }));
    const links = screen.getAllByRole('link').filter((link) => !link.classList.contains('pbca-skip-link'));
    expect(links.length).toBeGreaterThan(5);
    links.forEach((link) => {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    });
  });
});
