// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import SchoolTransferInterstateContinuity from './SchoolTransferInterstateContinuity.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
});

describe('SchoolTransferInterstateContinuity UI', () => {
  it('renders standalone landmark, single h1, and non-government scope disclaimer', () => {
    render(<SchoolTransferInterstateContinuity />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getAllByRole('note')[0].textContent).toMatch(/not\s+a government service/i);
    expect(screen.getByText(/Session-only memory/i)).toBeTruthy();
  });

  it('renders section and h2 when embedded inside InternationalSupportHub', () => {
    render(<SchoolTransferInterstateContinuity embedded />);
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.queryByRole('main')).toBeNull();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Government School Transfer and Inter-State Student Record Continuity/i,
      }),
    ).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    render(<SchoolTransferInterstateContinuity />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[tabs.length - 1], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
  });

  it('updates pathway, authorities, and coverage gaps when switching jurisdictions', () => {
    render(<SchoolTransferInterstateContinuity />);

    fireEvent.change(screen.getByLabelText(/School governance/i), {
      target: { value: 'kvs' },
    });
    expect(screen.getAllByText(/KVS Regional Office/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Destination State/i), {
      target: { value: 'other_state' },
    });
    expect(screen.getByText(/not individually catalogued/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Class band/i), {
      target: { value: 'senior_secondary_11_12' },
    });
    expect(screen.getByText(/Check Board Rules/i)).toBeTruthy();
  });

  it('shows point-of-use official source links and freshness badges in Process & Sources tabs', () => {
    render(<SchoolTransferInterstateContinuity />);

    fireEvent.click(screen.getByRole('tab', { name: /2\. Process & Statuses/i }));
    expect(screen.getAllByRole('link', { name: /Official source/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Verified 2026-12-29/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /4\. Official Sources & Alerts/i }));
    expect(screen.getByText(/Active conflict, outdated & coverage alerts/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable/i).length).toBeGreaterThan(0);
  });

  it('handles empty filter states and recovery cleanly', () => {
    render(<SchoolTransferInterstateContinuity />);

    fireEvent.click(screen.getByRole('tab', { name: /4\. Official Sources & Alerts/i }));
    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'zzz-no-such-portal' },
    });
    expect(screen.getByText(/No official sources match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getAllByText(/Ministry of Education/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /3\. Document Checklist/i }));
    fireEvent.change(screen.getByLabelText(/Filter checklist/i), {
      target: { value: 'zzz-missing-doc' },
    });
    expect(screen.getByText(/No checklist items match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show full checklist/i }));
    fireEvent.click(screen.getByRole('button', { name: /Mark all ready/i }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
    fireEvent.click(screen.getByRole('button', { name: /Clear checklist/i }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');

    fireEvent.click(screen.getByRole('tab', { name: /2\. Process & Statuses/i }));
    fireEvent.change(screen.getByLabelText(/Filter statuses/i), {
      target: { value: 'zzz-no-status' },
    });
    expect(screen.getByText(/No status explanations match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear status filter/i }));
    expect(screen.getByText(/TC Requested \/ Awaiting School Action/i)).toBeTruthy();
  });

  it('validates escalation packet inputs, warns on PII, and redacts output', () => {
    render(<SchoolTransferInterstateContinuity initialTab="escalation" />);

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted packet/i }));
    expect(screen.getByText(/Please correct these fields/i)).toBeTruthy();
    const jurisdictionInput = screen.getByLabelText(/State \/ District \/ Local Body/i);
    expect(jurisdictionInput.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(jurisdictionInput, {
      target: { value: 'Maharashtra — Pune District' },
    });
    fireEvent.change(screen.getByLabelText(/Current transfer stage/i), {
      target: { value: 'TC requested / awaiting school action' },
    });
    fireEvent.change(screen.getByLabelText(/Non-sensitive factual summary/i), {
      target: {
        value: 'Student name: Secret Minor, Aadhaar 2345 6789 0123, phone 9876543210',
      },
    });
    expect(screen.getByText(/Privacy safeguard active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted packet/i }));
    const packetEl = screen.getByTestId('generated-packet');
    expect(packetEl.textContent).toContain('SCOPE & DISCLAIMER');
    expect(packetEl.textContent).not.toContain('Secret Minor');
    expect(packetEl.textContent).not.toContain('2345 6789 0123');
    expect(packetEl.textContent).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Reset all session data/i }));
    expect(screen.queryByTestId('generated-packet')).toBeNull();
  });

  it('redacts sensitive data in the public incorrect-information report draft', () => {
    render(<SchoolTransferInterstateContinuity initialTab="privacy" />);
    fireEvent.change(screen.getByLabelText(/Replacement official HTTPS URL/i), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.change(screen.getByLabelText(/Describe the change/i), {
      target: { value: 'Circular changed; child name: Test Kid, email test@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Draft redacted issue text/i }));
    const reportEl = screen.getByTestId('generated-report');
    expect(reportEl.textContent).not.toContain('Test Kid');
    expect(reportEl.textContent).not.toContain('test@example.com');
    expect(reportEl.textContent).not.toContain('javascript:');
    expect(reportEl.textContent).toContain('None provided');
  });

  it('renders loading, offline, and error states with recovery controls', () => {
    const { unmount } = render(<SchoolTransferInterstateContinuity initialLoading />);
    const loading = screen.getByRole('status');
    expect(loading.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Show workspace now/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmount();

    const { unmount: unmountOffline } = render(
      <SchoolTransferInterstateContinuity initialOffline />,
    );
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    unmountOffline();

    const { unmount: unmountLive } = render(<SchoolTransferInterstateContinuity />);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/Offline mode active/i)).toBeNull();
    unmountLive();

    render(<SchoolTransferInterstateContinuity initialError="Simulated catalog error" />);
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText(/Simulated catalog error/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry & recover/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});
