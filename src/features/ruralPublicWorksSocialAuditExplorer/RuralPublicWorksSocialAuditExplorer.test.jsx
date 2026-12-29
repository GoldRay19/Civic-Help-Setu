// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RuralPublicWorksSocialAuditExplorer from './RuralPublicWorksSocialAuditExplorer.jsx';
import { clearAllExplorerData } from './storage.js';

function renderExplorer(props = {}) {
  return render(
    <MemoryRouter>
      <RuralPublicWorksSocialAuditExplorer {...props} />
    </MemoryRouter>,
  );
}

describe('RuralPublicWorksSocialAuditExplorer interactive workflow (#7494)', () => {
  beforeEach(() => {
    clearAllExplorerData();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    cleanup();
  });

  it('filters packets, shows empty state, expands document trail, and resets filters', () => {
    renderExplorer();

    expect(screen.getByText(/illustrative sample packets\./i)).toBeTruthy();
    expect(screen.getByText(/Village Check Dam Desilting/i)).toBeTruthy();
    expect(screen.getByText(/Document Provenance & Inspection Checks/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Discrepancies only/i));
    expect(screen.queryByText(/Village Check Dam Desilting/i)).toBeNull();
    expect(screen.getByText(/Gravel Link Road & Box Culvert/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Inspect documents \(5\)/i }));
    expect(screen.getByText(/Published MB extract shows lower compacted stretch/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search packets or documents/i), {
      target: { value: 'no-match-term-999' },
    });
    expect(screen.getByText(/No matching document packets/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Show all packets/i }));
    expect(screen.getByText(/Village Check Dam Desilting/i)).toBeTruthy();
  });

  it('navigates tabs with keyboard and shows unverified state fallback warning in Workflow tab', () => {
    renderExplorer();

    const explorerTab = screen.getByRole('tab', { name: /Document Explorer/i });
    explorerTab.focus();
    fireEvent.keyDown(explorerTab, { key: 'ArrowRight' });

    const workflowTab = screen.getByRole('tab', { name: /Workflow & Authorities/i });
    expect(workflowTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/State \/ UT Jurisdiction/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/unverified in this catalog/i)).toBeTruthy();
  });

  it('redacts PII in unverified community reports and keeps them separate from official counts', () => {
    renderExplorer({ initialTab: 'community' });

    const summaryBox = screen.getByLabelText(/Non-personal observation summary/i);
    fireEvent.change(summaryBox, {
      target: { value: 'Board missing; call 9876543210; Beneficiary: Private Citizen' },
    });
    expect(screen.getByText(/Auto-redaction active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Unverified Note Locally/i }));
    expect(screen.getByText(/UNVERIFIED COMMUNITY REPORT/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-NAME\]/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    // Switch back to Document Explorer and confirm segregation chip & unchanged catalog count
    fireEvent.click(screen.getByRole('tab', { name: /Document Explorer/i }));
    expect(screen.getByText(/1 unverified community note\(s\) kept separate/i)).toBeTruthy();
    expect(screen.getByText(/excluded from official counts/i)).toBeTruthy();
  });

  it('persists document inspection checklist locally and clears all data on request', () => {
    const first = renderExplorer({ initialTab: 'checklists' });
    const checkbox = screen.getByLabelText(/Measurement Book \(MB\) Extract/i);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    first.unmount();

    renderExplorer({ initialTab: 'checklists' });
    expect(screen.getByLabelText(/Measurement Book \(MB\) Extract/i).checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByLabelText(/Measurement Book \(MB\) Extract/i).checked).toBe(false);
  });

  it('validates and saves source correction draft locally', () => {
    renderExplorer({ initialTab: 'sources' });

    fireEvent.click(screen.getByRole('button', { name: /Save Correction Draft/i }));
    expect(screen.getByText(/at least 12 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Suggested Official HTTPS URL/i), {
      target: { value: 'https://untrusted.example.com/' },
    });
    fireEvent.change(screen.getByLabelText(/Description \(non-personal\)/i), {
      target: { value: 'Portal link moved to a new official page.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Correction Draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/allowlisted official/i);

    fireEvent.change(screen.getByLabelText(/Suggested Official HTTPS URL/i), {
      target: { value: 'https://nrega.nic.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Correction Draft/i }));
    expect(screen.getByText(/Portal link moved to a new official page\./i)).toBeTruthy();
  });

  it('handles offline mode, error retry, and Hindi language switch', () => {
    renderExplorer({ simulateOffline: true, simulateLoadError: true });
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Could not load social audit document catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Rural Public Works Social Audit Document Explorer',
    );

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'ग्रामीण सार्वजनिक कार्य सोशल ऑडिट दस्तावेज़ एक्सप्लोरर',
    );
  });
});
