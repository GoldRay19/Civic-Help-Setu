// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RuralWaterAssetRepairTracker from './RuralWaterAssetRepairTracker.jsx';
import { clearReportDrafts } from './storage.js';

afterEach(() => {
  cleanup();
  clearReportDrafts();
});

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <RuralWaterAssetRepairTracker {...props} />
    </MemoryRouter>,
  );
}

describe('RuralWaterAssetRepairTracker', () => {
  it('renders single heading, provenance notice, duplicate badges, and ownership certainty badges', () => {
    renderTracker();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Public Handpump & Rural Drinking Water Asset Repair Tracker/i)).toBeTruthy();
    expect(screen.getByText(/illustrative demo entries/i)).toBeTruthy();
    expect(screen.getAllByText(/Possible Duplicate/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Ownership Disputed').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Shared / Overlapping Duties').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Ownership Unverified').length).toBeGreaterThanOrEqual(2);
  });

  it('filters directory to flagged duplicates and disputed ownership', () => {
    renderTracker();
    fireEvent.click(screen.getByLabelText(/Only flagged duplicates/i));
    expect(screen.getByText('Hanuman Chowk India Mark-II Handpump')).toBeTruthy();
    expect(screen.queryByText('Panchayat Bhawan Solar Pump Standpost')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    fireEvent.change(screen.getByLabelText(/Ownership certainty/i), {
      target: { value: 'disputed' },
    });
    expect(screen.getByText('Bus Stop Road Community Borewell Handpump')).toBeTruthy();
    expect(screen.queryByText('Hanuman Chowk India Mark-II Handpump')).toBeNull();
  });

  it('shows duplicate clusters and uncertain ownership resolution steps in review tab', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Duplicates & Ownership/i }));
    expect(screen.getByText(/Potential Duplicate Clusters \(1\)/i)).toBeTruthy();
    expect(
      screen.getByText(/Assets with Uncertain, Shared, or Disputed Ownership \(3\)/i),
    ).toBeTruthy();
    expect(screen.getByText(/Do not accept verbal refusal based on boundary disputes/i)).toBeTruthy();
  });

  it('prepares, redacts, coarsens, saves offline, and updates tracking milestone for a report draft', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Prepare Offline Report/i }));

    fireEvent.change(screen.getByLabelText(/Reported condition/i), {
      target: { value: 'contaminated' },
    });
    fireEvent.change(screen.getByLabelText(/Optional public-landmark latitude/i), {
      target: { value: '25.624891' },
    });
    fireEvent.change(screen.getByLabelText(/Optional public-landmark longitude/i), {
      target: { value: '80.423918' },
    });
    fireEvent.change(screen.getByLabelText(/Issue description/i), {
      target: { value: 'Yellow turbid water near school; call 9876543210 for info.' },
    });
    expect(screen.getByText(/Privacy redaction preview/i)).toBeTruthy();
    expect(screen.getByText(/~1.1 km GP grid \(25\.62, 80\.42\)/i)).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText(/excludes resident names, personal phone numbers/i),
    );
    fireEvent.click(screen.getByRole('button', { name: /Save Offline Repair Draft/i }));

    expect(screen.getByText(/Prepared Local Repair Memo/i)).toBeTruthy();
    expect(screen.getByText(/Saved Offline Drafts & Local Tracking \(1\)/i)).toBeTruthy();
    const memoBlock = document.querySelector('.rwrt-code-block');
    expect(memoBlock?.textContent).not.toContain('9876543210');
    expect(memoBlock?.textContent).toContain('[REDACTED_PHONE]');
    const savedList = document.querySelector('.rwrt-draft-list');
    expect(savedList?.textContent).not.toContain('9876543210');

    fireEvent.change(screen.getByLabelText(/Update local status/i), {
      target: { value: 'docket_logged' },
    });
    fireEvent.change(screen.getByLabelText(/Docket ref \(masked\)/i), {
      target: { value: 'PHED-2026-5544' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Status/i }));
    expect(screen.getByText(/Docket ••••5544/i)).toBeTruthy();
  });

  it('warns residents when an unlisted report resembles an existing asset', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Prepare Offline Report/i }));
    fireEvent.click(screen.getByLabelText(/Unlisted rural water asset/i));

    fireEvent.change(screen.getByLabelText(/Public landmark \/ asset name/i), {
      target: { value: 'Temple Square HP' },
    });
    fireEvent.change(screen.getByLabelText(/Gram Panchayat/i), {
      target: { value: 'Semri (Demo GP)' },
    });
    expect(screen.getByText(/Possible matching asset already listed/i)).toBeTruthy();
  });
});
