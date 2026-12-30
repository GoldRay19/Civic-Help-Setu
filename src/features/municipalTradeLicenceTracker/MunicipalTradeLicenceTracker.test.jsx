// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalTradeLicenceTracker from './MunicipalTradeLicenceTracker.jsx';
import { STORAGE_KEY } from './schema.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalTradeLicenceTracker referenceDate="2026-12-30" {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalTradeLicenceTracker UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders a single h1, non-submission disclaimer, and accessible tablist with keyboard navigation', () => {
    renderTracker();

    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(screen.getByText(/submit trade licence applications/i)).toBeTruthy();

    const overviewTab = screen.getByRole('tab', { name: /Overview & Pathway/i });
    const docsTab = screen.getByRole('tab', { name: /Documents & Fees/i });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');

    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Official Fee Reference/i)).toBeTruthy();

    fireEvent.keyDown(docsTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Sources & Glossary/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('loads illustrative samples, switches category branching, and shows unavailable source edge case', () => {
    renderTracker();

    fireEvent.click(screen.getByRole('button', { name: 'Sample 1' }));
    expect(screen.getAllByText(/BBMP/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Documents & Fees/i }));
    expect(screen.getByText(/FSSAI Food Safety Registration/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Overview & Pathway/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Sample 3' }));
    expect(screen.getByText(/\[SOURCE_UNAVAILABLE\]/)).toBeTruthy();
    expect(screen.getByText(/\[SAFETY_CLEARANCE_REQUIRED\]/)).toBeTruthy();
  });

  it('validates and logs deficiency notice items and shows empty states honestly', () => {
    renderTracker({ initialTab: 'inspections' });

    expect(screen.getByText(/No deficiency items logged/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add Deficiency Item/i }));
    expect(screen.getByText(/at least 5 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Deficiency Requirement/i), {
      target: { value: 'Provide signed landlord NOC and tax receipt' },
    });
    fireEvent.change(screen.getByLabelText(/Memo \/ Item Code/i), {
      target: { value: 'MEMO-C2' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Deficiency Item/i }));

    expect(screen.getByText('Provide signed landlord NOC and tax receipt')).toBeTruthy();
    expect(screen.getByText('MEMO-C2')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByText(/No deficiency items logged/i)).toBeTruthy();
  });

  it('calculates renewal reminders, renders grievance escalation with redaction, and displays dated sources', () => {
    renderTracker({ initialTab: 'reminders' });
    fireEvent.change(screen.getByLabelText(/Official Licence Expiry Date/i), {
      target: { value: '2027-01-15' },
    });
    expect(screen.getByText(/Urgent \(16 day\(s\) left\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Grievance Path/i }));
    fireEvent.change(screen.getByLabelText(/Describe delay/i), {
      target: { value: 'Pending since Nov. Phone 9876543210 email a@b.com' },
    });
    expect(screen.getByText(/Auto-redaction active/i)).toBeTruthy();
    const pre = screen.getByLabelText(/Generated privacy-safe grievance draft/i);
    expect(pre.textContent).toContain('[REDACTED_PHONE]');
    expect(pre.textContent).not.toContain('9876543210');
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('[REDACTED_PHONE]');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Glossary/i }));
    expect(screen.getAllByText('[VERIFIED]').length).toBeGreaterThan(0);
    expect(screen.getAllByText('[OUTDATED]').length).toBeGreaterThan(0);
    expect(screen.getAllByText('[UNAVAILABLE]').length).toBeGreaterThan(0);
  });

  it('recovers gracefully when localStorage contains corrupted JSON', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken');
    renderTracker();
    expect(screen.getByText(/Storage Recovery Notice/i)).toBeTruthy();
    expect(screen.getByText(/safely cleared/i)).toBeTruthy();
  });
});
