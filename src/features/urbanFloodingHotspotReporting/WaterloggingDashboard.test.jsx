// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WaterloggingDashboard from './WaterloggingDashboard.jsx';
import { clearLocalState } from './storage.js';

afterEach(() => {
  cleanup();
  clearLocalState('guest');
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

function renderDashboard() {
  return render(
    <MemoryRouter>
      <WaterloggingDashboard />
    </MemoryRouter>
  );
}

describe('WaterloggingDashboard accessibility, workflows, and transparency', () => {
  it('renders single h1, scope disclaimer, KPI summary, and conflicting/incomplete disclosures', () => {
    renderDashboard();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note', { name: /scope and emergency disclaimer/i }).textContent).toMatch(
      /not a government service/i
    );
    expect(screen.getByText(/Conflicting official data — both claims shown/i)).toBeTruthy();
    expect(screen.getAllByText(/Unverified \(stale downgrade\)/i).length).toBeGreaterThan(0);
    // Sensitive demo submission must never expose redacted internals on the public board
    expect(screen.queryByText(/DEMO-SENSITIVE-001/)).toBeNull();
  });

  it('supports keyboard ArrowRight / ArrowLeft / Home / End tab navigation', () => {
    renderDashboard();
    const trendsTab = screen.getByRole('tab', { name: /hotspots & ward trends/i });
    trendsTab.focus();
    fireEvent.keyDown(trendsTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /state & district rules/i }).getAttribute('aria-selected')).toBe('true');

    const jurTab = screen.getByRole('tab', { name: /state & district rules/i });
    fireEvent.keyDown(jurTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: /report waterlogging/i }).getAttribute('aria-selected')).toBe('true');

    const repTab = screen.getByRole('tab', { name: /report waterlogging/i });
    fireEvent.keyDown(repTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /outdated info & privacy/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('toggles between accessible list view and coarse SVG coordinate grid with keyboard selection', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('button', { name: /coarse coordinate grid/i }));
    expect(screen.getByRole('img', { name: /schematic coarse coordinate grid/i })).toBeTruthy();

    const delhiMarker = screen.getByRole('button', { name: /Delhi \(NCT\) South Delhi Ward 158/i });
    fireEvent.keyDown(delhiMarker, { key: 'Enter' });
    expect(screen.getByText(/Conflicting official claims:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /list \/ table view/i }));
    expect(screen.getByText(/Deduplicated Incident Clusters/i)).toBeTruthy();
  });

  it('handles loading, error + retry, and empty filter states cleanly', async () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('button', { name: /test error state/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Simulated data load interruption/i);

    fireEvent.click(screen.getByRole('button', { name: /retry load/i }));
    expect(screen.getByRole('tab', { name: /hotspots & ward trends/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /refresh snapshot/i }));
    expect(screen.getByText(/Loading local dashboard snapshot/i)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /hotspots & ward trends/i })).toBeTruthy();
    });

    // Empty filter state
    fireEvent.change(screen.getByLabelText(/filter by state & district/i), {
      target: { value: 'up-lucknow' },
    });
    fireEvent.change(screen.getByLabelText(/filter by hotspot \/ data status/i), {
      target: { value: 'recurring' },
    });
    expect(screen.getByText(/No wards match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
    expect(screen.getAllByText(/E Ward \(Byculla \/ Mazgaon area\)/i).length).toBeGreaterThan(0);
  });

  it('validates the 4-step report wizard, previews duplicates, and withholds sensitive drafts', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('tab', { name: /report waterlogging/i }));

    // Step 1 half-coordinate validation
    fireEvent.change(screen.getByLabelText(/coarse latitude/i), { target: { value: '18.972' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/both latitude and longitude/i);

    // Fix coordinates so it matches DEMO-MH-001/002 on duplicate preview
    fireEvent.change(screen.getByLabelText(/coarse longitude/i), { target: { value: '72.835' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    // Step 2: matching date & obstruction
    fireEvent.change(screen.getByLabelText(/observation date/i), { target: { value: '2026-12-21' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    // Step 3: privacy & evidence warning visible
    expect(screen.getByText(/EXIF\/GPS metadata/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));

    // Step 4: duplicate preview identifies existing cluster members (DEMO-MH-001 & DEMO-MH-002)
    expect(screen.getAllByText(/Likely duplicate/i)).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /save local report draft/i }));
    expect(screen.getByText(/Report saved locally/i)).toBeTruthy();

    // Submit a draft containing PII -> withheld notice
    fireEvent.change(screen.getByLabelText(/public landmark/i), { target: { value: 'Flat 99B' } });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    fireEvent.change(screen.getByLabelText(/plain observation notes/i), {
      target: { value: 'Call 9876543210 regarding waterlogging' },
    });
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    fireEvent.click(screen.getByRole('button', { name: /next step/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Sensitive data detected/i);
    fireEvent.click(screen.getByRole('button', { name: /save local report draft/i }));
    expect(screen.getByText(/withheld from public aggregation\/exports/i)).toBeTruthy();
  });

  it('shows authoritative links, freshness, and outdated-info zero-PII enforcement', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('tab', { name: /authoritative sources/i }));
    const link = screen.getAllByRole('link', { name: /ndma\.gov\.in/i })[0];
    expect(link.getAttribute('href')).toBe('https://ndma.gov.in/');

    fireEvent.click(screen.getByRole('tab', { name: /outdated info & privacy/i }));
    fireEvent.change(screen.getByLabelText(/what is outdated or conflicting/i), {
      target: { value: 'Contact me on 9876543210 for updated link' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save correction receipt locally/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Remove personal or sensitive data/i);

    fireEvent.change(screen.getByLabelText(/what is outdated or conflicting/i), {
      target: { value: 'Municipal monsoon portal notice moved to a newer version.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save correction receipt locally/i }));
    expect(screen.getAllByText(/UFHR-COR-/i).length).toBeGreaterThan(0);
  });
});
