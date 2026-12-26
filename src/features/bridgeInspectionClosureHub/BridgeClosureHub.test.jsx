// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import BridgeClosureHub from './BridgeClosureHub.jsx';
import { SAMPLE_BRIDGE_NOTICES } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
  };
}

function renderHub(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <BridgeClosureHub storage={createMemoryStorage()} {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('BridgeClosureHub integration journeys (#6229)', () => {
  it('completes main discovery journey: conflict alert, mode table, schematic map navigation, and printable summary', () => {
    const el = renderHub();

    expect(el.querySelector('h1').textContent).toContain('Bridge Inspection Closure Notice');
    expect(el.textContent).toContain('Illustrative demonstration dataset');
    expect(el.textContent).toContain('Contradictory traffic notices flagged for editorial review');
    expect(el.textContent).toContain('Old Station Link Bridge');
    expect(el.textContent).toContain('Call 112');

    // Keyboard-friendly schematic map node toggle
    const altNodeBtn = Array.from(el.querySelectorAll('.bic-node-btn')).find((b) =>
      b.textContent.includes('Old Station Link Bridge'),
    );
    expect(altNodeBtn).toBeTruthy();
    act(() => {
      altNodeBtn.click();
    });
    expect(altNodeBtn.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.bic-node-detail').textContent).toContain('Approved detour');

    // Printable summary preview & print call
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const printBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print diversion summary'),
    );
    act(() => {
      printBtn.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    const previewBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Show text preview'),
    );
    act(() => {
      previewBtn.click();
    });
    expect(el.querySelector('.bic-print-preview').textContent).toContain('https://nhai.gov.in/');
  });

  it('switches to amended/superseded detour notices, stale/unavailable notices, and displays proper caveats', () => {
    const el = renderHub();

    // Select BR-IND-2026-302 (amended notice with changed detour)
    const amendedBtn = Array.from(el.querySelectorAll('.bic-notice-item')).find((b) =>
      b.textContent.includes('BR-IND-2026-302'),
    );
    act(() => {
      amendedBtn.click();
    });
    expect(el.textContent).toContain('Dockside Arterial Road (Updated Approved Diversion)');
    expect(el.textContent).toContain('Superseded — do not use');

    // Select BR-IND-2026-601 (stale, unavailable source, no approved detour)
    const staleBtn = Array.from(el.querySelectorAll('.bic-notice-item')).find((b) =>
      b.textContent.includes('BR-IND-2026-601'),
    );
    act(() => {
      staleBtn.click();
    });
    expect(el.textContent).toContain('Stale verification warning');
    expect(el.textContent).toContain('Official notice source unavailable');
    expect(el.textContent).toContain('No authority-published detour available');
  });

  it('filters notices, shows empty recovery state, and resets cleanly', () => {
    const el = renderHub();
    const search = el.querySelector('#bic-search');

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    act(() => {
      setter.call(search, 'zzznomatch999');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(el.textContent).toContain('No bridge notices match these filters');

    const resetBtn = Array.from(el.querySelectorAll('.bic-state-box button')).find((b) =>
      b.textContent.includes('Reset filters'),
    );
    act(() => {
      resetBtn.click();
    });
    expect(el.querySelectorAll('.bic-notice-item').length).toBe(SAMPLE_BRIDGE_NOTICES.length);
  });

  it('switches UI language labels to Hindi', () => {
    const el = renderHub();
    const langSelect = el.querySelector('#bic-language');
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    act(() => {
      setter.call(langSelect, 'hi');
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(el.querySelector('h1').textContent).toContain('पुल निरीक्षण बंदी सूचना');
    expect(el.textContent).toContain('रिवरफ्रंट बाईपास पुल');
  });

  it('recovers from failed source retrieval using retry action', async () => {
    let calls = 0;
    const loadNoticesFn = vi.fn(async ({ simulateFailure }) => {
      calls += 1;
      if (simulateFailure) throw new Error('Source feed offline');
      return SAMPLE_BRIDGE_NOTICES;
    });

    const el = renderHub({ loadNoticesFn });
    const simBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Simulate source failure'),
    );
    await act(async () => {
      simBtn.click();
    });
    expect(el.textContent).toContain('Could not retrieve bridge notices');
    expect(el.textContent).toContain('Source feed offline');

    const retryBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry loading notices'),
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(calls).toBe(2);
    expect(el.querySelectorAll('.bic-notice-item').length).toBe(SAMPLE_BRIDGE_NOTICES.length);
  });

  it('redacts personal data and structural details in local editorial review flags', () => {
    const el = renderHub();
    const noteBox = el.querySelector('#bic-flag-note');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    act(() => {
      setter.call(noteBox, 'Crack width 15mm reported by 9876543210');
      noteBox.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const form = noteBox.closest('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(el.textContent).toContain('automatically redacted before saving');
    expect(el.textContent).not.toContain('9876543210');
    expect(el.textContent).not.toContain('15mm');
  });
});
