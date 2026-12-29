// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PublicTransportAccessibilityAudit from './PublicTransportAccessibilityAudit.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PublicTransportAccessibilityAudit UI', () => {
  it('renders scope boundary, emergency safety note, and supports keyboard tab navigation', () => {
    render(<PublicTransportAccessibilityAudit />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Transport Accessibility Audit and Barrier Resolution Portal/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByText(/Call 112/i)).toBeTruthy();

    const workflowTab = screen.getByRole('tab', { name: 'Guided Workflow' });
    workflowTab.focus();
    fireEvent.keyDown(workflowTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Checklist & Packet' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Checklist & Packet' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Report Outdated Info' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Report Outdated Info' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Workflow' }).getAttribute('aria-selected')).toBe('true');
  });

  it('updates authority routing dynamically for Kolkata Metro exception and fallback state', () => {
    render(<PublicTransportAccessibilityAudit />);

    fireEvent.change(screen.getByLabelText('State / Union Territory'), {
      target: { value: 'west_bengal' },
    });
    fireEvent.change(screen.getByLabelText('Transport mode'), {
      target: { value: 'metro_rail' },
    });
    expect(screen.getByText(/Kolkata Metro operates as an Indian Railways zone/i)).toBeTruthy();
    expect(screen.getByText('Central statutory mode')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('State / Union Territory'), {
      target: { value: 'other_state' },
    });
    fireEvent.change(screen.getByLabelText('Transport mode'), {
      target: { value: 'city_bus' },
    });
    expect(screen.getByText(/not individually catalogued yet/i)).toBeTruthy();
  });

  it('handles checklist progress, validation errors, privacy warnings, packet redaction, and clipboard error recovery', async () => {
    render(<PublicTransportAccessibilityAudit initialTab="checklist" />);

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of 12 completed/i)).toBeTruthy();

    // Submit empty form to trigger inline validation
    fireEvent.click(screen.getByRole('button', { name: 'Generate redacted packet' }));
    expect(screen.getByText(/Please complete the required fields:/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/State \/ District \/ Local Body/i).getAttribute('aria-invalid'),
    ).toBe('true');

    // Fill valid required fields + sensitive data
    fireEvent.change(screen.getByLabelText(/State \/ District \/ Local Body/i), {
      target: { value: 'Karnataka — Bengaluru' },
    });
    fireEvent.change(screen.getByLabelText(/Transport mode/i), {
      target: { value: 'City / Municipal Bus & Bus Stop' },
    });
    fireEvent.change(screen.getByLabelText(/Current stage/i), {
      target: { value: 'Initial check & owner identification' },
    });
    fireEvent.change(screen.getByLabelText(/Non-sensitive factual observation/i), {
      target: { value: 'Aadhaar 2345 6789 0123 and phone 9876543210 near ramp' },
    });

    expect(screen.getByText(/Privacy warning — sensitive pattern detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Generate redacted packet' }));
    const preview = screen.getByLabelText('Generated preparation packet preview');
    expect(preview.textContent).not.toContain('2345 6789 0123');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).toContain('[REDACTED-AADHAAR]');

    // Simulate clipboard rejection -> recoverable error banner
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copy TXT' }));
    await waitFor(() => {
      expect(screen.getByText(/Could not copy preparation packet automatically/i)).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss / Retry' }));
    expect(screen.queryByText(/Could not copy preparation packet automatically/i)).toBeNull();
  });

  it('shows empty state when source filters match nothing and restores results on reset', () => {
    render(<PublicTransportAccessibilityAudit initialTab="sources" />);

    fireEvent.change(screen.getByLabelText('Search sources'), {
      target: { value: 'nonexistent-authority-xyz' },
    });
    expect(screen.getByText('No matching official sources')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset source filters' }));
    expect(screen.queryByText('No matching official sources')).toBeNull();
    expect(screen.getByText(/Accessible India Campaign/i)).toBeTruthy();
  });

  it('renders loading, offline, and error states cleanly and supports live online/offline events', () => {
    const { rerender } = render(
      <PublicTransportAccessibilityAudit
        initialLoading
        initialOffline
        initialError="Simulated loading notice"
      />,
    );

    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    expect(screen.getByText('Simulated loading notice')).toBeTruthy();
    expect(screen.getByText(/Loading jurisdiction rules/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Show workflow now' }));
    expect(screen.queryByText(/Loading jurisdiction rules/i)).toBeNull();

    rerender(<PublicTransportAccessibilityAudit />);
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/Offline mode active/i)).toBeNull();
  });

  it('redacts sensitive data in privacy scratchpad, report builder, and resets session data', () => {
    render(<PublicTransportAccessibilityAudit initialTab="privacy" />);
    fireEvent.change(
      screen.getByLabelText(/Paste draft notes to preview automatic sensitive-data redaction/i),
      { target: { value: 'PNR: 4512345678 and email test@example.com' } },
    );
    const scratchPreview = screen.getByLabelText('Redacted text preview');
    expect(scratchPreview.textContent).not.toContain('4512345678');
    expect(scratchPreview.textContent).not.toContain('test@example.com');

    fireEvent.click(screen.getByRole('tab', { name: 'Report Outdated Info' }));
    fireEvent.change(
      screen.getByLabelText(/Suggested replacement official HTTPS URL/i),
      { target: { value: 'http://bad-link.gov.in/' } },
    );
    fireEvent.change(
      screen.getByLabelText(/What is outdated, broken, or conflicting/i),
      { target: { value: 'Link redirected; phone 9876543210' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Generate public-safe report JSON' }));

    expect(screen.getByText(/Suggested URL excluded/i)).toBeTruthy();
    expect(screen.getByText(/1 sensitive value\(s\) auto-redacted/i)).toBeTruthy();
    const draftPreview = screen.getByLabelText('Public-safe report draft preview');
    expect(draftPreview.textContent).toContain('"publicViewSafe": true');
    expect(draftPreview.textContent).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: 'Reset session data' }));
    expect(screen.queryByLabelText('Public-safe report draft preview')).toBeNull();
  });
});
