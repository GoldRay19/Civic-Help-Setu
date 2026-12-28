// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MswFacilityComplianceExplorer from '../MswFacilityComplianceExplorer.jsx';
import { STORAGE_KEY } from '../constants.js';

describe('MswFacilityComplianceExplorer interactive UI & accessibility (#5234)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders scope boundary, supports plain-language search, filters, empty state recovery, and keyboard tabs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MswFacilityComplianceExplorer loadSnapshot={null} offlineOverride={false} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();
    expect(screen.getByText(/Missing Disclosures \(Not Violations\)/i)).toBeTruthy();

    // Plain-language search
    const searchInput = screen.getByLabelText(/Search plain language or official terms/i);
    await user.type(searchInput, 'bad smell');
    expect(screen.getAllByText(/Plain-language match "bad smell"/i).length).toBeGreaterThan(0);

    // Empty state & reset recovery
    await user.clear(searchInput);
    await user.type(searchInput, 'xyznonexistentfacility999');
    expect(screen.getByText(/No facility compliance disclosures matched your filters/i)).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: /Reset all filters/i })[0]);
    expect(screen.getAllByText(/Hadapsar Plant Monthly Capacity/i).length).toBeGreaterThan(0);

    // Keyboard tab navigation
    const firstTab = screen.getByRole('tab', { name: /1\. Explorer/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Capacity & Time-Series/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows loading state and falls back cleanly to partial-data mode if live API snapshot fails', async () => {
    let rejectSnapshot;
    const pendingPromise = new Promise((_, reject) => {
      rejectSnapshot = reject;
    });
    render(
      <MemoryRouter>
        <MswFacilityComplianceExplorer
          offlineOverride={false}
          loadSnapshot={() => pendingPromise}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Loading municipal waste facility disclosures/i)).toBeTruthy();
    rejectSnapshot(new Error('Network unavailable'));
    expect(await screen.findByText(/Partial-data mode:/i)).toBeTruthy();
  });

  it('normalizes capacity units on Tab 2 while separating planned vs measured and missing disclosures', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MswFacilityComplianceExplorer loadSnapshot={null} initialTab="capacity" />
      </MemoryRouter>,
    );

    const facilitySelect = screen.getByLabelText(/^Facility$/i);
    await user.selectOptions(facilitySelect, 'fac-ka-bbmp-bommanahalli');
    const capacityPanel = document.getElementById('panel-capacity');
    expect(within(capacityPanel).getAllByText(/Missing Disclosure \(Not a Violation\)/i).length).toBeGreaterThan(0);

    await user.selectOptions(facilitySelect, 'fac-mh-pmc-hadapsar');
    expect(screen.getByText(/88% of planned capacity/i)).toBeTruthy();

    const unitSelect = screen.getByLabelText(/Normalize Solid Waste Units To/i);
    await user.selectOptions(unitSelect, 'kg/day');
    expect(screen.getByText(/440,000 kg\/day|440000 kg\/day/i)).toBeTruthy();
  });

  it('renders offline & partial-data states cleanly and validates uploads, reminders, and observations', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MswFacilityComplianceExplorer
          offlineOverride={true}
          loadSnapshot={null}
          initialTab="evidence"
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();

    // Invalid SVG upload blocked
    const fileInput = screen.getByLabelText(/Select supporting file/i);
    const badSvg = new File(['<svg><script>alert(1)</script></svg>'], 'malicious.svg', {
      type: 'image/svg+xml',
    });
    fireEvent.change(fileInput, { target: { files: [badSvg] } });
    expect(await screen.findByText(/Active scripts, HTML, SVG, and executable files are prohibited/i)).toBeTruthy();

    // Valid PDF upload accepted privately
    const validPdf = new File(['%PDF-1.4 content'], 'mpcb-cto.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [validPdf] } });
    expect(await screen.findByText(/zero raw bytes stored/i)).toBeTruthy();

    // Community observation blocks PII
    const obsBox = screen.getByLabelText(/Factual Observation/i);
    await user.type(obsBox, 'Strong smoke near gate. Contact 9876543210.');
    await user.click(screen.getByLabelText(/Unverified Community Observation/i));
    await user.click(screen.getByRole('button', { name: /Record Unverified Observation/i }));
    expect(screen.getByText(/Observation blocked: remove Aadhaar, PAN, phone numbers/i)).toBeTruthy();

    // Clean observation saved while offline without claiming official submission
    await user.clear(obsBox);
    await user.type(obsBox, 'Visible leachate pooling near South gate drain on 28 Dec.');
    await user.click(screen.getByRole('button', { name: /Record Unverified Observation/i }));
    expect(screen.getByText(/Civic Help Setu has NOT submitted an official complaint/i)).toBeTruthy();

    // Tab 3: User reminder clearly distinguished from official dates
    await user.click(screen.getByRole('tab', { name: /3\. Notices, Lineage & Dates/i }));
    const lineagePanel = document.getElementById('panel-lineage');
    await user.type(
      within(lineagePanel).getByLabelText(/Personal Follow-Up Note/i),
      'Check next quarterly CTO upload',
    );
    await user.click(within(lineagePanel).getByRole('button', { name: /Save Local Reminder/i }));
    expect(within(lineagePanel).getByText(/User-Entered Reminder \(Not Official\)/i)).toBeTruthy();

    // Tab 5: Consent-gated persistence and clear
    await user.click(screen.getByRole('tab', { name: /5\. Corrections, Moderation & Exports/i }));
    await user.click(screen.getByLabelText(/Save my non-PII checklist/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Clear All Local Drafts/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
