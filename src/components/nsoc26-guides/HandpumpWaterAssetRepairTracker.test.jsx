// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import HandpumpWaterAssetRepairTracker from './HandpumpWaterAssetRepairTracker.jsx';
import guide from '../../data/nsoc26-guides/public-handpump-rural-water-repair-tracker.js';

describe('HandpumpWaterAssetRepairTracker', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders directory, illustrative data warning, provenance metadata, and uncertain ownership guidance', () => {
    render(<HandpumpWaterAssetRepairTracker guide={guide} />);

    expect(screen.getByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getByText(/illustrative reference records/i)).toBeTruthy();
    expect(screen.getByText(/Showing 5 of 5 asset records/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Ownership certainty'), { target: { value: 'disputed' } });
    expect(screen.getByText(/Showing 1 of 5 asset records/i)).toBeTruthy();
    expect(screen.getByText(/Uncertain \/ disputed ownership:/i)).toBeTruthy();
    expect(screen.getByText(/Provenance metadata:/i)).toBeTruthy();
  });

  it('prepares a contaminated report offline, warns on sensitive data, and saves redacted report', () => {
    render(<HandpumpWaterAssetRepairTracker guide={guide} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Prepare report' })[0]);
    fireEvent.change(screen.getByLabelText('Issue category'), { target: { value: 'contaminated' } });
    expect(screen.getByText(/Do not drink or cook with suspected contaminated water/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Asset name'), { target: { value: 'Bazaar Crossing Pump' } });
    fireEvent.change(screen.getByLabelText(/Public landmark/i), { target: { value: 'Near haat ground' } });
    fireEvent.change(screen.getByLabelText(/Factual observation/i), {
      target: { value: 'Muddy water; call 9876543210 near 25.78123, 81.11456' },
    });

    expect(screen.getByText(/Privacy check warning:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save to offline queue' }));

    expect(screen.getByText(/Saved repair reports/i)).toBeTruthy();
    expect(screen.getAllByText(/Queued offline/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-COORDS\]/)).toBeTruthy();
  });

  it('flags duplicate assets and escalates conflicting ownership to disputed on add', () => {
    render(<HandpumpWaterAssetRepairTracker guide={guide} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add / check asset' }));
    fireEvent.change(screen.getByLabelText('Asset name'), { target: { value: 'Primary School Junction Handpump' } });
    fireEvent.change(screen.getByLabelText('Asset code (if visible)'), { target: { value: 'REF-UP-FAT-HP-01' } });
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Fatehpur' } });
    fireEvent.change(screen.getByLabelText('Public landmark'), { target: { value: 'School gate' } });
    fireEvent.change(screen.getByLabelText('Ownership certainty'), { target: { value: 'confirmed' } });
    fireEvent.change(screen.getByLabelText('Primary department'), { target: { value: 'dept-phed-rwss' } });

    expect(screen.getByText(/Duplicate check alert/i)).toBeTruthy();
    expect(screen.getByText(/Ownership conflict \(will flag disputed\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save local asset record' }));
    expect(screen.getByText(/ownership escalated to disputed/i)).toBeTruthy();
    expect(screen.getByText(/Showing 6 of 6 asset records/i)).toBeTruthy();
  });
});
