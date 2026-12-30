// @vitest-environment jsdom
/**
 * @file DisabilityUdidNavigator6891.test.jsx
 * @description Component and accessibility tests covering keyboard navigation, validation,
 * loading, empty, offline, error/retry, point-of-use freshness badges, correction reporting,
 * and opt-in local storage for Issue #6891.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DisabilityUdidNavigator6891 from './DisabilityUdidNavigator6891.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

afterEach(() => {
  cleanup();
});

describe('DisabilityUdidNavigator6891 UI & accessibility', () => {
  it('renders disclaimer, point-of-use freshness badges, and official links', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Disability Certificate & UDID Cross-Department Service Navigator/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/Not a Government Service/i)).toBeTruthy();
    expect(screen.getByText(/Official Sources & Freshness \(Point of Use\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Last Verified/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Open official portal/i }).length).toBeGreaterThan(0);
  });

  it('supports keyboard arrow navigation across ARIA tabs', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    const guideTab = screen.getByRole('tab', { name: 'Decision Guide' });
    guideTab.focus();
    fireEvent.keyDown(guideTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Cross-Department' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    expect(screen.getByText(/Cross-Department Service Handoff Matrix/i)).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Cross-Department' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe(
      'true'
    );
  });

  it('shows validation error for malformed Form-VIII rejection date', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent.change(screen.getByLabelText(/Form-VIII rejection date/i), {
      target: { value: '2026-02-31' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & update guidance/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/valid Form-VIII rejection date/i);
  });

  it('handles loading, error, and retry states cleanly', () => {
    const { rerender } = render(
      <DisabilityUdidNavigator6891 initialLoading storageAdapter={createMemoryStorage()} />
    );
    expect(screen.getByText(/Loading navigator data/i)).toBeTruthy();

    rerender(
      <DisabilityUdidNavigator6891
        key="error-view"
        initialError="Catalog read failed."
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(screen.getByRole('alert').textContent).toMatch(/Catalog read failed/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry loading offline catalog/i }));
    expect(screen.getByRole('tab', { name: 'Decision Guide' })).toBeTruthy();
  });

  it('announces offline mode when window goes offline', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    expect(screen.getAllByText(/Official URL \(offline\)/i).length).toBeGreaterThan(0);
  });

  it('shows empty states and reset buttons for status and source filters', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        initialTab="prepare"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent.change(screen.getByLabelText(/Search status wording/i), {
      target: { value: 'zzz-no-such-status' },
    });
    expect(screen.getByText(/No status explanations matched/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear status filters/i }));
    expect(screen.getByText(/Application Submitted/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Report' }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzz-no-such-portal' },
    });
    expect(screen.getByText(/No official sources matched/i)).toBeTruthy();
  });

  it('jumps from a source card to a redacted correction report draft', () => {
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        storageAdapter={createMemoryStorage()}
      />
    );
    fireEvent.click(screen.getAllByRole('button', { name: /Report incorrect info/i })[0]);
    expect(screen.getByRole('tab', { name: 'Sources & Report' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    fireEvent.change(screen.getByLabelText(/What changed or looks wrong/i), {
      target: { value: 'Portal lists OTP 123456 and old circular reference.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const pre = screen.getByLabelText(/Redacted correction report draft/i);
    expect(pre.textContent).toContain('isPublicView: false');
    expect(pre.textContent).not.toContain('123456');
  });

  it('respects memory-only default and explicit opt-in/clear lifecycle', () => {
    const storage = createMemoryStorage();
    render(
      <DisabilityUdidNavigator6891
        asOfDate="2026-12-30"
        initialTab="privacy"
        storageAdapter={storage}
      />
    );
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const consent = screen.getByLabelText(/Opt in to save non-sensitive checklist/i);
    fireEvent.click(consent);
    expect(storage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });
});
