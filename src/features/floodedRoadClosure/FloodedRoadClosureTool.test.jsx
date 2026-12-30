// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FloodedRoadClosureTool from './FloodedRoadClosureTool.jsx';
import { clearWorkspaceState } from './storage.js';

const TEST_STORAGE_KEY = 'tool-ui-test';

beforeEach(() => {
  clearWorkspaceState(TEST_STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  clearWorkspaceState(TEST_STORAGE_KEY);
});

describe('FloodedRoadClosureTool', () => {
  it('renders single h1, safety warnings, official source provenance, stale and conflicting badges', () => {
    const { container } = render(<FloodedRoadClosureTool storageKey={TEST_STORAGE_KEY} />);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Never Enter Flooded Roads or Underpasses/i)).toBeTruthy();
    expect(screen.getByText(/never generates safe routes/i)).toBeTruthy();
    expect(screen.getAllByText(/2 reports clustered/i)).toHaveLength(2);
    expect(screen.getAllByText(/Conflicting updates/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Stale/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard arrow-key navigation between tabs', () => {
    render(<FloodedRoadClosureTool storageKey={TEST_STORAGE_KEY} />);
    const boardTab = screen.getByRole('tab', { name: 'Status Board' });
    boardTab.focus();
    fireEvent.keyDown(boardTab, { key: 'ArrowRight' });
    const reportTab = screen.getByRole('tab', { name: 'Report Hazard' });
    expect(reportTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(reportTab);

    fireEvent.keyDown(reportTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: 'Official Sources & Safety' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Source Ownership, Update Process & Limitations/i)).toBeTruthy();
  });

  it('validates and submits a privacy-minimized unverified report and clusters duplicates', () => {
    render(<FloodedRoadClosureTool storageKey={TEST_STORAGE_KEY} initialTab="report" />);

    fireEvent.click(screen.getByRole('button', { name: /Save unverified report locally/i }));
    expect(screen.getByRole('alert').textContent).toContain('at least 4 characters');

    fireEvent.change(screen.getByLabelText(/Approximate road, landmark, or underpass/i), {
      target: { value: 'Sample Railway Underpass North Approach' },
    });
    fireEvent.change(screen.getByLabelText(/Hazard type/i), {
      target: { value: 'submerged_underpass' },
    });
    fireEvent.change(screen.getByLabelText(/Optional approx. latitude/i), {
      target: { value: '19.0432' },
    });
    fireEvent.change(screen.getByLabelText(/Optional approx. longitude/i), {
      target: { value: '72.8648' },
    });
    fireEvent.change(screen.getByLabelText(/Short safety observation/i), {
      target: { value: 'Contact 9876543210; water rising near subway dip' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save unverified report locally/i }));
    const feedback = screen.getByText(/Saved locally as UNVERIFIED/i).textContent;
    expect(feedback).toContain('Sensitive details removed automatically');
    expect(feedback).toContain('Coordinates rounded to approximate grid');

    fireEvent.click(screen.getByRole('tab', { name: 'Status Board' }));
    expect(screen.getByText(/3 reports clustered/i)).toBeTruthy();
  });

  it('blocks community role from publishing official closures and allows authority supersede', () => {
    render(<FloodedRoadClosureTool storageKey={TEST_STORAGE_KEY} initialTab="authority" />);
    fireEvent.click(screen.getByRole('button', { name: /Publish official notice/i }));
    expect(screen.getByRole('alert').textContent).toContain('Only traffic, municipal');

    fireEvent.change(screen.getByLabelText(/Simulated reviewer role/i), {
      target: { value: 'traffic_police' },
    });
    fireEvent.change(screen.getByLabelText(/Supersede existing notice/i), {
      target: { value: 'demo-off-201' },
    });
    fireEvent.change(screen.getByLabelText(/Corridor \/ underpass name/i), {
      target: { value: 'Sample Railway Underpass North Approach' },
    });
    fireEvent.change(screen.getByLabelText(/Verifying authority name/i), {
      target: { value: 'Mumbai Traffic Desk' },
    });
    fireEvent.change(screen.getByLabelText(/Verification summary/i), {
      target: { value: 'Barricades checked and underpass remains closed.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Publish official notice/i }));
    expect(screen.getByText(/Published locally \(demo only\)/i)).toBeTruthy();
  });

  it('renders empty, loading, error with retry, and unavailable-source states', () => {
    render(<FloodedRoadClosureTool storageKey={TEST_STORAGE_KEY} />);

    // Empty state via filter
    fireEvent.change(screen.getByLabelText(/Search corridor or notice/i), {
      target: { value: 'zzz-no-match-zzz' },
    });
    expect(screen.getByText(/No matching closures or community observations/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText(/2 reports clustered/i)).toHaveLength(2);

    // Loading state
    fireEvent.change(screen.getByLabelText(/View state/i), { target: { value: 'loading' } });
    expect(screen.getByText(/Loading road closure records/i)).toBeTruthy();

    // Error state + retry
    fireEvent.change(screen.getByLabelText(/View state/i), { target: { value: 'error' } });
    expect(screen.getByText(/Could not load closure verification records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading offline records/i }));
    expect(screen.getAllByText(/2 reports clustered/i)).toHaveLength(2);

    // Unavailable-source state
    fireEvent.change(screen.getByLabelText(/View state/i), { target: { value: 'unavailable-source' } });
    expect(screen.getByRole('heading', { name: /Official closure source is unavailable/i })).toBeTruthy();
    expect(screen.getAllByText(/Route guidance blocked \(source unavailable\)/i).length).toBeGreaterThan(0);
  });
});
