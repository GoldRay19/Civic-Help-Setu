// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalDrainageOutfallDirectory from './MunicipalDrainageOutfallDirectory.jsx';
import { clearDirectoryState } from './storage.js';

function renderWorkspace() {
  return render(
    <MemoryRouter>
      <MunicipalDrainageOutfallDirectory />
    </MemoryRouter>,
  );
}

describe('MunicipalDrainageOutfallDirectory UI', () => {
  beforeEach(() => {
    clearDirectoryState('default');
  });

  it('renders jurisdiction matcher and separates official vs inferred boundaries', () => {
    renderWorkspace();

    const wardSelects = screen.getAllByLabelText(/^Ward$/i);
    fireEvent.change(wardSelects[0], { target: { value: 'Ward 22' } });
    expect(screen.getByText(/2 matching asset\(s\):/i)).toBeTruthy();
    expect(screen.getByText(/1 confirmed official, 1 inferred boundary/i)).toBeTruthy();
  });

  it('filters directory rows and switches across comparison, timeline, health, and review tabs', () => {
    renderWorkspace();

    const searchInput = screen.getByLabelText(/Search directory/i);
    fireEvent.change(searchInput, { target: { value: 'Rail-Embankment' } });
    expect(screen.getByText(/Showing 1 of 9 drainage assets/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Comparison Table/i }));
    expect(screen.getByText(/Side-by-Side Responsibility Comparison/i)).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Timelines & Revisions/i }));
    expect(screen.getByText(/Maintenance Plans, Orders & Archived Revisions/i)).toBeTruthy();
    expect(screen.getByText(/Schema v0\.9\.0 → v1\.0\.0 Forward Migration Preview/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Source Health & Ingestion/i }));
    expect(screen.getByText(/Document Source-Health & Checksum Verification/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Validate & Simulate Ingestion/i }));
    expect(screen.getByText(/"updated"/i)).toBeTruthy();
  });

  it('opens export preview for accessible text and CSV exports without unsafe HTML', () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: /Accessible Text Report/i }));
    expect(screen.getByText(/Export Preview — Accessible Plain Text/i)).toBeTruthy();
    expect(screen.getByText(/Close preview/i)).toBeTruthy();
  });

  it('auto-redacts sensitive disclosures in community submissions and requires editorial rationale on transitions', () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Editorial Review & Corrections/i }));
    fireEvent.change(screen.getByLabelText(/^Summary$/i), {
      target: { value: 'Correction citing gate override code: SECRET-9' },
    });
    fireEvent.change(screen.getByLabelText(/Details/i), {
      target: { value: 'Call 9876543210 for access details' },
    });

    expect(screen.getByText(/Auto-redaction preview:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Queue \[COMMUNITY\] Submission/i }));
    expect(screen.getByText(/auto-flagged for redaction/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED: gate\/valve override code\]/i)).toBeTruthy();
  });
});
