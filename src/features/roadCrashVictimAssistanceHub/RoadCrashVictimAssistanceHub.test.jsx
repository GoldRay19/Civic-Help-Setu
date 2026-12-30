// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoadCrashVictimAssistanceHub from './RoadCrashVictimAssistanceHub.jsx';
import { STORAGE_KEY, clearLocalPreferences } from './storage.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <RoadCrashVictimAssistanceHub {...props} />
    </MemoryRouter>,
  );
}

describe('RoadCrashVictimAssistanceHub UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearLocalPreferences();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, safety boundaries, emergency helplines, and no photo file uploads', () => {
    const { container } = renderHub();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();
    expect(screen.getAllByText(/does not provide medical treatment/i).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(screen.getByRole('link', { name: /Dial 112/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Dial 108/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Dial 1033/i })).toBeTruthy();
    expect(screen.getByText(/Phase 1 — Immediate Emergency Contact Only/i)).toBeTruthy();
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('separates witness vs family guidance and handles state variations, stale data, and unavailable sources', () => {
    renderHub({ initialTab: 'post', initialAudience: 'family' });
    const postPanel = screen.getByRole('tabpanel', { name: /2\. Post-Incident Help/i });
    expect(within(postPanel).getByText(/Phase 2 — Post-Incident Documentation/i)).toBeTruthy();
    expect(within(postPanel).getByText(/Free Legal Aid via NALSA/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    expect(within(postPanel).getByText(/Stale state data warning:/i)).toBeTruthy();
    expect(within(postPanel).getByText(/Verified Pan-India fallback channels/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'RJ' },
    });
    expect(within(postPanel).getByText(/Unavailable \/ inaccessible state source:/i)).toBeTruthy();
    expect(within(postPanel).getByText(/no URL invented/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Who needs guidance right now/i), {
      target: { value: 'witness' },
    });
    expect(within(postPanel).getByText(/Good Samaritan hand-off at the hospital/i)).toBeTruthy();
    expect(within(postPanel).getByText(/Rah-Veer \(Good Samaritan\)/i)).toBeTruthy();
  });

  it('supports keyboard ArrowRight, ArrowLeft, End, and Home navigation across tabs', () => {
    renderHub();
    const firstTab = screen.getByRole('tab', { name: /1\. Immediate Emergency/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Post-Incident Help/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /4\. Official Sources/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles loading, error retry, offline banner, and empty source search reset', () => {
    const loadingView = renderHub({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading road crash guidance catalog/i)).toBeTruthy();
    loadingView.unmount();

    const errorView = renderHub({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toContain(
      'Unable to load road crash guidance workspace',
    );
    fireEvent.click(screen.getByRole('button', { name: /Retry loading hub/i }));
    expect(screen.getByRole('tab', { name: /1\. Immediate Emergency/i })).toBeTruthy();
    errorView.unmount();

    const offlineView = renderHub({ initialTab: 'sources', simulateOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();
    const sourcesPanel = screen.getByRole('tabpanel', { name: /4\. Official Sources/i });
    fireEvent.change(within(sourcesPanel).getByLabelText(/Search official sources/i), {
      target: { value: 'zzz-no-match' },
    });
    expect(within(sourcesPanel).getByText(/No matching official sources found/i)).toBeTruthy();
    fireEvent.click(within(sourcesPanel).getByRole('button', { name: /Clear filters/i }));
    expect(
      within(sourcesPanel).getByText(/ERSS-112 Unified Emergency Response Support System/i),
    ).toBeTruthy();
    offlineView.unmount();
  });

  it('supports previewing loading/error states directly from workspace controls', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Loading road crash guidance catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview source error/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading hub/i }));
    expect(screen.getByRole('tab', { name: /1\. Immediate Emergency/i })).toBeTruthy();
  });

  it('validates redacted reminder form, blocks victim photo warnings, and gates localStorage on consent', () => {
    renderHub({ initialTab: 'evidence' });
    expect(screen.getByText(/Do NOT take or share identifiable victim photographs/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Build redacted summary/i }));
    expect(screen.getByRole('alert').textContent).toContain('general public landmark');
    expect(
      screen.getByLabelText(/^General public landmark/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/^General public landmark/i), {
      target: { value: 'Near main bus stand crossing' },
    });
    fireEvent.change(screen.getByLabelText(/Brief factual note/i), {
      target: { value: 'Witness saw plate MH 12 AB 1234 and phone 9876543210.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Build redacted summary/i }));
    const summaryHeading = screen.getByText(/Local redacted reminder \(not submitted\)/i);
    const summaryText = summaryHeading.nextElementSibling.textContent;
    expect(summaryText).toContain('[REDACTED_VEHICLE_NO]');
    expect(summaryText).toContain('[REDACTED_PHONE]');
    expect(summaryText).not.toContain('MH 12 AB 1234');
    expect(summaryText).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Save checklist locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Allow saving my non-identifying role/i));
    fireEvent.click(screen.getByRole('button', { name: /Save checklist locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent & clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
