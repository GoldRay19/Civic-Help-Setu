// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import routes from '../../learn/routes/street-vendor-case-workspace.js';
import StreetVendorCaseWorkspace from './StreetVendorCaseWorkspace.jsx';
import { clearWorkspace, STORAGE_KEY } from './storage.js';

describe('StreetVendorCaseWorkspace UI (#5480)', () => {
  beforeEach(() => {
    clearWorkspace();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('registers a valid auto-discovered learn route', async () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('street-vendor-case-workspace');
    expect(routes[0].title).toBeTruthy();
    const mod = await routes[0].load();
    expect(typeof mod.default).toBe('function');
  });

  it('renders heading, neutral non-determination notice, and version metadata', () => {
    render(<StreetVendorCaseWorkspace />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Public Street Vendor Survey Objection/i
    );
    expect(screen.getByRole('note')).toHaveTextContent(/does NOT determine vending entitlement/i);
    expect(screen.getByText(/Schema v/i)).toBeTruthy();
    expect(screen.getByText(/Catalog v/i)).toBeTruthy();
  });

  it('switches languages across en, hi, bn, and ta', () => {
    render(<StreetVendorCaseWorkspace />);
    const langSelect = screen.getByLabelText(/Language/i);

    fireEvent.change(langSelect, { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/स्ट्रीट वेंडर/);

    fireEvent.change(langSelect, { target: { value: 'bn' } });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/স্ট্রিট ভেন্ডর/);

    fireEvent.change(langSelect, { target: { value: 'ta' } });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/தெருவோர வியாபாரி/);
  });

  it('loads all 5 required scenario workflows and surfaces neutral flags', () => {
    render(<StreetVendorCaseWorkspace />);
    const select = screen.getByLabelText(/Load sample case/i);

    fireEvent.change(select, { target: { value: 'missing_survey' } });
    expect(screen.getByText(/missing survey entry/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'duplicate_certificates' } });
    expect(screen.getByText(/duplicate certificate/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'zone_revision' } });
    expect(screen.getByText(/zone revision/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'renewal_delay' } });
    expect(screen.getByText(/renewal delay/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'jurisdiction_change' } });
    expect(screen.getByText(/changed committee jurisdiction/i)).toBeTruthy();
  });

  it('toggles evidence checklist, logs a hearing update, saves locally, and masks exports', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<StreetVendorCaseWorkspace />);

    fireEvent.change(screen.getByLabelText(/Load sample case/i), {
      target: { value: 'missing_survey' },
    });

    // Save locally
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    // Checklist tab
    fireEvent.click(screen.getByRole('tab', { name: /Evidence Checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    const unchecked = checkboxes.find((cb) => !cb.checked);
    expect(unchecked).toBeTruthy();
    fireEvent.click(unchecked);
    expect(unchecked.checked).toBe(true);

    // Timeline tab
    fireEvent.click(screen.getByRole('tab', { name: /Hearings & Updates/i }));
    fireEvent.change(screen.getByLabelText(/^Date$/i), { target: { value: '2026-12-28' } });
    fireEvent.change(screen.getByLabelText(/Authority \/ TVC/i), {
      target: { value: 'Ward 14 TVC Bench' },
    });
    fireEvent.change(screen.getByLabelText(/Update summary/i), {
      target: { value: 'Verification hearing scheduled for survey extract.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add timeline update/i }));
    expect(screen.getByText(/Verification hearing scheduled/i)).toBeTruthy();

    // Guidance separation tab
    fireEvent.click(screen.getByRole('tab', { name: /Statutory vs\. Local/i }));
    expect(screen.getByText(/Statutory Process Guidance/i)).toBeTruthy();
    expect(screen.getByText(/Local Implementation Notices/i)).toBeTruthy();
    expect(screen.getByText(/How to Request Survey Records/i)).toBeTruthy();
    expect(screen.getByText(/Verified Official Sources/i)).toBeTruthy();

    // Masked export & print tab
    fireEvent.click(screen.getByRole('tab', { name: /Masked Export & Print/i }));
    const preview = screen.getByLabelText(/Masked case summary preview/i).textContent;
    expect(preview).not.toContain('1234 5678 9012');
    expect(preview).not.toContain('009911223344');
    expect(preview).not.toContain('SBIN0001234');
    expect(preview).not.toContain('asharma@okaxis');
    expect(preview).toContain('XXXX-XXXX-9012');
    expect(preview).toContain('XXXXXXXX3344');
    expect(preview).toContain('SBIN0XXXXXX');

    fireEvent.click(screen.getAllByRole('button', { name: /Print offline summary/i })[0]);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
