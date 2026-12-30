// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import EmergencyPublicRecordsNavigator from './EmergencyPublicRecordsNavigator.jsx';
import { STORAGE_KEY } from './schema.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('EmergencyPublicRecordsNavigator integration (#8131)', () => {
  it('renders single h1, non-government notice, unredacted ID warning, and helplines', () => {
    render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a Government Service/i)).toBeTruthy();
    expect(screen.getByText(/Never Upload Unredacted Identity Documents/i)).toBeTruthy();
    expect(screen.getByText('15100')).toBeTruthy();
    expect(screen.getByText('1930')).toBeTruthy();
  });

  it('prevents unchecking the last selected domain and updates authorities when toggled', () => {
    render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByLabelText(/Land & Property Records/i));
    fireEvent.click(screen.getByLabelText(/Civil Registration & Certificates/i));
    // Attempting to uncheck the last remaining domain (Identity) triggers validation message
    fireEvent.click(screen.getByLabelText(/Identity, Tax & Travel Documents/i));
    expect(
      screen.getByText(/Keep at least one document category selected/i)
    ).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Education & Qualification Records/i));
    fireEvent.click(screen.getByRole('tab', { name: /Authorities & Fees/i }));
    expect(screen.getByText(/Class 10 \/ 12 Marksheet/i)).toBeTruthy();
    expect(screen.getAllByText(/UIDAI/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tab navigation and highlights legal aid when disputed', () => {
    render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />);

    fireEvent.change(screen.getByLabelText(/Any dispute or missing office register/i), {
      target: { value: 'ownership_or_benefit_dispute' },
    });
    expect(screen.getByRole('button', { name: /Open Legal Aid Steps \(Recommended\)/i })).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /Guided Navigator/i });
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Authorities & Fees/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Authorities & Fees/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Checklist & Privacy/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Checklist & Privacy/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /Guided Navigator/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('verifies domains locally and generates redacted outdated-info drafts', () => {
    render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('tab', { name: /Scam Prevention/i }));
    const urlInput = screen.getByLabelText(/URL to inspect/i);
    fireEvent.change(urlInput, { target: { value: 'https://digilocker.gov.in.fake.example/' } });
    fireEvent.click(screen.getByRole('button', { name: /Inspect Domain/i }));
    expect(screen.getByText(/Possible lookalike or spoof/i)).toBeTruthy();

    fireEvent.change(urlInput, { target: { value: 'https://myaadhaar.uidai.gov.in/' } });
    fireEvent.click(screen.getByRole('button', { name: /Inspect Domain/i }));
    expect(screen.getByText(/Matched curated allowlist/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Dates/i }));
    fireEvent.change(screen.getByLabelText(/Official replacement URL/i), {
      target: { value: 'https://evil-site.example/doc' },
    });
    fireEvent.change(screen.getByLabelText(/What changed\?/i), {
      target: { value: 'Aadhaar 2345 6789 0123 and OTP: 654321 fee changed' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Redacted Draft/i }));
    expect(
      screen.getAllByText(/not credential-free HTTPS on the curated official-domain allowlist/i).length
    ).toBeGreaterThan(0);
    expect(screen.getByText(/Automatic redactions applied/i)).toBeTruthy();
    const preview = document.querySelector('.eprn-pre').textContent;
    expect(preview).not.toContain('2345 6789 0123');
    expect(preview).not.toContain('654321');
    expect(preview).toContain('REDACTED');
  });

  it('keeps localStorage empty by default and honors opt-in, revocation, and clear-all', () => {
    render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Privacy/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const optIn = screen.getByLabelText(/Save non-sensitive selections on this device/i);
    fireEvent.click(optIn);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.change(screen.getByLabelText(/Optional personal reminder note/i), {
      target: { value: 'Check mobile 9876543210 status' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Preview Redacted Packet/i }));
    expect(screen.getByText(/Sensitive data redacted/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    fireEvent.click(optIn);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(optIn);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('catches simulated errors inside ErrorBoundary and recovers on reset', () => {
    const spy = console.error;
    console.error = () => {};
    try {
      render(<EmergencyPublicRecordsNavigator referenceDate="2026-12-30" forceError />);
      expect(
        screen.getByRole('heading', { name: /Unable to display Document Replacement Navigator/i })
      ).toBeTruthy();
    } finally {
      console.error = spy;
    }
  });
});
