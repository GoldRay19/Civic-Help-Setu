// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoadSafetyBlackspotWorkflow from './RoadSafetyBlackspotWorkflow.jsx';
import { clearWorkflowState } from './storage.js';

describe('RoadSafetyBlackspotWorkflow UI', () => {
  beforeEach(() => {
    clearWorkflowState();
  });

  afterEach(() => {
    cleanup();
    clearWorkflowState();
  });

  it('renders safeguards, offline coordinate grid, validation errors, and saves a redacted local draft', () => {
    render(
      <MemoryRouter>
        <RoadSafetyBlackspotWorkflow />
      </MemoryRouter>
    );

    expect(screen.getByText(/Independent Informational Tool/i)).toBeTruthy();
    expect(screen.getByRole('application', { name: /Coordinate grid/i })).toBeTruthy();

    // Validation failure on empty required fields
    fireEvent.click(screen.getByRole('button', { name: /Save Local Observation/i }));
    expect(screen.getByText(/Please fix the highlighted field/i)).toBeTruthy();

    // Fill valid draft with sensitive pattern to verify privacy shield warning
    fireEvent.change(screen.getByLabelText(/Landmark, junction, or chainage/i), {
      target: { value: 'Sector 4 bypass junction near KM 14+200' },
    });
    fireEvent.change(screen.getByLabelText(/Factual hazard description/i), {
      target: { value: 'Missing curve chevrons and dark pole; saw car MH 12 AB 1234' },
    });
    expect(screen.getByText(/Privacy shield active/i)).toBeTruthy();

    // Place pin via keyboard ArrowRight
    const grid = screen.getByRole('application', { name: /Coordinate grid/i });
    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(screen.getByText(/Active coordinates:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Observation/i }));
    expect(screen.getByText(/Saved locally/i)).toBeTruthy();
  });

  it('switches tabs via keyboard arrows and displays authority routing, clusters, sources, and error/loading states', () => {
    render(
      <MemoryRouter>
        <RoadSafetyBlackspotWorkflow />
      </MemoryRouter>
    );

    const captureTab = screen.getByRole('tab', { name: /Map & Report/i });
    fireEvent.keyDown(captureTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Transparent Authority Routing/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Duplicate Clusters/i }));
    expect(screen.getByText(/Duplicate Clustering Explorer/i)).toBeTruthy();
    expect(screen.getByText(/Unmapped \(manual review\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByText(/Official Sources & Freshness Audit/i)).toBeTruthy();
    expect(screen.getAllByText(/Stale \(>180d\)/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Preview error state/i }));
    expect(screen.getByText(/Live authority directory unavailable/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry and use offline snapshot/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('supports Hindi language toggle and immediate life-safety emergency notice', () => {
    render(
      <MemoryRouter>
        <RoadSafetyBlackspotWorkflow />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', { name: /सड़क सुरक्षा ब्लैकस्पॉट रिपोर्टिंग/i })
    ).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Immediate life-safety hazard/i));
    expect(screen.getByText(/112/)).toBeTruthy();
  });

  it('shows empty state when sample data is disabled and no local reports exist', () => {
    render(
      <MemoryRouter>
        <RoadSafetyBlackspotWorkflow initialTab="clusters" />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByLabelText(/Show illustrative sample reports/i));
    expect(screen.getByText(/No reports to cluster yet/i)).toBeTruthy();
  });
});
