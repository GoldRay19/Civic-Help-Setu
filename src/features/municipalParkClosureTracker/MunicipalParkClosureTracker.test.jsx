// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MunicipalParkClosureTracker from './MunicipalParkClosureTracker.jsx';
import ReportOutdatedRoute from './ReportOutdatedRoute.jsx';
import { clearTrackerState } from './storage.js';

describe('MunicipalParkClosureTracker interactive UI (#5511)', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
    clearTrackerState();
  });

  it('filters partial closures, emergency maintenance, revised dates, contractor changes, and conflicting reopening notices', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MunicipalParkClosureTracker />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Municipal Park Facility Closure/i,
      }),
    ).toBeTruthy();

    const scenarioSelect = screen.getByLabelText(/Scenario View/i);

    await user.selectOptions(scenarioSelect, 'partial_closure');
    expect(screen.getAllByText(/Cubbon Park/i).length).toBeGreaterThan(0);

    await user.selectOptions(scenarioSelect, 'emergency');
    expect(screen.getAllByText(/Nehru Park/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Not officially published/i).length).toBeGreaterThan(0);

    await user.selectOptions(scenarioSelect, 'revised_dates');
    expect(screen.getAllByText(/Joggers Park/i).length).toBeGreaterThan(0);

    await user.selectOptions(scenarioSelect, 'contractor_change');
    expect(screen.getAllByText(/Kamala Nehru Park/i).length).toBeGreaterThan(0);

    await user.selectOptions(scenarioSelect, 'conflicting_notices');
    expect(screen.getAllByText(/Semmozhi Poonga/i).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /View Details/i }));
    expect(screen.getByText(/Conflicting Official Reopening \/ Status Notices Detected/i)).toBeTruthy();
    expect(screen.getAllByText(/GCC-PRK-2026-41A/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/GCC-ENG-2026-41B/i).length).toBeGreaterThan(0);
  });

  it('compares milestones vs completion records and displays contractor reassignment history without inferring breach', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MunicipalParkClosureTracker />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('tab', { name: /Contracts & Milestones/i }));
    expect(screen.getByText(/Announced Work Milestones vs Published Completion Records/i)).toBeTruthy();
    expect(screen.getByText(/Deccan Civic Works Pvt\. Ltd\./i)).toBeTruthy();
    expect(screen.getAllByText(/Sahyadri Urban Infra Co-op/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Factual comparison only; no breach inferred/i).length).toBeGreaterThan(0);
  });

  it('blocks children images and park security details in citizen observations while redacting reporter PII', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MunicipalParkClosureTracker />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('tab', { name: /Citizen Accessibility Reports/i }));

    // 1. Block children's image submission
    await user.type(screen.getByLabelText(/Privacy-Safe Park Zone/i), 'South Play Area Gate');
    await user.type(
      screen.getByLabelText(/Factual Accessibility \/ Amenity Observation/i),
      'Attached photo of children playing near broken slide.',
    );
    await user.click(screen.getByRole('button', { name: /Submit Privacy-Safe Citizen Observation/i }));
    expect(screen.getByText(/Children's images or media depicting minors are strictly prohibited/i)).toBeTruthy();

    // 2. Block park security detail submission
    await user.clear(screen.getByLabelText(/Factual Accessibility \/ Amenity Observation/i));
    await user.type(
      screen.getByLabelText(/Factual Accessibility \/ Amenity Observation/i),
      'CCTV blind spot near north fence and guard patrol timing 11pm.',
    );
    await user.click(screen.getByRole('button', { name: /Submit Privacy-Safe Citizen Observation/i }));
    expect(
      screen.getByText(/Sensitive park security details \(CCTV blind spots, guard schedules, lock\/alarm codes\) cannot be published/i),
    ).toBeTruthy();

    // 3. Submit valid observation with reporter phone/name and verify automatic redaction
    await user.clear(screen.getByLabelText(/Privacy-Safe Park Zone/i));
    await user.type(screen.getByLabelText(/Privacy-Safe Park Zone/i), 'Bal Bhavan Gate Ramp');
    await user.clear(screen.getByLabelText(/Factual Accessibility \/ Amenity Observation/i));
    await user.type(
      screen.getByLabelText(/Factual Accessibility \/ Amenity Observation/i),
      'Ramp handrail loose; Reported by: Meera Nair 9876543210.',
    );
    await user.click(screen.getByRole('button', { name: /Submit Privacy-Safe Citizen Observation/i }));
    expect(screen.getByText(/Saved as an unverified citizen observation/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/Meera Nair/)).toBeNull();
  });

  it('supports the dedicated report-outdated route, editorial review triage, and editor batch ingestion', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/learn/municipal-park-closure-tracker/report-outdated?park=park-indira-hyderabad']}>
        <ReportOutdatedRoute />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: /Report an Outdated Park Closure, Contract or Reopening Record/i,
      }),
    ).toBeTruthy();

    await user.type(
      screen.getByLabelText(/Short Factual Summary/i),
      'Drinking water kiosk reopened at Gate 2',
    );
    await user.type(
      screen.getByLabelText(/Factual Discrepancy Details/i),
      'Gate board removed and water tap is functioning per current site status.',
    );
    await user.type(
      screen.getByLabelText(/Official Notice HTTPS URL/i),
      'https://www.ghmc.gov.in/parks/2026-update',
    );
    await user.click(screen.getByRole('button', { name: /Submit Outdated Record Report/i }));
    expect(screen.getByText(/queued for editorial verification/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Preview Role/i), 'reviewer');
    expect(screen.getByText(/Drinking water kiosk reopened at Gate 2/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /Ingestion & Source Health/i }));
    await user.selectOptions(screen.getByLabelText(/Preview Role/i), 'editor');
    await user.click(screen.getByRole('button', { name: /Validate & Run Ingestion Batch/i }));
    expect(screen.getByText(/Accepted: 1 \| Migrated from 0\.9\.0: 0 \| Rejected: 0/i)).toBeTruthy();
  });
});
