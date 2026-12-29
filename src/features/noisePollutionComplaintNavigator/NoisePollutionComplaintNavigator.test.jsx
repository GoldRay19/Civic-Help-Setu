// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NoisePollutionComplaintNavigator from './NoisePollutionComplaintNavigator.jsx';
import { STORAGE_KEY, withdrawConsentAndClearStorage } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <NoisePollutionComplaintNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('NoisePollutionComplaintNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    withdrawConsentAndClearStorage();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, independence disclosure, and updates routing by jurisdiction and zone', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'DL' },
    });
    const routePanel = screen.getByRole('tabpanel', { name: /1\. Route & Rules/i });
    expect(within(routePanel).getAllByText(/OUTDATED/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Area \/ zone category/i), {
      target: { value: 'silence_zone' },
    });
    expect(within(routePanel).getByLabelText(/formally notified this area as a silence zone/i)).toBeTruthy();
    expect(within(routePanel).getAllByText(/S\.O\. 2555\(E\)/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard ArrowRight navigation across accessible tabs', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Rules/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Time Window/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates invalid time inputs and displays success classification for valid night window', () => {
    renderNavigator({ initialTab: 'time' });
    const timePanel = screen.getByRole('tabpanel', { name: /2\. Time Window/i });
    fireEvent.change(within(timePanel).getByLabelText(/^Start time/i), { target: { value: '99:99' } });
    fireEvent.click(within(timePanel).getByRole('button', { name: /Evaluate window/i }));
    expect(within(timePanel).getAllByRole('alert')[0].textContent).toContain('valid local start time');

    fireEvent.change(within(timePanel).getByLabelText(/^Start time/i), { target: { value: '22:30' } });
    fireEvent.change(within(timePanel).getByLabelText(/^End time/i), { target: { value: '24:00' } });
    fireEvent.click(within(timePanel).getByRole('button', { name: /Evaluate window/i }));
    expect(within(timePanel).getByText(/Night-time window/i)).toBeTruthy();
    expect(within(timePanel).getByText(/Rule 5\(3\)/i)).toBeTruthy();
  });

  it('handles loading, error retry, empty source filter, and offline banner states', () => {
    const { unmount } = renderNavigator({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading noise-rule catalog/i)).toBeTruthy();
    unmount();

    const errView = renderNavigator({ simulateLoadError: true });
    expect(screen.getByText(/Could not load navigator view/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /1\. Route & Rules/i })).toBeTruthy();
    errView.unmount();

    const emptyView = renderNavigator({ initialTab: 'sources', simulateOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();
    const sourcesPanel = screen.getByRole('tabpanel', { name: /6\. Sources/i });
    fireEvent.change(within(sourcesPanel).getByLabelText(/Search sources/i), { target: { value: 'zzz-no-match' } });
    expect(within(sourcesPanel).getByText(/No matching sources found/i)).toBeTruthy();
    fireEvent.click(within(sourcesPanel).getByRole('button', { name: /Clear filters/i }));
    expect(within(sourcesPanel).getAllByText(/Central Pollution Control Board/i).length).toBeGreaterThanOrEqual(1);
    emptyView.unmount();
  });

  it('supports Hindi toggle, consent-gated save/withdraw, and correction draft generation', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/^Language$/i), { target: { value: 'hi' } });
    expect(screen.getByText(/ध्वनि प्रदूषण अनुमति और समय-सीमा शिकायत नेविगेटर/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/^भाषा$/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Allow saving my redacted draft choices/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent & clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Affected State \/ UT \/ District/i), {
      target: { value: 'Karnataka' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Updated official notification URL published on the State board portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Local draft ready \(not sent\)/i)).toBeTruthy();
  });
});
