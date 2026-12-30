// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyFoodWaterVerificationDirectory from './EmergencyFoodWaterVerificationDirectory.jsx';
import { clearLocalReviewData } from './storage.js';

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyFoodWaterVerificationDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyFoodWaterVerificationDirectory', () => {
  beforeEach(() => {
    clearLocalReviewData();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, disclaimer, changed timings, official conflicts, and unverified warnings', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT live disaster food or drinking-water availability/i)).toBeTruthy();
    expect(screen.getByText(/Ward 4 Municipal Relief Kitchen/i)).toBeTruthy();
    expect(screen.getAllByText(/Timing changed \(1\)/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Official conflict detected:/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting unverified reports in Review Queue:/i)).toBeTruthy();
    expect(screen.getAllByText(/Stale linked source:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('filters by changed timings and shows empty state with clear-filters recovery', () => {
    renderDirectory();
    fireEvent.click(screen.getByLabelText(/Changed timings only/i));
    expect(screen.getAllByText(/Ward 4 Municipal Relief Kitchen/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Coastal Ward 2 Mobile Potable-Water Standpost/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Search points, providers, or areas/i), {
      target: { value: 'zzzz-no-such-point' },
    });
    expect(screen.getByText(/No distribution points match your filters/i)).toBeTruthy();

    const clearButtons = screen.getAllByRole('button', { name: /Clear all filters/i });
    fireEvent.click(clearButtons[clearButtons.length - 1]);
    expect(screen.getByText(/Ward 7 Elevated Tanker Drinking-Water Point/i)).toBeTruthy();
  });

  it('handles loading, error retry, and unavailable-source states with official fallbacks', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing distribution verification status/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview feed error/i }));
    const errorAlert = screen.getByRole('alert');
    expect(errorAlert.textContent).toContain('Upstream food and water verification feed unavailable');
    expect(within(errorAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading directory/i }));
    expect(screen.getByText(/Ward 4 Municipal Relief Kitchen/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    expect(screen.getByText(/Official source temporarily unavailable/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Return to cached sample view/i }));
    expect(screen.getByText(/Ward 4 Municipal Relief Kitchen/i)).toBeTruthy();
  });

  it('supports keyboard arrow/Home/End tab navigation and shows official sources & authority routing', () => {
    renderDirectory();
    const dirTab = screen.getByRole('tab', { name: /Directory & Filters/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });
    const queueTab = screen.getByRole('tab', { name: /Review Queue/i });
    expect(queueTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(queueTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Plain-Language Guide/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByText(/Archived Emergency Food & Water Standards Notice/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Authority & Steps/i }));
    fireEvent.change(screen.getByLabelText(/^State$/i), { target: { value: 'kerala' } });
    expect(screen.getByText(/Wayanad DEOC/i)).toBeTruthy();
  });

  it('validates review-queue submissions, redacts PII live, adds unverified reports, and deletes local items', () => {
    renderDirectory();
    fireEvent.click(screen.getByRole('tab', { name: /Review Queue/i }));

    fireEvent.click(screen.getByRole('button', { name: /Add unverified report to local queue/i }));
    expect(screen.getByText(/Describe what you observed in at least 15 characters/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/What changed or appears closed/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Local notice \/ memo reference/i), {
      target: { value: 'DDMA-2026-9912' },
    });
    expect(screen.getByText(/••••9912/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What changed or appears closed/i), {
      target: { value: 'Gate closed at 11:20; volunteer left note mentioning 9876543210.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this report contains no resident names/i));
    fireEvent.click(screen.getByRole('button', { name: /Add unverified report to local queue/i }));

    expect(screen.getByText(/Saved locally to Review Queue/i)).toBeTruthy();
    expect(screen.getByText(/Queued unverified reports \(5 of 5\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete local report/i }));
    expect(screen.getByText(/Queued unverified reports \(4 of 4\)/i)).toBeTruthy();
  });

  it('triggers low-bandwidth export preparation and supports confirmed-only filtering', () => {
    renderDirectory();
    fireEvent.click(screen.getByLabelText(/Confirmed sample only/i));
    fireEvent.click(screen.getByRole('button', { name: /Download TXT/i }));
    expect(screen.getByText(/Low-bandwidth TXT ready|0 record\(s\)/i)).toBeTruthy();
  });
});
