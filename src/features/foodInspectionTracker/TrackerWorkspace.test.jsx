// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import TrackerWorkspace from './TrackerWorkspace.jsx';
import route from '../../learn/routes/food-safety-inspection-tracker.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  window.localStorage.clear();
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) host.remove();
  vi.restoreAllMocks();
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('TrackerWorkspace UI and accessibility', () => {
  it('registers the auto-discovered learn route cleanly', () => {
    expect(route[0].path).toBe('food-safety-inspection-tracker');
    expect(typeof route[0].load).toBe('function');
  });

  it('renders single h1, tier distinctions, and loading state on initial SSR', () => {
    const html = renderToStaticMarkup(<TrackerWorkspace asOfDate="2026-12-25" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Official Public Record');
    expect(html).toContain('Community Observation (Unverified)');
    expect(html).toContain('Private User Notes (Local Only)');
    expect(html).toContain('Loading live source-review verification status');
  });

  it('renders unavailable-source banner on 503 while keeping official records usable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) })),
    );
    await act(async () => {
      root.render(<TrackerWorkspace asOfDate="2026-12-25" />);
      await flush();
    });
    expect(host.textContent).toContain('currently unavailable');
    expect(host.textContent).toContain('FoSCoS — Food Safety Compliance System');
  });

  it('renders error banner with retry button on unexpected HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })),
    );
    await act(async () => {
      root.render(<TrackerWorkspace asOfDate="2026-12-25" />);
      await flush();
    });
    expect(host.textContent).toContain('Could not load source review statuses (HTTP 500)');
    expect(host.textContent).toContain('Retry');
  });

  it('shows stale-source warnings when asOfDate exceeds freshness threshold', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })),
    );
    await act(async () => {
      root.render(<TrackerWorkspace asOfDate="2027-04-01" />);
      await flush();
    });
    expect(host.textContent).toContain('Stale-source warning');
  });

  it('filters to empty state and resets cleanly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })),
    );
    await act(async () => {
      root.render(<TrackerWorkspace asOfDate="2026-12-25" />);
      await flush();
    });

    const searchInput = host.querySelector('#fsit-search');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(searchInput, 'zzz-no-such-record-xyz');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('No matching official sources found');

    const clearBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Clear Search & Filters'),
    );
    await act(async () => {
      clearBtn.click();
    });
    expect(host.textContent).toContain('FoSCoS — Food Safety Compliance System');
  });

  it('supports keyboard tab navigation across sections', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })),
    );
    await act(async () => {
      root.render(<TrackerWorkspace asOfDate="2026-12-25" />);
      await flush();
    });

    const firstTab = host.querySelector('#fsit-tab-sources');
    await act(async () => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#fsit-tab-checklist').getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Enquiry & Compliance Response Checklist');
  });
});
