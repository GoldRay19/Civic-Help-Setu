// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { WETLAND_RECORDS } from './catalog';
import WetlandBoundaryNotificationHub from './WetlandBoundaryNotificationHub.jsx';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <WetlandBoundaryNotificationHub {...props} />
    </MemoryRouter>,
  );
}

describe('WetlandBoundaryNotificationHub integration journeys (#6208)', () => {
  it('completes the primary discovery, comparison, history, checklist, translation, and print journey', async () => {
    renderHub();

    // Filter to amended notifications -> selects Vellar Wetland (Cuddalore)
    fireEvent.change(screen.getByLabelText('Notification stage'), {
      target: { value: 'amended' },
    });
    expect(screen.getByText(/Showing/i).textContent).toContain('1');
    expect(screen.getAllByText(/Overlapping name/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Map issue flagged: INCONSISTENT/i)).toBeTruthy();

    // Switch to Compare Versions tab via keyboard navigation (ArrowRight)
    const overviewTab = screen.getByRole('tab', { name: /Overview & Sources/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Draft vs\. Final \/ Amended Boundary Comparison/i })).toBeTruthy();
    expect(screen.getByText(/\+18\.7 ha/)).toBeTruthy();
    expect(screen.getByText('S.No. 107/3')).toBeTruthy();

    // Consultations & History tab shows changed hearing/deadline dates
    fireEvent.click(screen.getByRole('tab', { name: /Consultations & History/i }));
    expect(screen.getAllByText(/Date changed/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/2026-10-12/)).toBeTruthy();
    expect(screen.getByText(/2026-10-26/)).toBeTruthy();

    // Checklist tab persists progress and flags sensitive ecological notes
    fireEvent.click(screen.getByRole('tab', { name: /Prepare Objection/i }));
    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(screen.getByText(/1 of 7/i)).toBeTruthy();

    const notesBox = screen.getByLabelText(/Private local notes/i);
    fireEvent.change(notesBox, {
      target: { value: 'Sensitive nesting site near 11.43219, 79.87654' },
    });
    expect(screen.getByText(/Privacy & sensitive coordinate check/i)).toBeTruthy();

    // Switch language to Hindi -> shows unreviewed translation warning banner
    fireEvent.change(screen.getByLabelText(/Interface language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/Translation review warning/i)).toBeTruthy();
    expect(screen.getAllByText(/Pending expert review/i).length).toBeGreaterThanOrEqual(1);

    // Print Summary tab excludes private notes from community meeting handout
    fireEvent.click(screen.getByRole('tab', { name: /प्रिंट सारांश/i }));
    expect(screen.getByText(/Community Meeting Summary — Vellar Wetland/i)).toBeTruthy();
    expect(screen.queryByText(/11\.43219/)).toBeNull();
  });

  it('handles failed source retrieval with error recovery and retry', async () => {
    let attempt = 0;
    const loadRecords = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error('Upstream wetland portal timed out');
      }
      return WETLAND_RECORDS;
    });

    renderHub({ loadRecords });

    // Loading state appears first
    expect(screen.getByText(/Loading wetland notification records/i)).toBeTruthy();

    // Error state with clear guidance and retry
    await waitFor(() => {
      expect(screen.getByText(/Could not load wetland notification records/i)).toBeTruthy();
    });
    expect(screen.getByText(/Upstream wetland portal timed out/i)).toBeTruthy();

    // Retry succeeds
    fireEvent.click(screen.getByRole('button', { name: /Retry loading records/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Ashtamudi Wetland/i })).toBeTruthy();
    });
    expect(loadRecords).toHaveBeenCalledTimes(2);
  });

  it('shows stale-data, missing-map, and unavailable-source alerts and supports empty reset', () => {
    renderHub();

    // Select Nagapattinam Vellar Wetland (distinct from Cuddalore record)
    fireEvent.click(screen.getByRole('button', { name: /DEMO-TN-NAG-002/i }));
    expect(screen.getByText(/Source currently unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Stale or unconfirmed verification \(stale\)/i)).toBeTruthy();
    expect(screen.getByText(/Map issue flagged: MISSING/i)).toBeTruthy();

    // Empty search state and reset recovery
    fireEvent.change(screen.getByLabelText(/Search by name/i), {
      target: { value: 'nonexistent-wetland-xyz' },
    });
    expect(screen.getByText(/No wetland records match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getByText(/Showing/i).textContent).toContain(String(WETLAND_RECORDS.length));
  });

  it('preserves withdrawn and superseded records and allows jumping back to current version', () => {
    renderHub();

    fireEvent.click(screen.getByRole('button', { name: /Kuttanad Pocket Wetland/i }));
    expect(screen.getByText(/Notice withdrawn/i)).toBeTruthy();

    // Inspect superseded draft with unreadable scan
    fireEvent.change(screen.getByLabelText('Notification version'), {
      target: { value: 'demo-kuttanad-v1-draft' },
    });
    expect(screen.getByText(/Viewing historical \/ superseded version/i)).toBeTruthy();
    expect(screen.getByText(/Map issue flagged: UNREADABLE/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Jump to current version/i }));
    expect(screen.getByText(/Notice withdrawn/i)).toBeTruthy();
  });
});
