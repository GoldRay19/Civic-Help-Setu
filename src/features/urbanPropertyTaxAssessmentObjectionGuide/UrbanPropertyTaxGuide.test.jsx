// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import UrbanPropertyTaxGuide from './UrbanPropertyTaxGuide.jsx';
import { clearGuideState } from './storage.js';

function renderGuide() {
  return render(
    <MemoryRouter>
      <UrbanPropertyTaxGuide />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearGuideState();
});

afterEach(() => {
  cleanup();
});

describe('UrbanPropertyTaxGuide UI', () => {
  it('renders safeguards, jurisdiction info, non-affiliation notice, and accessible header', () => {
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Urban Property Tax Assessment Objection and Rebate Guide',
    );
    expect(screen.getByRole('note').textContent).toMatch(/NOT affiliated with any municipal corporation/i);
    expect(screen.getByRole('note').textContent).toMatch(/Nothing entered here is submitted/i);
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('supports unverified municipality fallback and owner vs authorised representative switching', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/State & Municipality/i), {
      target: { value: 'other-unverified' },
    });
    expect(screen.getByText(/Unverified municipality fallback active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Authorised Representative/i }));
    expect(screen.getByText(/Representative workflow safeguard/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /6\. Evidence & Draft/i }));
    expect(screen.getAllByText(/Letter of Authorisation \/ Power of Attorney/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard navigation across tabs with ArrowRight, ArrowLeft, Home, End', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Jurisdiction & Role/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Assessment Review/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Assessment Review/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /7\. Sources & Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /7\. Sources & Glossary/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows validation/missing-rate warnings and calculates illustrative example breakdown', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Assessment Review/i }));
    fireEvent.click(screen.getByRole('button', { name: /Review Calculation/i }));
    expect(screen.getByText(/Fix the highlighted validation errors/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Covered area/i), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: /Review Calculation/i }));
    expect(screen.getByText(/Rates missing — no estimate invented/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load Illustrative Example/i }));
    expect(screen.getByText(/Illustrative Calculation Breakdown/i)).toBeTruthy();
    expect(screen.getByText(/Formula trace:/i)).toBeTruthy();
  });

  it('handles payment reconciliation empty state, duplicate detection, and draft PII redaction', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Payment Reconciliation/i }));
    expect(screen.getByText(/No payment receipts recorded yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Current year demand/i), { target: { value: '5000' } });
    fireEvent.change(screen.getByLabelText(/Amount \(₹\)/i), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText(/Payment date/i), { target: { value: '2026-04-10' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Payment Entry/i }));

    fireEvent.change(screen.getByLabelText(/Amount \(₹\)/i), { target: { value: '2500' } });
    fireEvent.change(screen.getByLabelText(/Payment date/i), { target: { value: '2026-04-10' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Payment Entry/i }));

    expect(screen.getByText(/Possible duplicate payment detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /6\. Evidence & Draft/i }));
    fireEvent.change(screen.getByLabelText(/Plain-language grounds/i), {
      target: { value: 'Contact 9876543210 PAN ABCDE1234F UPIC12345678' },
    });
    expect(screen.getByText(/Privacy guard active/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Redacted objection draft/i).textContent;
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('ABCDE1234F');
    expect(preview).not.toContain('UPIC12345678');
  });

  it('supports error state recovery, Hindi language toggle, and source status filtering', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: /Test Error State/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/REFERENCE_UNAVAILABLE/i);
    fireEvent.click(screen.getByRole('button', { name: /Restore Workspace/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी में देखें/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('शहरी संपत्ति कर मूल्यांकन आपत्ति एवं छूट मार्गदर्शिका');

    fireEvent.click(screen.getByRole('tab', { name: /7\. स्रोत और शब्दावली/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), { target: { value: 'no-match-zzz' } });
    expect(screen.getByText(/No matching sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(screen.getByText(/Pune Municipal Corporation/i)).toBeTruthy();
  });
});
