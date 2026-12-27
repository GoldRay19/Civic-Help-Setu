// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CrzPublicHearingTracker from './CrzPublicHearingTracker.jsx';
import { clearAllLocalTrackerState } from './storage.js';

describe('CrzPublicHearingTracker integration journeys', () => {
  beforeEach(() => {
    clearAllLocalTrackerState();
  });

  afterEach(() => {
    cleanup();
  });

  it('completes the primary discovery, checklist, privacy-gated notes, and print-pack journey', async () => {
    const user = userEvent.setup();
    render(<CrzPublicHearingTracker skipAsyncLoad />);

    // Filter to Ratnagiri district and open the latest Phase I postponed version (v3).
    await user.selectOptions(screen.getByLabelText(/Coastal district/i), 'Ratnagiri');
    await user.click(
      screen.getByRole('button', {
        name: /Postponement & Extended Deadline/i,
      })
    );

    // Official facts show explicit provenance fields and deadline timezone/source.
    expect(screen.getByText(/8 Jan 2027, 5:30 PM IST/i)).toBeTruthy();
    expect(screen.getByText(/Postponement Notice No. 2026\/014-v3/i)).toBeTruthy();

    // Documents tab shows reading checklist, map alt text, and missing annexure flagging.
    await user.click(screen.getByRole('tab', { name: /Documents & Checklist/i }));
    const htlCheckbox = screen.getByLabelText(/Inspect HTL \/ LTL boundary maps/i);
    await user.click(htlCheckbox);
    expect(htlCheckbox.checked).toBe(true);
    expect(screen.getByText(/50-metre hatched boat-access buffer strip/i)).toBeTruthy();
    expect(screen.getByText(/Annexure C — Tidal Circulation Modelling Report/i)).toBeTruthy();

    // Add a local editorial review flag for a missing annexure.
    await user.type(screen.getByLabelText(/Document or annexure title/i), 'Annexure D — Drainage Map');
    await user.click(screen.getByRole('button', { name: /Add editorial review flag/i }));
    expect(screen.getByText(/Annexure D — Drainage Map/i)).toBeTruthy();

    // Community concerns are strictly labelled non-official.
    await user.click(screen.getByRole('tab', { name: /Community Concerns/i }));
    expect(screen.getByText(/Strictly separated from official facts/i)).toBeTruthy();
    expect(screen.getByText(/low-tide fish landings/i)).toBeTruthy();

    // Privacy gate blocks optional contact details until acknowledged.
    await user.click(screen.getByRole('tab', { name: /Personal Notes/i }));
    const contactInput = screen.getByLabelText(/Optional contact details/i);
    expect(contactInput.disabled).toBe(true);

    await user.click(screen.getByLabelText(/I understand that optional contact details stay unencrypted/i));
    expect(contactInput.disabled).toBe(false);

    await user.type(screen.getByLabelText(/Key concern or observation/i), 'Protect artisanal landing access.');
    await user.type(contactInput, 'fisher.example@example.com');
    // Sensitive data warning should appear immediately when email is detected.
    expect(screen.getByText(/Looks like an email address/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Save local note/i }));
    expect(screen.getByText(/Local personal note saved in this browser only|Saved in temporary tab memory only/i)).toBeTruthy();

    // Print pack includes personal concern while keeping contact omitted by default.
    await user.click(screen.getByRole('tab', { name: /Provenance & Print Pack/i }));
    const preview = screen.getByLabelText(/Hearing preparation pack preview/i).textContent;
    expect(preview).toContain('Protect artisanal landing access.');
    expect(preview).toContain('Personal Contact: Omitted');
    expect(preview).not.toContain('fisher.example@example.com');
  });

  it('handles superseded versions, cancelled hearings, and multi-phase project switching', async () => {
    const user = userEvent.setup();
    render(<CrzPublicHearingTracker skipAsyncLoad />);

    // Open superseded v1 and jump to newer version (v2).
    await user.click(screen.getByRole('button', { name: /Initial Notice\)/i }));
    expect(screen.getByText(/Older version selected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Jump to newer version/i }));
    expect(screen.getByText(/Corrigendum v2 replaced Map Sheet A1/i)).toBeTruthy();

    // Versions & Phases tab shows multi-phase switch to Phase II.
    await user.click(screen.getByRole('tab', { name: /Versions & Phases/i }));
    await user.click(screen.getByRole('button', { name: /Switch to Phase II/i }));
    expect(screen.getByText(/Phase II Cold-Chain Utility Yard/i)).toBeTruthy();

    // Cancelled hearing displays prominent warning banner.
    await user.click(screen.getByRole('button', { name: /Cancelled Hearing\)/i }));
    expect(screen.getByText(/Action required — verify directly with issuing authority/i)).toBeTruthy();
    expect(screen.getByText(/Proponent withdrew the Phase I dredging dossier/i)).toBeTruthy();
  });

  it('handles error, unavailable-source, stale-data, and empty states with recovery', async () => {
    const user = userEvent.setup();
    render(<CrzPublicHearingTracker skipAsyncLoad initialLoadMode="error" />);

    expect(screen.getByText(/Unable to load notice catalog/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Unavailable source/i }));
    expect(screen.getByText(/Official source temporarily unavailable/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Stale data/i }));
    expect(screen.getByText(/Stale-data warning/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Empty/i }));
    expect(screen.getByText(/No notices currently indexed/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reload catalog snapshot/i }));
    expect(screen.getByText(/Indexed notices/i)).toBeTruthy();
  });

  it('supports keyboard-only navigation across tabs with ArrowRight, ArrowLeft, Home, and End', async () => {
    const user = userEvent.setup();
    render(<CrzPublicHearingTracker skipAsyncLoad />);

    const firstTab = screen.getByRole('tab', { name: /Overview & Facts/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Versions & Phases/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Provenance & Print Pack/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: /Personal Notes/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: /Overview & Facts/i }).getAttribute('aria-selected')).toBe('true');
  });
});
