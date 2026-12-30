// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import ContentFreshnessBadge from './ContentFreshnessBadge.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

const mount = (element) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(element);
  });
  return host;
};

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
    root = undefined;
  }
  if (host) {
    host.remove();
    host = undefined;
  }
  vi.restoreAllMocks();
});

describe('ContentFreshnessBadge (#1946 / #1966)', () => {
  it('renders clear status label and recorded review date for overdue, inaccurate, and missing-date states', () => {
    const overdueHtml = renderToStaticMarkup(
      <ContentFreshnessBadge
        service={{ id: 'svc-1', lastReviewedAt: '2026-01-01' }}
        now="2026-12-01"
      />
    );
    expect(overdueHtml).toContain('Review overdue');
    expect(overdueHtml).toContain('data-freshness-status="OVERDUE_REVIEW"');
    expect(overdueHtml).toContain('2026-01-01');
    expect(overdueHtml).toContain('does not mean the guidance is confirmed inaccurate');

    const inaccurateHtml = renderToStaticMarkup(
      <ContentFreshnessBadge
        service={{ id: 'svc-inaccurate', lastReviewedAt: '2026-11-28', confirmedInaccurate: true }}
        now="2026-12-01"
      />
    );
    expect(inaccurateHtml).toContain('Confirmed inaccuracy');
    expect(inaccurateHtml).toContain('data-freshness-status="CONFIRMED_INACCURATE"');
    expect(inaccurateHtml).toContain('2026-11-28');

    const missingHtml = renderToStaticMarkup(
      <ContentFreshnessBadge service={{ id: 'svc-2' }} now="2026-12-01" />
    );
    expect(missingHtml).toContain('Review date not recorded');
    expect(missingHtml).toContain('data-freshness-status="MISSING_DATE"');
    expect(missingHtml).toContain('Not recorded');
  });

  it('returns empty markup when service is null or undefined', () => {
    expect(renderToStaticMarkup(<ContentFreshnessBadge service={null} />)).toBe('');
    expect(renderToStaticMarkup(<ContentFreshnessBadge service={undefined} />)).toBe('');
  });

  it('links aria-describedby to a real unique explanation element across multiple instances', () => {
    const container = mount(
      <div>
        <ContentFreshnessBadge service={{ id: 'svc-a', lastReviewedAt: '2026-11-25' }} now="2026-12-01" />
        <ContentFreshnessBadge service={{ id: 'svc-b', lastReviewedAt: '2026-05-01' }} now="2026-12-01" />
      </div>
    );

    const badges = Array.from(container.querySelectorAll('.content-freshness-badge'));
    expect(badges).toHaveLength(2);

    const ids = badges.map((badge) => badge.getAttribute('aria-describedby'));
    expect(ids[0]).toBeTruthy();
    expect(ids[1]).toBeTruthy();
    expect(ids[0]).not.toBe(ids[1]);

    for (const id of ids) {
      const target = document.getElementById(id);
      expect(target).not.toBeNull();
      expect(target.textContent).toContain('never updated automatically on page visits');
    }
  });

  it('toggles details panel with thresholds, handles equal thresholds, and closes on Escape returning focus', () => {
    const container = mount(
      <ContentFreshnessBadge
        service={{
          id: 'svc-eq',
          lastReviewedAt: '2026-11-20',
          officialSources: [{ url: 'https://example.gov.in', lastVerified: '2026-11-25' }]
        }}
        policy={{ freshMaxDays: 30, agingMaxDays: 30 }}
        now="2026-12-01"
      />
    );

    const toggleBtn = container.querySelector('button[aria-expanded]');
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.content-freshness-panel')).toBeNull();

    act(() => {
      toggleBtn.click();
    });

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    const panel = container.querySelector('.content-freshness-panel');
    expect(panel).not.toBeNull();
    expect(panel.getAttribute('role')).toBe('region');
    expect(panel.textContent).toContain('6 days ago');
    expect(panel.textContent).toContain('officialSources[].lastVerified');
    expect(panel.textContent).toContain('0–30 days: Recently reviewed; over 30 days: Review overdue');
    expect(panel.textContent).not.toContain('31–30 days');
    expect(panel.textContent).toContain('never changed automatically by visiting this page');

    act(() => {
      panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(container.querySelector('.content-freshness-panel')).toBeNull();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggleBtn);
  });

  it('hides raw invalid or sensitive metadata and surfaces safe warnings for invalid policy and clock', () => {
    const container = mount(
      <ContentFreshnessBadge
        service={{
          id: 'svc-sensitive',
          lastReviewedAt: 'alice@example.com',
          reviewDate: '987654321098'
        }}
        policy={{ freshMaxDays: 100, agingMaxDays: 20 }}
        now="2026-12-01"
      />
    );

    const toggleBtn = container.querySelector('button[aria-expanded]');
    act(() => {
      toggleBtn.click();
    });

    expect(container.textContent).not.toContain('alice@example.com');
    expect(container.textContent).not.toContain('987654321098');
    expect(container.textContent).toContain('Recorded review date was invalid and was ignored.');
    expect(container.textContent).toContain('using default 30/90-day thresholds');

    act(() => {
      root.render(
        <ContentFreshnessBadge
          service={{ id: 'svc-clock', lastReviewedAt: '2026-11-25' }}
          now="bad-clock"
        />
      );
    });

    const badge = container.querySelector('.content-freshness-badge');
    expect(badge.getAttribute('data-freshness-status')).toBe('UNAVAILABLE');
    expect(badge.getAttribute('role')).toBe('alert');
    expect(badge.textContent).toContain('2026-11-25');
  });

  it('supports retry and focus recovery without mutating service data, storage, or network', () => {
    const logSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      throw new Error('Unexpected fetch call');
    });
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    let shouldFail = true;
    let getterCalls = 0;
    const flakyService = { id: 'svc-flaky', lastReviewedAt: '2026-11-28' };
    Object.defineProperty(flakyService, 'officialSources', {
      enumerable: true,
      get() {
        getterCalls += 1;
        if (shouldFail) {
          throw new Error('transient-secret-failure');
        }
        return [{ url: 'https://example.gov.in', lastVerified: '2026-11-29' }];
      }
    });
    const onRetry = vi.fn();

    const container = mount(
      <ContentFreshnessBadge service={flakyService} now="2026-12-01" onRetry={onRetry} />
    );

    const initialRetryBtn = container.querySelector('button[aria-label="Retry checking service guidance freshness"]');
    expect(initialRetryBtn).not.toBeNull();
    expect(container.textContent).not.toContain('transient-secret-failure');
    expect(getterCalls).toBe(1);

    // Retry while still failing keeps focus on Retry and increments attempt label.
    act(() => {
      initialRetryBtn.click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    const badgeAfterFail = container.querySelector('.content-freshness-badge');
    expect(badgeAfterFail.getAttribute('data-freshness-status')).toBe('UNAVAILABLE');
    expect(badgeAfterFail.getAttribute('aria-label')).toContain('attempt 2');
    expect(document.activeElement).toBe(
      container.querySelector('button[aria-label="Retry checking service guidance freshness"]')
    );

    // Recover on next retry and verify focus moves to the recovered status element.
    shouldFail = false;
    act(() => {
      container.querySelector('button[aria-label="Retry checking service guidance freshness"]').click();
    });
    expect(onRetry).toHaveBeenCalledTimes(2);
    const recoveredBadge = container.querySelector('.content-freshness-badge');
    expect(recoveredBadge.getAttribute('data-freshness-status')).toBe('FRESH');
    expect(recoveredBadge.textContent).toContain('2026-11-29');
    expect(document.activeElement).toBe(recoveredBadge);
    expect(container.querySelector('button[aria-label="Retry checking service guidance freshness"]')).toBeNull();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalled();
  });
});
