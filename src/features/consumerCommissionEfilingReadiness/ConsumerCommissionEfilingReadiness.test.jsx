// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConsumerCommissionEfilingReadiness from './ConsumerCommissionEfilingReadiness.jsx';
import { clearWorkspaceState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

async function renderApp(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ConsumerCommissionEfilingReadiness {...props} />
      </MemoryRouter>
    );
  });
  return container;
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
  clearWorkspaceState();
});

describe('ConsumerCommissionEfilingReadiness UI & accessibility', () => {
  it('renders single h1, non-government disclaimer, all authority tiers, and point-of-use sources', async () => {
    const el = await renderApp();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('not a government service');
    expect(el.textContent).toContain('Central / National');
    expect(el.textContent).toContain('State / Union Territory');
    expect(el.textContent).toContain('District');
    expect(el.textContent).toContain('Local Body / Frontline');
    expect(el.textContent).toContain('Territorial link matched');
    expect(el.textContent).not.toMatch(/\bmatched\b\s*At least one District/i);
    expect(el.textContent).toContain('https://e-jagriti.gov.in/');
    expect(el.textContent).toContain('Last verified');
    expect(el.querySelectorAll('.ccer-result-box .ccer-inline-provenance a').length).toBe(4);
    expect(el.querySelectorAll('.ccer-tier-card .ccer-inline-provenance a').length).toBe(4);
  });

  it('supports keyboard tab navigation across ArrowRight, ArrowLeft, Home, and End', async () => {
    const el = await renderApp();
    const tabs = el.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(7);

    await act(async () => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[6].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');
  });

  it('displays validation errors, offline banner, loading state, and recoverable error state', async () => {
    const loadingEl = await renderApp({ initialViewState: 'loading' });
    expect(loadingEl.querySelector('[aria-busy="true"]')).not.toBeNull();
    act(() => root.unmount());
    container.remove();

    const errorEl = await renderApp({ initialViewState: 'error' });
    expect(errorEl.querySelector('[role="alert"]')).not.toBeNull();
    const retryBtn = Array.from(errorEl.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    await act(async () => retryBtn.click());
    expect(errorEl.querySelector('[role="tablist"]')).not.toBeNull();
    act(() => root.unmount());
    container.remove();

    const offlineEl = await renderApp({ initialOffline: true });
    expect(offlineEl.textContent).toContain('Offline mode:');
    const amtInput = offlineEl.querySelector('#ccer-consideration');
    await act(async () => {
      setInputValue(amtInput, 'abc');
    });
    const submitBtn = Array.from(offlineEl.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Validate & check readiness')
    );
    await act(async () => submitBtn.click());
    expect(offlineEl.querySelector('[role="alert"]').textContent).toContain(
      'non-negative rupee amount'
    );
    expect(amtInput.getAttribute('aria-describedby')).toBe('ccer-consideration-err');
    expect(
      offlineEl.querySelector('.ccer-error-summary-link')?.getAttribute('href')
    ).toBe('#ccer-consideration');

    const refDateInput = offlineEl.querySelector('#ccer-ref-date');
    await act(async () => setInputValue(refDateInput, ''));
    expect(offlineEl.textContent).toContain('Reference date check:');
  });

  it('shows session-only notice when browser storage is blocked', async () => {
    const proto = Object.getPrototypeOf(window.localStorage);
    vi.spyOn(proto, 'setItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const el = await renderApp();
    expect(el.textContent).toContain('Session-only storage:');
  });

  it('activates privacy shield notice, avoids links nested in labels, tracks notes, and flags legacy sources', async () => {
    const el = await renderApp({ initialTab: 'documents' });
    expect(el.querySelectorAll('.ccer-check-row label a').length).toBe(0);
    expect(el.querySelectorAll('.ccer-check-row .ccer-inline-provenance a').length).toBeGreaterThan(
      0
    );
    const noteBox = el.querySelector('#ccer-private-note');
    await act(async () => {
      setInputValue(noteBox, 'My phone is 9876543210 and case CC/2026/12345');
    });
    expect(el.textContent).toContain('Privacy shield active:');

    // Switch to Stages & Tracker tab and verify empty state + adding/removing note
    const stagesTab = el.querySelector('#ccer-tab-stages');
    await act(async () => stagesTab.click());
    expect(el.textContent).toContain('No private progress notes yet');

    const labelInput = el.querySelector('#ccer-note-label');
    await act(async () => setInputValue(labelInput, 'Mixer defect follow-up'));
    const saveBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save private note locally')
    );
    await act(async () => saveBtn.click());
    expect(el.textContent).toContain('Mixer defect follow-up');

    const removeBtn = el.querySelector('button[aria-label="Delete note Mixer defect follow-up"]');
    await act(async () => removeBtn.click());
    expect(el.textContent).toContain('No private progress notes yet');

    // Switch to Sources tab and verify stale/superseded/conflicting/incomplete edge cases appear
    const sourcesTab = el.querySelector('#ccer-tab-sources');
    await act(async () => sourcesTab.click());
    expect(el.textContent).toContain('Superseded');
    expect(el.textContent).toContain('Unavailable');
    expect(el.textContent).toContain('Conflicting');
    expect(el.textContent).toContain('Incomplete');
    expect(el.textContent).toContain('Stale');
    expect(el.textContent).toContain('Legacy link (superseded — verify e-Jagriti instead)');
    expect(el.textContent).toContain('Last-known link (reported unavailable)');
    expect(el.querySelectorAll('.ccer-source-card--edge-case').length).toBeGreaterThan(0);

    // Switch to Report Gap tab and generate sanitized Markdown draft
    const reportTab = el.querySelector('#ccer-tab-correction');
    await act(async () => reportTab.click());
    const corrSummary = el.querySelector('#ccer-corr-summary');
    await act(async () => setInputValue(corrSummary, 'State notice outdated, ping user@example.org'));
    const genBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Generate sanitized draft')
    );
    await act(async () => genBtn.click());
    const pre = el.querySelector('pre');
    expect(pre.textContent).toContain('[REDACTED_EMAIL]');
    expect(pre.textContent).not.toContain('user@example.org');
  });
});
