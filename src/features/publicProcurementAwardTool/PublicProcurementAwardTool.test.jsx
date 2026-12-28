// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicProcurementAwardTool from './PublicProcurementAwardTool.jsx';
import { clearLocalState, resetMemoryFallbackForTests } from './storage.js';

function renderTool(props = {}) {
  return render(
    <MemoryRouter>
      <PublicProcurementAwardTool referenceDate="2026-12-28" {...props} />
    </MemoryRouter>,
  );
}

describe('PublicProcurementAwardTool UI', () => {
  beforeEach(() => {
    resetMemoryFallbackForTests();
    clearLocalState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-impersonation banner, and keyboard-accessible tabs', () => {
    renderTool();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByText(/Not a government service or legal determination/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Authority & Pathway/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const secondTab = screen.getByRole('tab', { name: /2\. Stages & Checklist/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Document Preparation Checklist/i)).toBeTruthy();

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /5\. Safe Escalation & Glossary/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches authority routing dynamically across local body and state variations', () => {
    renderTool();
    fireEvent.change(screen.getByLabelText(/Local body type/i), {
      target: { value: 'cantonment_board' },
    });
    expect(screen.getByText(/Cantonment Board CEO — Ministry of Defence/i)).toBeTruthy();
    expect(screen.getAllByText(/eChhawani/i).length).toBeGreaterThan(0);
  });

  it('supports Hindi language switching, offline banner, loading, and error retry states', () => {
    const { unmount } = renderTool();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/यह सरकारी सेवा या कानूनी निर्णय नहीं है/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/ऑफ़लाइन दृश्य परीक्षण/i));
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    unmount();

    const { unmount: unmountLoad } = renderTool({ initialStatus: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading procurement guidance');
    unmountLoad();

    renderTool({ initialStatus: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('PPAT_VIEW_ERROR');
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Jurisdiction & Award Decision Points/i)).toBeTruthy();
  });

  it('shows validation error, auto-redacts PII on local save, and keeps correction draft non-transmitted', () => {
    renderTool({ initialTab: 'notebook' });
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Query Entry Locally/i }));
    expect(screen.getByRole('alert').textContent).toContain('masked tender/award reference');

    fireEvent.change(screen.getByLabelText(/Masked Tender \/ AOC reference/i), {
      target: { value: 'AOC-WARD07-XXXX' },
    });
    fireEvent.change(screen.getByLabelText(/Factual observation/i), {
      target: { value: 'Award summary missing BOQ PDF. Contact phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Query Entry Locally/i }));

    expect(screen.getByText(/Saved locally in your browser/i)).toBeTruthy();
    expect(screen.getAllByText(/\[REDACTED_PHONE\]/).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/Non-Transmitted Citizen Query \/ RTI Preparation Sheet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Factual discrepancy description/i), {
      target: { value: 'Portal link redirects to a new page after migration; email test@example.com.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare Redacted Correction Draft/i }));
    expect(screen.getAllByText(/transmitted: false/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/test@example\.com/)).toBeNull();
  });

  it('recovers gracefully from corrupt localStorage payload', () => {
    window.localStorage.setItem('chs.public_procurement_award_tool.v1', '{bad-json');
    renderTool();
    expect(screen.getByText(/Local storage reset safely/i)).toBeTruthy();
  });

  it('renders empty state in sources directory when filter matches nothing', () => {
    renderTool({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search authority or portal/i), {
      target: { value: 'no-matching-portal-xyz' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
  });
});
