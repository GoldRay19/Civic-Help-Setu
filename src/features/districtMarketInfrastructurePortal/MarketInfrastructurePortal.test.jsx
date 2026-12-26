// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MarketInfrastructurePortal from './MarketInfrastructurePortal.jsx';
import { clearPortalState } from './storage.js';

afterEach(() => {
  cleanup();
  clearPortalState('default');
});

describe('MarketInfrastructurePortal UI (#5641)', () => {
  it('renders semantic heading, funding-vs-completion safeguards, and accessible project table', () => {
    render(<MarketInfrastructurePortal />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Funding ≠ Completion:/i)).toBeTruthy();
    expect(screen.getByText(/Data Layers Separated:/i)).toBeTruthy();
    expect(screen.getByText(/No official accreditation/i)).toBeTruthy();
    expect(screen.getByText(/Nashik APMC Cold-Chain/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting Records/i).length).toBeGreaterThan(0);
  });

  it('filters projects by search query and source health state', () => {
    render(<MarketInfrastructurePortal />);
    const healthSelect = screen.getByLabelText(/Source Health/i);
    fireEvent.change(healthSelect, { target: { value: 'conflicting' } });
    expect(screen.getByText(/Indore Mandi Quality Assaying Lab/i)).toBeTruthy();
    expect(screen.queryByText(/Nashik APMC Cold-Chain/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Nashik APMC Cold-Chain/i)).toBeTruthy();
  });

  it('opens the project lifecycle timeline, shows unavailable slots, and renders version diffs', () => {
    render(<MarketInfrastructurePortal />);
    fireEvent.click(screen.getByRole('tab', { name: /Lifecycle Timeline/i }));
    expect(screen.getByText(/5-Stage Connected Lifecycle Slots/i)).toBeTruthy();
    expect(screen.getByText(/Version Diff Viewer/i)).toBeTruthy();
    expect(screen.getByText(/39800000/)).toBeTruthy();
    expect(screen.getAllByText(/42500000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/25000000/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Select Project/i), {
      target: { value: 'PRJ-MKT-UP-002' },
    });
    expect(screen.getAllByText(/^Unavailable$/).length).toBeGreaterThanOrEqual(2);
  });

  it('enforces role boundaries on ingestion commit and correction queue review', () => {
    render(<MarketInfrastructurePortal />);

    // Public viewer cannot commit ingestion
    fireEvent.click(screen.getByRole('tab', { name: /Ingestion Lab/i }));
    const commitBtn = screen.getByRole('button', { name: /Commit ingestion batch/i });
    expect(commitBtn.disabled).toBe(true);

    // Public viewer sees queue boundary but can submit redacted public correction
    fireEvent.click(screen.getByRole('tab', { name: /Correction Queue/i }));
    expect(screen.getByText(/Access Boundary/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Factual Description/i), {
      target: {
        value: 'Opening notice missing for sector B; contact 9876543210 for details.',
      },
    });
    expect(screen.getByText(/Privacy Redaction Preview/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Queue correction request/i }));
    expect(screen.getByText(/queued under Public Submission/i)).toBeTruthy();

    // Switch role to Reviewer -> queue & audit trail become visible
    fireEvent.change(screen.getByLabelText(/Editorial Role Preview/i), {
      target: { value: 'reviewer' },
    });
    expect(screen.getByText(/Editorial Audit Trail/i)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Verify for draft/i }).length).toBeGreaterThan(0);
  });

  it('displays update frequency, source limitations, and maintenance ownership in Governance tab', () => {
    render(<MarketInfrastructurePortal />);
    fireEvent.click(screen.getByRole('tab', { name: /Governance & Export/i }));
    expect(screen.getByText(/Update Frequency & Source Health Cadence/i)).toBeTruthy();
    expect(screen.getByText(/Source Limitations/i)).toBeTruthy();
    expect(screen.getByText(/Maintenance Ownership/i)).toBeTruthy();
  });
});
