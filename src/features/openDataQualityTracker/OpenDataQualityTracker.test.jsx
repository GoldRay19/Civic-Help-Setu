// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OpenDataQualityTracker from './OpenDataQualityTracker.jsx';
import { CATALOG_DATASETS } from './catalog.js';
import { clearTrackerState } from './storage.js';

afterEach(() => {
  cleanup();
  clearTrackerState('test-journey');
  clearTrackerState('test-error');
  clearTrackerState('test-a11y');
});

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <OpenDataQualityTracker storageKeySuffix="test-journey" {...props} />
    </MemoryRouter>
  );
}

describe('OpenDataQualityTracker integration journeys (#6215)', () => {
  it('completes the primary journey: select dataset, catch PII & schema drift, anonymize, submit, track dates without claiming agency status', () => {
    renderTracker();

    // Catalogue shows current, stale, superseded and unavailable badges
    expect(screen.getAllByText('Stale verification (>180 days)').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Source unavailable').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Superseded version').length).toBeGreaterThanOrEqual(2);

    // Move to Report & PII Check for selected dataset
    const reportBtns = screen.getAllByRole('button', { name: 'Report issue for this dataset' });
    fireEvent.click(reportBtns[0]);

    // Enter neutral factual summary + CSV sample with PII and schema drift
    fireEvent.change(screen.getByLabelText('Neutral, factual issue summary'), {
      target: { value: 'Column district_code missing and legacy dist_code present in extract.' },
    });
    const dirtyCsv = [
      'state_code,state_name,dist_code,mobile',
      '27,Maharashtra,490,9876543210',
    ].join('\n');
    fireEvent.change(screen.getByLabelText('Reproducible sample (CSV or text)'), {
      target: { value: dirtyCsv },
    });

    fireEvent.click(screen.getByRole('button', { name: /Validate sample & check PII/i }));

    // PII and schema drift alerts shown
    expect(screen.getByText(/Personal or sensitive data detected/i)).toBeTruthy();
    expect(screen.getByText(/Schema change detected/i)).toBeTruthy();
    expect(screen.getByText(/Missing expected columns: district_code/i)).toBeTruthy();

    // Submitting unredacted sample is blocked
    fireEvent.click(screen.getByRole('button', { name: /Add anonymized report to local editorial queue/i }));
    expect(screen.getByText(/Potential personal or sensitive data detected in the sample/i)).toBeTruthy();

    // One-click anonymization removes sensitive column and mobile number
    fireEvent.click(screen.getByRole('button', { name: /Anonymize sample/i }));
    expect(screen.getByText(/No obvious personal identifiers detected/i)).toBeTruthy();

    // Submit anonymized report
    fireEvent.click(screen.getByRole('button', { name: /Add anonymized report to local editorial queue/i }));

    // Now on Correction Request & Tracking tab
    expect(screen.getByText('Official Feedback Channel')).toBeTruthy();
    expect(screen.getByText(/Ticket number returned\?/i)).toBeTruthy();
    expect(screen.getByText(/User-entered tracking notes only/i)).toBeTruthy();

    // Enter user tracking dates (valid chronological order)
    fireEvent.change(screen.getByLabelText('Submitted date (user-entered)'), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText('Acknowledgement date (user-entered)'), {
      target: { value: '2026-12-22' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save tracking dates locally' }));
    expect(screen.getByText(/Saved locally\. No official agency status has been claimed\./i)).toBeTruthy();

    // Public status must still show pending editorial review (NOT agency resolved/accepted)
    expect(screen.getByText(/Pending editorial review \(no public agency status\)/i)).toBeTruthy();
  });

  it('recovers from failed source retrieval and supports switching from superseded records', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Upstream catalogue gateway returned 503'))
      .mockResolvedValueOnce(CATALOG_DATASETS);

    renderTracker({ loadCatalog: loader, storageKeySuffix: 'test-error' });

    await waitFor(() => {
      expect(screen.getByText('Unable to load dataset source')).toBeTruthy();
    });
    expect(screen.getByText(/503/)).toBeTruthy();

    // Retry recovers cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading catalogue' }));
    await waitFor(() => {
      expect(screen.getByText('Local Government Directory (LGD) — State & District Codes')).toBeTruthy();
    });

    // Superseded record offers recovery action to switch to current version
    fireEvent.click(screen.getByRole('button', { name: /Switch to current version \(lgd-directory-2026-v2\)/i }));
    const currentCard = document.querySelector('[data-dataset-id="lgd-directory-2026-v2"]');
    expect(currentCard?.className).toContain('odq-card--selected');
  });

  it('supports empty filter recovery, keyboard tab navigation, multilingual switching, and duplicate queue', () => {
    renderTracker({ storageKeySuffix: 'test-a11y' });

    // Empty filter state + reset recovery
    fireEvent.change(screen.getByLabelText(/Search datasets/i), {
      target: { value: 'no-matching-dataset-token' },
    });
    expect(screen.getByText('No datasets match the current filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText('NFSA Fair Price Shop Allocation Summary')).toBeTruthy();

    // Keyboard tab navigation (End jumps to Editorial Queue & Duplicates)
    const firstTab = screen.getByRole('tab', { name: /1\. Dataset Catalogue/i });
    fireEvent.keyDown(firstTab, { key: 'End' });
    expect(screen.getByText('Duplicate Issue Groups (by dataset version & signature)')).toBeTruthy();
    expect(screen.getByText(/RPT-DEMO-1001, RPT-DEMO-1002/)).toBeTruthy();

    // Multilingual switching (English -> Hindi -> Tamil)
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('डेटासेट गुणवत्ता समस्या');

    fireEvent.change(screen.getByLabelText('भाषा'), { target: { value: 'ta' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('திறந்த தரவு தரக் குறைபாடு');
  });
});
