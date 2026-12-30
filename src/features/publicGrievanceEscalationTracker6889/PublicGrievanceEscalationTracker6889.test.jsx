// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import PublicGrievanceEscalationTracker6889 from './PublicGrievanceEscalationTracker6889.jsx';

afterEach(() => {
  cleanup();
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('PublicGrievanceEscalationTracker6889 UI', () => {
  it('renders scope notice, single H1, offline banner, and loading state accurately', () => {
    const { rerender } = render(
      <PublicGrievanceEscalationTracker6889
        initialOnline={false}
        isLoading={true}
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note').textContent).toMatch(/not a government service/i);
    expect(screen.getByText(/appear to be offline/i)).toBeTruthy();
    expect(screen.getByText(/Loading grievance workflow guidance/i)).toBeTruthy();
    expect(screen.getByRole('tabpanel').getAttribute('aria-busy')).toBe('true');

    rerender(
      <PublicGrievanceEscalationTracker6889
        initialOnline={true}
        isLoading={false}
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(screen.queryByText(/appear to be offline/i)).toBeNull();
    expect(screen.getByRole('heading', { name: /Step 1: Jurisdiction & Issue Triage/i })).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    render(<PublicGrievanceEscalationTracker6889 storageAdapter={createMemoryStorage()} />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'ArrowLeft' });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('validates triage selections and shows inline errors when a required field is cleared', () => {
    render(<PublicGrievanceEscalationTracker6889 storageAdapter={createMemoryStorage()} />);
    const stateSelect = screen.getByRole('combobox', { name: /State \/ Union Territory/i });
    fireEvent.change(stateSelect, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /View authority pathway/i }));
    expect(screen.getByRole('alert').textContent).toContain('Select a State/UT');
    expect(stateSelect.getAttribute('aria-invalid')).toBe('true');
  });

  it('surfaces authority metadata, freshness indicators, conflict notes, and Haryana unavailable state', () => {
    render(<PublicGrievanceEscalationTracker6889 storageAdapter={createMemoryStorage()} />);
    fireEvent.change(screen.getByRole('combobox', { name: /State \/ Union Territory/i }), { target: { value: 'HR' } });
    fireEvent.click(screen.getByRole('radio', { name: /State \/ Union Territory Department/i }));
    fireEvent.click(screen.getByRole('button', { name: /View authority pathway/i }));

    expect(screen.getByRole('heading', { name: /Step 2: Authority Pathway/i })).toBeTruthy();
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Rule \/ notice version/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole('heading', { name: /Haryana CM Window/i })).toBeTruthy();
    expect(screen.getAllByText(/HTTP-only reference/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'https://pgportal.gov.in/' })).toBeTruthy();
  });

  it('calculates timeline windows and shows validation error when dates are missing', () => {
    render(
      <PublicGrievanceEscalationTracker6889
        initialStep="timeline"
        referenceDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Calculate illustrative windows/i }));
    expect(screen.getByRole('alert').textContent).toContain('Enter a filing date or a closure/rejection date');

    fireEvent.change(screen.getByLabelText(/Filing date/i), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: /Calculate illustrative windows/i }));
    expect(screen.getByText(/2026-12-22/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Primary SLA window/i }).closest('div').textContent).toMatch(/overdue/i);
  });

  it('generates redacted private packets and keeps opt-in storage clearable', () => {
    const storage = createMemoryStorage();
    render(
      <PublicGrievanceEscalationTracker6889
        initialStep="documents"
        storageAdapter={storage}
      />
    );

    const optIn = screen.getByLabelText(/Optional: remember non-sensitive selections/i);
    fireEvent.click(optIn);
    expect(storage.getItem('chs_grievance_escalation_6889_v1')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short factual summary/i), {
      target: { value: 'Phone 9876543210, Aadhaar 1234 5678 9012, OTP: 123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted preparation packet/i }));

    expect(screen.getByText('isPublicView: false')).toBeTruthy();
    expect(screen.getAllByText(/automatic redactions applied/i).length).toBeGreaterThanOrEqual(1);
    const preview = screen.getByText(/TIME-BOUND PUBLIC GRIEVANCE ESCALATION/).textContent;
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('1234 5678 9012');
    expect(preview).not.toContain('123456');

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(storage.getItem('chs_grievance_escalation_6889_v1')).toBeNull();
  });

  it('handles empty search states cleanly in Status Decoder and Sources Directory, and validates correction URLs', () => {
    render(
      <PublicGrievanceEscalationTracker6889
        initialStep="status"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent.change(screen.getByLabelText(/Search status remarks/i), { target: { value: 'no-such-status-xyz' } });
    expect(screen.getByText(/No status explanations matched/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset status filter/i }));
    expect(screen.getByText(/Does not pertain/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /6\. Sources & Corrections/i }));
    fireEvent.change(screen.getByLabelText(/Search state, authority, or circular/i), { target: { value: 'zzz-none' } });
    expect(screen.getByText(/No official source entries match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show all sources/i }));

    const formSection = screen.getByRole('region', { name: /Report incorrect, conflicting, or outdated information/i });
    fireEvent.change(within(formSection).getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://evil.example.com/fake' },
    });
    fireEvent.change(within(formSection).getByLabelText(/Describe what changed/i), {
      target: { value: 'The portal link changed recently; testing allowlist rejection.' },
    });
    fireEvent.click(within(formSection).getByRole('button', { name: /Generate redacted draft/i }));
    const alerts = within(formSection).getAllByRole('alert');
    expect(alerts.some((el) => el.textContent.includes('not in the verified official source allowlist'))).toBe(true);

    fireEvent.change(within(formSection).getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://pgportal.gov.in/' },
    });
    fireEvent.click(within(formSection).getByRole('button', { name: /Generate redacted draft/i }));
    expect(within(formSection).getByText('isPublicView: false')).toBeTruthy();
  });
});
