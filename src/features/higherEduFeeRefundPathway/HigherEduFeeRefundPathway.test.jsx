// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HigherEduFeeRefundPathway from './HigherEduFeeRefundPathway.jsx';
import { STORAGE_KEY } from './schema.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <HigherEduFeeRefundPathway {...props} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(STORAGE_KEY);
});

describe('HigherEduFeeRefundPathway workspace', () => {
  it('renders informational & privacy banners, metrics, and filters missing-rule cases', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Higher Education Fee Refund & Institutional Grievance Pathway',
    );
    expect(screen.getByText(/Informational Guidance Only/i)).toBeTruthy();
    expect(screen.getByText(/Privacy-by-Design/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Certainty state/i), {
      target: { value: 'missing_or_incomplete' },
    });
    expect(screen.getByText(/HFR-TND-2026-03/)).toBeTruthy();
    expect(screen.queryByText(/HFR-UGC-2026-01/)).toBeNull();
  });

  it('enforces separation of duties in UI when resolving an open ambiguity hold', () => {
    renderWorkspace({ initialRole: 'policy_verifier' });
    fireEvent.change(screen.getByLabelText(/Search masked ref/i), {
      target: { value: 'HFR-AIC-2026-02' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Open pathway/i }));

    fireEvent.change(screen.getByLabelText(/Resolution note/i), {
      target: { value: 'Checked official circular for academic session' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Resolve ambiguity hold/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Separation of duties violation/i);

    fireEvent.change(screen.getByLabelText(/Simulated Role/i), {
      target: { value: 'compliance_reviewer' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Resolve ambiguity hold/i }));
    expect(
      screen.getByText(/Resolved ambiguity hold on HFR-AIC-2026-02 as Grievance Compliance Reviewer/i),
    ).toBeTruthy();
  });

  it('keeps unverified community reports isolated and auto-redacts PII on intake', () => {
    renderWorkspace({ initialTab: 'community' });
    expect(screen.getAllByText(/UNVERIFIED — NOT OFFICIAL/i).length).toBeGreaterThanOrEqual(3);

    fireEvent.change(screen.getByLabelText(/Anonymous observation/i), {
      target: { value: 'Refund desk asked to wait 4 weeks; phone 9876543210 was switched off' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit unverified observation/i }));
    expect(screen.getByText(/Auto-redacted: phone/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
  });

  it('supports keyboard tab navigation, Hindi toggle, offline banner, and error retry', () => {
    renderWorkspace({ simulateOffline: true });
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /Case Queue/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Pathway & Review/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('उच्च शिक्षा शुल्क वापसी');

    cleanup();
    renderWorkspace({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toMatch(/HEFR_LOAD_ERR/);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Case Queue/i })).toBeTruthy();
  });

  it('blocks secret phrases and creates a redacted local draft case', () => {
    renderWorkspace({ initialTab: 'intake' });
    fireEvent.change(screen.getByLabelText(/Short summary title/i), {
      target: { value: 'Caution deposit delay after course completion' },
    });
    fireEvent.change(screen.getByLabelText(/Notes/i), {
      target: { value: 'Ask for OTP before refund' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local planning draft/i }));
    expect(screen.getAllByRole('alert').some((el) => /Blocked sensitive/i.test(el.textContent))).toBe(true);

    fireEvent.change(screen.getByLabelText(/Notes/i), {
      target: { value: 'Follow up mail sent to demo@college.edu after no dues slip' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local planning draft/i }));
    expect(screen.getByText(/Created local privacy-safe draft HFR-UGC-2026-05/i)).toBeTruthy();
    expect(screen.getByText(/Auto-redacted: email/i)).toBeTruthy();
  });
});
