// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import DisabilityUdidNavigator6911 from './DisabilityUdidNavigator6911.jsx';
import { STORAGE_KEY } from './schema.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function createAdapter() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
    _map: map,
  };
}

async function mount(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<DisabilityUdidNavigator6911 asOfDate="2026-12-30" {...props} />);
  });
}

function setNativeValue(element, value) {
  const proto =
    element instanceof window.HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : element instanceof window.HTMLSelectElement
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(element, value);
  element.dispatchEvent(new Event(element instanceof window.HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('DisabilityUdidNavigator6911 UI and accessibility', () => {
  it('renders non-government disclaimer, privacy notice, and guided 4-step controls', async () => {
    await mount({ storageAdapter: createAdapter() });
    expect(host.textContent).toContain('Not a Government Service');
    expect(host.textContent).toContain('Privacy-minimized');
    expect(host.querySelector('h1')?.textContent).toContain('Disability Certificate');

    const nextBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Next step')
    );
    expect(nextBtn).toBeTruthy();
    await act(async () => nextBtn.click());
    expect(host.textContent).toContain('Step 2: Select State/UT and local geography');
    await act(async () => nextBtn.click());
    expect(host.textContent).toContain('Step 3: Additional factors');
  });

  it('supports loading, error with retry, and offline/online live transitions', async () => {
    await mount({ initialLoading: true, storageAdapter: createAdapter() });
    expect(host.querySelector('[aria-busy="true"]')).toBeTruthy();

    act(() => root.unmount());
    await mount({ initialError: 'Catalog unavailable', storageAdapter: createAdapter() });
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Catalog unavailable');
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry loading offline catalog')
    );
    await act(async () => retryBtn.click());
    expect(host.querySelector('[role="tablist"]')).toBeTruthy();

    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(host.textContent).toContain('[OFFLINE]');
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    expect(host.textContent).toContain('[ONLINE]');
  });

  it('supports roving-tabIndex keyboard navigation across tabs', async () => {
    await mount({ storageAdapter: createAdapter() });
    const tabs = Array.from(host.querySelectorAll('[role="tab"]'));
    expect(tabs.length).toBe(5);
    tabs[0].focus();

    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('validates invalid Form-VIII rejection date and handles synthetic sample scenario', async () => {
    await mount({ storageAdapter: createAdapter() });
    const step3Btn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('3. Factors & Dates')
    );
    await act(async () => step3Btn.click());

    const dateInput = host.querySelector('#udid6911-rejection-date');
    await act(async () => setNativeValue(dateInput, '2026-02-30'));
    const submitBtn = Array.from(host.querySelectorAll('button[type="submit"]')).find((b) =>
      b.textContent.includes('Update guidance')
    );
    await act(async () => submitBtn.click());
    expect(dateInput.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('YYYY-MM-DD');

    const sampleBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Load synthetic example')
    );
    await act(async () => sampleBtn.click());
    expect(host.textContent).toContain('Section 58(3)');
  });

  it('shows empty states with filter resets on statuses and sources, and builds redacted correction drafts', async () => {
    await mount({ initialTab: 'prepare', storageAdapter: createAdapter() });
    const statusSearch = host.querySelector('#udid6911-status-search');
    await act(async () => setNativeValue(statusSearch, 'nonexistent-status-xyz'));
    expect(host.textContent).toContain('No status explanations match your search.');
    const resetStatusBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset status filters')
    );
    await act(async () => resetStatusBtn.click());
    expect(host.textContent).toContain('Application Submitted');

    const sourcesTab = host.querySelector('#udid6911-tab-sources');
    await act(async () => sourcesTab.click());
    const srcSearch = host.querySelector('#udid6911-src-search');
    await act(async () => setNativeValue(srcSearch, 'nonexistent-source-xyz'));
    expect(host.textContent).toContain('No official sources matched your filters.');
    const resetSrcBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset source filters')
    );
    await act(async () => resetSrcBtn.click());
    expect(host.textContent).toContain('Swavlamban Portal');

    const desc = host.querySelector('#udid6911-rep-desc');
    await act(async () =>
      setNativeValue(desc, 'Updated circular notice; phone 9876543210 removed automatically.')
    );
    const urlInput = host.querySelector('#udid6911-rep-url');
    await act(async () => setNativeValue(urlInput, 'https://evil.example.com/'));
    const genBtn = Array.from(host.querySelectorAll('button[type="submit"]')).find((b) =>
      b.textContent.includes('Generate redacted draft')
    );
    await act(async () => genBtn.click());
    expect(urlInput.getAttribute('aria-invalid')).toBe('true');

    await act(async () => setNativeValue(urlInput, 'https://www.swavlambancard.gov.in/'));
    await act(async () => genBtn.click());
    const preview = host.querySelector('pre[aria-label="Redacted correction draft preview"]');
    expect(preview?.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('Sensitive data redacted automatically');
  });

  it('keeps local storage opt-in only and clears data completely when requested', async () => {
    const adapter = createAdapter();
    await mount({ initialTab: 'privacy', storageAdapter: adapter });
    expect(adapter._map.has(STORAGE_KEY)).toBe(false);
    expect(host.textContent).toContain('"isPublicView": false');

    const consent = host.querySelector('#udid6911-consent');
    await act(async () => consent.click());
    expect(adapter._map.has(STORAGE_KEY)).toBe(true);

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear all local data')
    );
    await act(async () => clearBtn.click());
    expect(adapter._map.has(STORAGE_KEY)).toBe(false);
  });

  it('preselects a source when jumping from Decision Guide Report button', async () => {
    await mount({ storageAdapter: createAdapter() });
    const reportBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Report incorrect info')
    );
    expect(reportBtn).toBeTruthy();
    await act(async () => reportBtn.click());
    expect(host.querySelector('#udid6911-tab-sources')?.getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('#udid6911-rep-source')?.value).toBe('src-udid-portal');
  });
});
