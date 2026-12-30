// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import GovtSchoolTransferContinuity from './GovtSchoolTransferContinuity.jsx';
import { clearWorkspaceState, STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearWorkspaceState();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <GovtSchoolTransferContinuity {...props} />
      </MemoryRouter>,
    );
  });
  return host;
}

function setSelectValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function setInputValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function clickButtonByText(container, text) {
  const btn = [...container.querySelectorAll('button')].find((b) =>
    b.textContent.includes(text),
  );
  if (!btn) throw new Error(`Button containing "${text}" not found.`);
  act(() => {
    btn.click();
  });
  return btn;
}

describe('GovtSchoolTransferContinuity UI (#6898)', () => {
  it('renders single H1, scope disclaimer, privacy banner, and supports keyboard tab navigation', () => {
    const el = renderPage();
    expect(el.querySelectorAll('h1')).toHaveLength(1);
    expect(el.textContent).toContain('NOT a government authority');
    expect(el.textContent).toContain('Data minimization active');

    const tabs = [...el.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('validates same-state inter-state mismatch and reveals local-body selector dynamically', () => {
    const el = renderPage();
    const selects = [...el.querySelectorAll('select')];
    const originSelect = selects[0];
    const destSelect = selects[1];
    const mgmtSelect = selects[2];

    setSelectValue(originSelect, 'Delhi');
    setSelectValue(destSelect, 'Delhi');
    clickButtonByText(el, 'Review authorities');
    expect(el.textContent).toContain('Origin and destination states match');
    expect(destSelect.getAttribute('aria-describedby')).toBeTruthy();

    setSelectValue(destSelect, 'Karnataka');
    setSelectValue(mgmtSelect, 'local_body');
    expect(el.textContent).toContain('Local-body authority type');

    clickButtonByText(el, 'Review authorities');
    expect(el.textContent).toContain('4-Tier Authority Matrix');
    expect(el.textContent).toContain('Source Unavailable');
    expect(el.querySelectorAll('a[target="_blank"][rel="noopener noreferrer"]').length).toBeGreaterThan(0);
  });

  it('handles loading, error + retry, empty source registry, and restore flows', async () => {
    let resolveFn;
    const pendingLoader = () =>
      new Promise((resolve) => {
        resolveFn = resolve;
      });

    const el = renderPage({ loadSources: pendingLoader });
    expect(el.querySelector('[aria-busy="true"]')).not.toBeNull();
    await act(async () => {
      await Promise.resolve();
    });
    expect(typeof resolveFn).toBe('function');
    await act(async () => {
      resolveFn([]);
    });
    expect(el.textContent).toContain('No official source records loaded');
    clickButtonByText(el, 'Restore bundled sources');
    expect(el.querySelector('[role="tablist"]')).not.toBeNull();

    act(() => root.unmount());
    host.remove();

    let calls = 0;
    const flakyLoader = () => {
      calls += 1;
      if (calls === 1) return Promise.reject(new Error('Simulated network failure'));
      return Promise.resolve([
        {
          id: 'central-test',
          title: 'Test Official Portal',
          issuingAuthority: 'MoE',
          authorityLevel: 'central',
          applicableGeography: 'All India',
          ruleVersion: 'v1',
          status: 'verified',
          sourceUrl: 'https://udiseplus.gov.in',
          sourceTitle: 'UDISE+',
          lastVerified: '2026-12-20',
          states: ['ALL'],
          summary: 'Summary',
          caveat: 'Caveat',
          amendmentHistory: [],
        },
      ]);
    };

    const el2 = renderPage({ loadSources: flakyLoader });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(el2.textContent).toContain('Simulated network failure');
    await act(async () => {
      clickButtonByText(el2, 'Retry loading');
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(el2.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('shows offline banner on offline event and flags external portal links at point of use', () => {
    const el = renderPage({ initialOffline: false });
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(el.textContent).toContain('You appear to be offline');

    clickButtonByText(el, '2. Authorities & Process');
    expect(el.textContent).toContain('Offline: portal link requires connection');

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(el.textContent).not.toContain('You appear to be offline');
  });

  it('supports source search empty state with reset, and blocks PII in correction drafts & notes', () => {
    const el = renderPage();
    clickButtonByText(el, '4. Sources & Freshness');
    const searchInput = el.querySelector('input[type="search"]');
    setInputValue(searchInput, 'no-such-record-xyz');
    expect(el.textContent).toContain('No official source records match');
    clickButtonByText(el, 'Reset source filters');
    expect(el.textContent).toContain('RTE Act 2009');

    clickButtonByText(el, '5. Packet & Corrections');
    const textareas = el.querySelectorAll('textarea');
    const noteBox = textareas[0];
    setInputValue(noteBox, 'Student Aadhaar 1234 5678 9012');
    expect(el.textContent).toContain('blocked because it appears to contain sensitive data');
    expect(el.querySelector('pre').textContent).toContain('[REDACTED:AADHAAR_OR_12DIGIT]');
    expect(el.querySelector('pre').textContent).not.toContain('1234 5678 9012');

    const geoInput = [...el.querySelectorAll('input[type="text"]')][0];
    const summaryBox = textareas[1];
    setInputValue(geoInput, 'Pune, Maharashtra');
    setInputValue(summaryBox, 'Call 9876543210 about notice update');
    clickButtonByText(el, 'Validate & save local draft');
    expect(el.textContent).not.toContain('Saved public-safe local correction draft');
    expect(el.textContent).toContain('Phone / mobile number');

    setInputValue(summaryBox, 'Official state portal notice dated 14/05/2026 moved to a new URL.');
    clickButtonByText(el, 'Validate & save local draft');
    expect(el.textContent).toContain('Local Draft — Not Published');
    expect(el.textContent).toContain('Saved public-safe local correction draft');
    expect(el.textContent).toContain('Ensure this DD/MM/YYYY date refers to a public circular/notice');
  });

  it('gives Flag issue buttons unique accessible names, moves focus, and clears draft inputs on reset', () => {
    const el = renderPage();
    clickButtonByText(el, '4. Sources & Freshness');
    const flagButtons = [...el.querySelectorAll('button')].filter((b) =>
      b.textContent.trim() === 'Flag issue',
    );
    expect(flagButtons.length).toBeGreaterThan(2);
    const ariaLabels = flagButtons.map((b) => b.getAttribute('aria-label'));
    expect(ariaLabels.every((label) => label && label.startsWith('Flag issue with '))).toBe(true);
    expect(new Set(ariaLabels).size).toBe(ariaLabels.length);

    act(() => {
      flagButtons[0].click();
    });
    expect(el.textContent).toContain('Draft a Source Correction Report');
    const selects = [...el.querySelectorAll('select')];
    expect(document.activeElement).toBe(selects[0]);

    const geoInput = [...el.querySelectorAll('input[type="text"]')][0];
    setInputValue(geoInput, 'Bhopal, Madhya Pradesh');
    clickButtonByText(el, 'Validate & save local draft');
    expect(el.textContent).toContain('Please fix 1 issue before saving this local draft');
    expect(el.querySelector('form [role="alert"]')).not.toBeNull();

    clickButtonByText(el, 'Clear session & local data');
    expect(geoInput.value).toBe('');
    expect(el.querySelector('form [role="alert"]')).toBeNull();
  });

  it('recovers safely from corrupted localStorage and respects opt-in persistence + clear action', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const el = renderPage();
    expect(el.textContent).toContain('Storage Recovery Notice');

    const persistCheckbox = el.querySelector('footer input[type="checkbox"]');
    act(() => {
      persistCheckbox.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    clickButtonByText(el, 'Clear session & local data');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(el.textContent).toContain('cleared');
  });
});
