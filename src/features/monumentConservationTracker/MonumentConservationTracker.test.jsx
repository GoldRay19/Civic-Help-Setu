// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MonumentConservationTracker from './MonumentConservationTracker.jsx';
import { clearTrackerState } from './storage.js';
import { loadConservationCatalog } from './trackerService.js';

describe('MonumentConservationTracker integration (#6212)', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
    clearTrackerState();
    vi.restoreAllMocks();
  });

  it('completes the primary visitor discovery, emergency separation, timeline, multilingual, print, and report workflow', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MonumentConservationTracker />
      </MemoryRouter>,
    );

    // 1. Directory renders with separated emergency advisories & routine works
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Archaeological Monument Conservation Notice/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Emergency Structural Advisories \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/Routine Conservation Works & Notice History/i)).toBeTruthy();

    // 2. Duplicate monument name disambiguation via search + district filter
    await user.type(screen.getByLabelText(/Search monument name/i), 'Royal Stepwell');
    expect(screen.getAllByText(/Duplicate Name — Check ID/i).length).toBeGreaterThanOrEqual(2);
    await user.selectOptions(screen.getByLabelText(/^District$/i), 'Dausa');
    expect(screen.getAllByText(/ASI\/JPR\/2026\/088-CORR/i).length).toBeGreaterThan(0);
    // Superseded notice explicitly labeled alongside replacement order
    expect(screen.getByText(/Superseded record:/i)).toBeTruthy();

    // 3. Reset filters & check conflicting multi-agency notices
    await user.click(screen.getByRole('button', { name: /Reset Filters/i }));
    await user.selectOptions(screen.getByLabelText(/Source \/ Verification Filter/i), 'conflicts_only');
    expect(screen.getAllByText(/Conflicting active notice:/i)).toHaveLength(2);
    expect(screen.getAllByText(/Multi-Agency Site/i).length).toBeGreaterThanOrEqual(2);

    // 4. Open printable school/tour visit sheet
    await user.click(screen.getByRole('button', { name: /Printable School \/ Tour Update/i }));
    expect(screen.getByText(/Printable Site Visit Update \(Schools & Tour Groups\)/i)).toBeTruthy();
    await user.type(screen.getByLabelText(/School \/ Group Name/i), 'Grade 8 History Club');
    expect(screen.getAllByText(/Grade 8 History Club/i).length).toBeGreaterThan(0);

    // 5. Switch to Amendment Timeline tab using keyboard navigation
    const dirTab = screen.getByRole('tab', { name: /Directory & Notices/i });
    dirTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Amendment Timeline/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Notice Amendments & Withdrawn Restrictions Timeline/i)).toBeTruthy();
    expect(screen.getAllByText(/Withdrawal reason:/i).length).toBeGreaterThan(0);

    // 6. Switch language to Hindi & open Multilingual Guidance tab via keyboard
    await user.selectOptions(screen.getByLabelText(/^Language$/i), 'hi');
    const hiTimelineTab = screen.getByRole('tab', { name: /संशोधन समयरेखा/i });
    hiTimelineTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByText(/चूना-गारा रिपॉइंटिंग/i)).toBeTruthy();

    // 7. Report signage issue: verify zone routing, security guard block, and PII redaction
    await user.selectOptions(screen.getByLabelText(/^Language$/i), 'en');
    await user.click(screen.getByRole('tab', { name: /Report Signage Issue/i }));
    await user.selectOptions(screen.getByLabelText(/Protected Monument/i), 'ASI-MH-208');
    await user.selectOptions(screen.getByLabelText(/Affected Site Zone/i), 'forest_buffer_trail');
    expect(screen.getByText(/State Forest Department/i)).toBeTruthy();

    // Block sensitive security detail submission
    await user.type(
      screen.getByLabelText(/Factual Issue Description/i),
      'Guard patrol time is late and CCTV blind spot near gate.',
    );
    await user.click(screen.getByRole('button', { name: /Prepare Routed Report Draft/i }));
    expect(screen.getByText(/Report not saved — review safeguards/i)).toBeTruthy();

    // Submit safe report with accidental phone number -> auto-redacted
    const descInput = screen.getByLabelText(/Factual Issue Description/i);
    await user.clear(descInput);
    await user.type(
      descInput,
      'Wooden diversion sign fallen near main trailhead; call 9876543210 for directions.',
    );
    await user.click(screen.getByRole('button', { name: /Prepare Routed Report Draft/i }));
    expect(screen.getByText(/Draft report saved locally:/i)).toBeTruthy();
    expect(screen.getByText(/Auto-redacted personal fields: phone/i)).toBeTruthy();
  });

  it('shows error state with recovery guidance on failed source retrieval and recovers on retry', async () => {
    const user = userEvent.setup();
    let calls = 0;
    const flakyLoader = async (opts) => {
      calls += 1;
      if (calls === 1) {
        return loadConservationCatalog({ simulateMode: 'error' });
      }
      return loadConservationCatalog({ simulateMode: opts.simulateMode });
    };

    render(
      <MemoryRouter>
        <MonumentConservationTracker autoLoad initialLoadMode="error" loaderFn={flakyLoader} />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Unable to retrieve conservation notice feed/i)).toBeTruthy();
    });
    expect(screen.getByText(/Recovery guidance:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Retry Source Feed/i }));
    await waitFor(() => {
      expect(screen.getAllByText(/Surya Mandapa Complex/i).length).toBeGreaterThan(0);
    });
  });

  it('shows explicit unavailable-source banner without fabricating closure status', async () => {
    render(
      <MemoryRouter>
        <MonumentConservationTracker autoLoad initialLoadMode="unavailable" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Official Source Feed Currently Unavailable/i)).toBeTruthy();
    });
    expect(screen.getByText(/no closure status is assumed/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reconnect to Notice Feed/i })).toBeTruthy();
  });
});
