// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoadAccidentEmergencyCompensationNavigator from './RoadAccidentEmergencyCompensationNavigator.jsx';
import { STORAGE_KEY, withdrawConsentAndClearStorage } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <RoadAccidentEmergencyCompensationNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('RoadAccidentEmergencyCompensationNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    withdrawConsentAndClearStorage();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, disclaimer, emergency helplines, and emergency-first halt', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: '112' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '108' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '1033' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Current safety \/ emergency status/i), {
      target: { value: 'active_emergency' },
    });
    expect(screen.getByText(/Pause Paperwork — Get Emergency Care Now/i)).toBeTruthy();
  });

  it('branches cleanly by jurisdiction and vehicle status with stale warning for UP', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    const routePanel = screen.getByRole('tabpanel', { name: /1\. Emergency & Route/i });
    expect(within(routePanel).getAllByText(/STALE/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Offending vehicle identification status/i), {
      target: { value: 'untraced_hit_and_run' },
    });
    expect(within(routePanel).getByText(/Hit-and-Run Motor Accidents Compensation Scheme, 2022/i)).toBeTruthy();
  });

  it('supports keyboard ArrowRight navigation across tabs', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Emergency & Route/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Documents/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('validates timeline date input and shows contested Section 166(3) notice', () => {
    renderNavigator({ initialTab: 'timeline' });
    const panel = screen.getByRole('tabpanel', { name: /4\. Deadlines/i });
    fireEvent.change(within(panel).getByLabelText(/Accident date/i), { target: { value: '2026-02-30' } });
    fireEvent.click(within(panel).getByRole('button', { name: /Estimate milestones/i }));
    expect(within(panel).getByRole('alert').textContent).toContain('valid accident date');

    fireEvent.change(within(panel).getByLabelText(/Accident date/i), { target: { value: '2026-05-01' } });
    fireEvent.click(within(panel).getByRole('button', { name: /Estimate milestones/i }));
    expect(within(panel).getByText(/PENDING SC STATUS/i)).toBeTruthy();
  });

  it('handles loading, error retry, empty source search, and offline banner states', () => {
    const { unmount } = renderNavigator({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading road accident guidance catalog/i)).toBeTruthy();
    unmount();

    const errView = renderNavigator({ simulateLoadError: true });
    expect(screen.getByText(/Could not load navigator view/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /1\. Emergency & Route/i })).toBeTruthy();
    errView.unmount();

    const offlineView = renderNavigator({ initialTab: 'sources', simulateOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();
    const sourcesPanel = screen.getByRole('tabpanel', { name: /6\. Sources/i });
    fireEvent.change(within(sourcesPanel).getByLabelText(/Search official sources/i), {
      target: { value: 'zzz-no-match' },
    });
    expect(within(sourcesPanel).getByText(/No matching sources found/i)).toBeTruthy();
    fireEvent.click(within(sourcesPanel).getByRole('button', { name: /Clear filters/i }));
    expect(within(sourcesPanel).getByText(/Motor Vehicles Act, 1988/i)).toBeTruthy();
    offlineView.unmount();
  });

  it('supports Hindi toggle, consent-gated storage, and redacted correction draft', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/^Language$/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'सड़क दुर्घटना पीड़ित आपातकालीन सहायता और मुआवज़ा नेविगेटर',
    );

    fireEvent.change(screen.getByLabelText(/^भाषा$/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('tab', { name: /7\. Privacy & Gaps/i }));

    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Allow saving my non-identifying scenario choices/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent & clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Affected State \/ UT \/ District/i), {
      target: { value: 'Maharashtra' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Updated official circular reference published; remove old PDF link.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Local draft ready \(not sent\)/i)).toBeTruthy();
  });
});
