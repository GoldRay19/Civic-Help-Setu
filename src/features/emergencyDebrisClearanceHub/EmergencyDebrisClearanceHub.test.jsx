// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDebrisClearanceHub from './EmergencyDebrisClearanceHub.jsx';
import { clearLocalReports } from './storage.js';

afterEach(() => {
  cleanup();
  clearLocalReports();
});

function renderHub() {
  return render(
    <MemoryRouter>
      <EmergencyDebrisClearanceHub />
    </MemoryRouter>,
  );
}

describe('EmergencyDebrisClearanceHub UI workflows', () => {
  it('supports keyboard tab navigation across sections', () => {
    renderHub();
    const boardTab = screen.getByRole('tab', { name: /Coordination board/i });
    const reportTab = screen.getByRole('tab', { name: /Report blockage/i });
    const glossaryTab = screen.getByRole('tab', { name: /Safety & glossary/i });

    boardTab.focus();
    fireEvent.keyDown(boardTab, { key: 'ArrowRight' });
    expect(reportTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(reportTab, { key: 'End' });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(boardTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches cleanly between loading, empty, error, stale-data, and unavailable-source states', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: 'Loading' }));
    expect(screen.getByText(/Loading coordination records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Error' }));
    expect(screen.getByText(/Unable to load clearance coordination feed/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading hub/i }));
    expect(screen.getByRole('heading', { name: /Coordination board/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Empty' }));
    expect(screen.getByText(/No blocked-access reports available/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Stale data' }));
    expect(screen.getByText(/Stale data notice/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Unavailable source' }));
    expect(screen.getByText(/Upstream source unavailable/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /CPGRAMS/i })).toBeTruthy();
  });

  it('separates routine maintenance from the default emergency coordination board', () => {
    renderHub();
    const boardPanel = screen.getByRole('tabpanel', { name: /Coordination board/i });
    expect(
      within(boardPanel).queryByText(/Routine leaf litter and light kerb silt/i),
    ).toBeNull();

    fireEvent.change(screen.getByLabelText(/Queue view/i), {
      target: { value: 'routine_only' },
    });
    expect(
      within(boardPanel).getByText(/Routine leaf litter and light kerb silt/i),
    ).toBeTruthy();
  });

  it('validates insufficient location detail and saves a redacted multi-agency emergency report', () => {
    renderHub();
    fireEvent.click(screen.getByRole('tab', { name: /Report blockage/i }));

    // Trigger inline validation failure with vague location
    fireEvent.change(screen.getByLabelText(/Ward \/ locality/i), { target: { value: 'road' } });
    fireEvent.change(screen.getByLabelText(/Nearest public landmark/i), {
      target: { value: 'near tree' },
    });
    fireEvent.change(screen.getByLabelText(/What is blocked/i), {
      target: { value: 'Blocked somewhere' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local coordination report/i }));
    expect(screen.getByText(/Please fix the highlighted fields/i)).toBeTruthy();

    // Fill valid multi-agency report including sensitive route wording & unsafe instruction
    fireEvent.change(screen.getByLabelText(/Ward \/ locality/i), {
      target: { value: 'Ward 18 — Hospital approach area' },
    });
    fireEvent.change(screen.getByLabelText(/Nearest public landmark/i), {
      target: { value: 'Opposite government district school junction' },
    });
    fireEvent.change(screen.getByLabelText(/Blocked public asset/i), {
      target: { value: 'storm_drain' },
    });
    fireEvent.change(screen.getByLabelText(/Road \/ custodian class/i), {
      target: { value: 'state_highway_pwd' },
    });
    fireEvent.click(screen.getByLabelText(/May block fire, ambulance, or rescue access/i));
    fireEvent.change(screen.getByLabelText(/What is blocked/i), {
      target: {
        value: 'Flood silt blocks drain and ambulance bay corridor near 21.49, 86.93.',
      },
    });
    fireEvent.change(screen.getByLabelText(/Official portal reference already issued/i), {
      target: { value: 'GRV-2026-4321' },
    });
    fireEvent.click(screen.getByLabelText(/observed this issue from a safe public distance/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local coordination report/i }));

    expect(screen.getByText(/NOT_SUBMITTED_LOCAL_ONLY/i)).toBeTruthy();

    // Return to board and inspect saved local packet
    fireEvent.click(screen.getByRole('tab', { name: /Coordination board/i }));
    expect(screen.getAllByText(/••••4321/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/ambulance bay corridor/i)).toBeNull();
    expect(screen.queryByText(/21\.49, 86\.93/)).toBeNull();
  });

  it('toggles low-bandwidth mode and renders official source metadata', () => {
    renderHub();
    const toggle = screen.getByRole('button', { name: /Low-bandwidth mode: Off/i });
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Low-bandwidth mode: On/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Official sources/i }));
    expect(screen.getByText('https://nhai.gov.in/')).toBeTruthy();
    expect(screen.getAllByText('https://works.odisha.gov.in/')).toHaveLength(2);
    expect(screen.getByText('https://www.ommas.nic.in/')).toBeTruthy();
  });
});
