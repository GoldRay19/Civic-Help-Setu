// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BiomedicalWasteComplaintGuide from './BiomedicalWasteComplaintGuide.jsx';
import { STORAGE_KEY, resetGuideMemoryForTests } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <BiomedicalWasteComplaintGuide {...props} />
    </MemoryRouter>,
  );
}

describe('BiomedicalWasteComplaintGuide UI interactions (#7822)', () => {
  beforeEach(() => {
    resetGuideMemoryForTests();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    resetGuideMemoryForTests();
    window.localStorage.clear();
  });

  it('switches jurisdictions dynamically and displays honest status badges & urgent hazard alert', () => {
    renderGuide();
    expect(screen.getByText(/Maharashtra Pollution Control Board/)).toBeTruthy();
    expect(screen.getAllByText('[VERIFIED]').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('State / Union Territory'), {
      target: { value: 'DL' },
    });
    expect(screen.getByText(/Delhi Pollution Control Committee/)).toBeTruthy();
    expect(screen.getAllByText(/older than 180 days/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('State / Union Territory'), {
      target: { value: 'UP' },
    });
    expect(screen.getAllByText(/diverging submission links/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Suspected Mishandling Category'), {
      target: { value: 'sharps_injury_hazard' },
    });
    expect(screen.getAllByText(/URGENT SAFETY/i).length).toBeGreaterThanOrEqual(1);
  });

  it('shows the health-system overlap and urgent exposure route without replacing the PCB/PCC', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText('Facility / Location Type'), {
      target: { value: 'clinic_lab_dispensary' },
    });
    expect(screen.getByText(/State \/ UT Health Department \(facility oversight\)/)).toBeTruthy();
    expect(screen.getByText(/SPCB\/PCC remains the BMWM prescribed authority/)).toBeTruthy();
    expect(screen.getByText(/Do not present an allegation as an official finding/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Suspected Mishandling Category'), {
      target: { value: 'exposure_or_needlestick_injury' },
    });
    expect(screen.getByText(/Healthcare exposure response/)).toBeTruthy();
    expect(screen.getByText(/Seek urgent medical assessment/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Official source \(Directorate General of Health Services/ }),
    ).toBeTruthy();
    expect(screen.getByText(/Maharashtra Pollution Control Board/)).toBeTruthy();
  });

  it('supports accessible keyboard navigation across tabs and Hindi language toggle', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Safety/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Schedule I Colour-Coded/i })).toBeTruthy();

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Source Correction Report Draft/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', {
        name: /बायो-मेडिकल कचरा सुविधा शिकायत और अनुपालन सूचना मार्गदर्शिका/,
      }),
    ).toBeTruthy();
  });

  it('masks patient identities live inside the Evidence & Privacy redaction scratchpad', () => {
    renderGuide({ initialTab: 'evidence' });
    fireEvent.change(screen.getByLabelText(/Draft complaint text/i), {
      target: {
        value: 'Patient: Aarti Verma, UHID: HOSP-7721, Phone 9876543210 near rear gate',
      },
    });
    const output = screen.getByLabelText(/Redacted preview/i);
    expect(output.value).not.toContain('Aarti Verma');
    expect(output.value).not.toContain('HOSP-7721');
    expect(output.value).not.toContain('9876543210');
    expect(output.value).toContain('[REDACTED-NAME]');
    expect(output.value).toContain('[REDACTED-PATIENT-ID]');
  });

  it('gates localStorage behind explicit opt-in consent, validates forms, and saves redacted notes', () => {
    renderGuide({ initialTab: 'log' });

    // Empty state shown initially
    expect(screen.getByText(/No local incident notes saved yet/i)).toBeTruthy();

    // Validation catches invalid input
    fireEvent.click(screen.getByRole('button', { name: /Add local note/i }));
    expect(screen.getByText(/Please correct the following/i)).toBeTruthy();

    // Save note WITHOUT consent: zero writes to localStorage
    fireEvent.change(screen.getByLabelText(/Masked Reference ID/i), {
      target: { value: 'BMW-MH-2026-099' },
    });
    fireEvent.change(screen.getByLabelText(/Short Factual Summary/i), {
      target: { value: 'Loose red bags outside gate Patient: Test Person' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add local note/i }));
    expect(screen.getAllByText(/BMW-MH-2026-099/).length).toBeGreaterThanOrEqual(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Enable consent -> persists to localStorage
    fireEvent.click(screen.getByRole('button', { name: /Enable local browser saving/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    // Disable consent -> wipes localStorage and UI entries
    fireEvent.click(screen.getByRole('button', { name: /Disable & wipe saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/No local incident notes saved yet/i)).toBeTruthy();
  });

  it('handles loading, error, retry, and correction report draft states cleanly', () => {
    const { rerender } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading biomedical waste guide/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <BiomedicalWasteComplaintGuide simulateLoadError />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Could not load biomedical waste guide/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      screen.getByRole('heading', { name: /Identify the Competent Pollution-Control Authority/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Affected State/i), {
      target: { value: 'Gujarat' },
    });
    fireEvent.change(screen.getByLabelText(/Discrepancy Summary/i), {
      target: { value: 'The GPCB regional office directory link appears updated.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local draft/i }));
    expect(screen.getByText(/Local unsent draft generated/i)).toBeTruthy();
  });
});
