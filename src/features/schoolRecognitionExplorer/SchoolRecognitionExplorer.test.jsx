// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import SchoolRecognitionExplorer from './SchoolRecognitionExplorer.jsx';
import { clearLocalExplorerData } from './storage.js';

function renderExplorer() {
  return render(
    <MemoryRouter>
      <SchoolRecognitionExplorer />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearLocalExplorerData();
  setCurrentActor(null);
});

afterEach(() => {
  cleanup();
  clearLocalExplorerData();
  setCurrentActor(null);
});

describe('SchoolRecognitionExplorer UI workflows', () => {
  it('renders single h1, non-legal boundary notice, explicit states, and separated user observations', () => {
    renderExplorer();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Does Not Decide Legal Rights or Certify Compliance/i)).toBeTruthy();
    expect(screen.getByText(/Cross-Authority Boundary Notice/i)).toBeTruthy();
    expect(screen.getByText(/User-Submitted Observations \(Unverified — Kept Strictly Separate/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting Official Records/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Missing Update \(Do Not Infer\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Stale \(>180d/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable \/ Unpublished/i).length).toBeGreaterThan(0);
  });

  it('supports cascading jurisdiction filters and keyboard tab navigation', () => {
    renderExplorer();

    const stateSelect = screen.getByLabelText(/State \/ UT/i);
    fireEvent.change(stateSelect, { target: { value: 'Maharashtra' } });
    expect(screen.queryByText(/Cross-Authority Boundary Notice/i)).toBeNull();
    expect(screen.getAllByText(/SCH-MH-PUN-01/i).length).toBeGreaterThan(0);

    const explorerTab = screen.getByRole('tab', { name: /2\. Timeline & Records/i });
    explorerTab.focus();
    fireEvent.keyDown(explorerTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Side-by-Side Version Comparison/i })).toBeTruthy();
  });

  it('shows side-by-side version diffs and detects official status conflicts', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Compare Versions & Export/i }));
    expect(screen.getByText(/Added Renewal Conditions/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /KA State vs DEO Conflict/i }));
    expect(screen.getByText(/Official Status Conflict Detected/i)).toBeTruthy();
  });

  it('runs ingestion dry-run validation, blocks PII payloads, skips duplicates, and applies valid new versions', () => {
    renderExplorer();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Source Ingestion/i }));

    fireEvent.click(screen.getByRole('button', { name: /Rejected PII \/ Non-Gov Payload/i }));
    expect(screen.getByText(/Blocked forbidden personal-data keys/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Apply to Local Explorer Preview/i }).disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Exact Duplicate \(MH v3\.0\)/i }));
    expect(screen.getAllByText(/skip_duplicate/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Valid New Version \(MH v3\.1\)/i }));
    const applyBtn = screen.getByRole('button', { name: /Apply to Local Explorer Preview/i });
    expect(applyBtn.disabled).toBe(false);
    fireEvent.click(applyBtn);
    expect(screen.getByText(/Applied insert_new_version for doc-mh-rec-v3-1/i)).toBeTruthy();
  });

  it('redacts sensitive tokens in submitted observations and gates editorial review by admin role', async () => {
    renderExplorer();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Observations & Editorial Review/i }));

    expect(screen.getByText(/Citizen \/ Guest view: editorial review queue is read-only/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Record Decision/i })).toBeNull();

    fireEvent.change(screen.getByLabelText(/Observation Summary/i), {
      target: {
        value: 'Notice board misses renewal date; please do not call 9876543210 regarding writ petition.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Separate Observation/i }));
    expect(screen.getByText(/sensitive personal tokens redacted/i)).toBeTruthy();

    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'editor_test' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    cleanup();
    renderExplorer();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Observations & Editorial Review/i }));
    expect(screen.getByText(/Admin role active/i)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Record Decision/i }).length).toBeGreaterThan(0);
  });

  it('supports Hindi toggle and two-step delete saved local data confirmation', () => {
    renderExplorer();

    fireEvent.change(screen.getByLabelText(/^Language$/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { name: /सरकारी स्कूल मान्यता नवीनीकरण/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /सहेजा गया स्थानीय डेटा हटाएं/i }));
    const confirmBtn = screen.getByRole('button', { name: /Confirm Delete/i });
    expect(confirmBtn.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/Yes, permanently delete all local explorer data/i));
    expect(confirmBtn.disabled).toBe(false);
    fireEvent.click(confirmBtn);
    expect(screen.getByText(/All locally saved explorer observations/i)).toBeTruthy();
  });
});
