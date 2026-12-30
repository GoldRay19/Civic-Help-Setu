// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LandRecordMutationNavigator6913 from './LandRecordMutationNavigator6913.jsx';
import { STORAGE_KEY } from './schema.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function render(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<LandRecordMutationNavigator6913 {...props} />);
  });
}

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function click(el) {
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  root = null;
  host = null;
});

describe('LandRecordMutationNavigator6913 UI (#6913)', () => {
  it('renders single h1, non-government disclaimer, skip link, and point-of-use official links', () => {
    render({ storageOverride: createMemoryStorage() });

    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Not a government service or legal determination');
    expect(host.querySelector('a.lrm6913-skip')?.getAttribute('href')).toBe('#lrm6913-main');

    const officialLinks = Array.from(host.querySelectorAll('a[target="_blank"]'));
    expect(officialLinks.length).toBeGreaterThan(0);
    for (const link of officialLinks) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
    expect(host.textContent).toContain('Last verified:');
    expect(host.textContent).toContain('Rule/notice version:');
  });

  it('supports keyboard tab navigation across all 6 workflow tabs', () => {
    render({ storageOverride: createMemoryStorage() });

    const navTab = host.querySelector('#lrm6913-tab-navigator');
    expect(navTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      navTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#lrm6913-tab-documents').getAttribute('aria-selected')).toBe('true');

    const docsTab = host.querySelector('#lrm6913-tab-documents');
    act(() => {
      docsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#lrm6913-tab-privacy').getAttribute('aria-selected')).toBe('true');

    const privTab = host.querySelector('#lrm6913-tab-privacy');
    act(() => {
      privTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#lrm6913-tab-navigator').getAttribute('aria-selected')).toBe('true');
  });

  it('shows jurisdiction conflict/fallback disclosures and validates dates', () => {
    render({ storageOverride: createMemoryStorage() });

    const stateSelect = host.querySelector('#lrm6913-state');
    setValue(stateSelect, 'RJ');
    expect(host.textContent).toContain('Dual official domain transition');

    setValue(stateSelect, 'OTHER');
    expect(host.textContent).toContain('refuses to substitute');

    const appDate = host.querySelector('#lrm6913-app-date');
    setValue(appDate, '2026-02-30');
    expect(appDate.getAttribute('aria-invalid')).toBe('true');
    expect(host.textContent).toContain('valid calendar date');
  });

  it('supports loading, offline, and corrupt-storage recovery states', () => {
    render({ isLoading: true, storageOverride: createMemoryStorage() });
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();

    act(() => root.unmount());
    host.remove();

    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{invalid-json' });
    render({ storageOverride: corrupt });
    expect(host.textContent).toContain('could not be read and was cleared safely');

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(host.textContent).toContain('You are offline');

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(host.textContent).toContain('Connectivity restored');
  });

  it('shows empty state for unmatched source filters and pre-fills correction report with redaction', () => {
    render({ storageOverride: createMemoryStorage() });

    click(host.querySelector('#lrm6913-tab-sources'));
    const search = host.querySelector('#lrm6913-src-query');
    setValue(search, 'zzznonexistent999');
    expect(host.textContent).toContain('No source records match');

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear filters'),
    );
    click(clearBtn);

    const reportBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Report issue'),
    );
    click(reportBtn);
    expect(host.querySelector('#lrm6913-tab-correction').getAttribute('aria-selected')).toBe('true');

    const desc = host.querySelector('#lrm6913-corr-desc');
    setValue(desc, 'Broken redirect found; please ignore phone 9876543210 completely.');
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Generate sanitized Markdown draft'),
    );
    click(submitBtn);

    const preview = host.querySelector('pre.lrm6913-pre');
    expect(preview).not.toBeNull();
    expect(preview.textContent).toContain('[REDACTED:phone]');
    expect(preview.textContent).not.toContain('9876543210');
  });

  it('enforces consent-gated storage, PII redaction in notes, and Hindi toggle', () => {
    const mem = createMemoryStorage();
    render({ storageOverride: mem });

    setValue(host.querySelector('#lrm6913-lang'), 'hi');
    expect(host.textContent).toContain('यह सरकारी सेवा या कानूनी निर्णय नहीं है');

    click(host.querySelector('#lrm6913-tab-privacy'));
    expect(mem.getItem(STORAGE_KEY)).toBeNull();

    const consentBox = host.querySelector('input[type="checkbox"]');
    click(consentBox);
    expect(mem.getItem(STORAGE_KEY)).not.toBeNull();

    setValue(host.querySelector('#lrm6913-note-ref'), 'MUT-2026-445566');
    setValue(host.querySelector('#lrm6913-note-body'), 'Survey 142/3 call 9876543210');
    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save local note'),
    );
    click(saveBtn);

    expect(host.textContent).toContain('****5566');
    expect(host.textContent).toContain('142/3');
    expect(host.textContent).not.toContain('9876543210');

    const clearAll = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear all local data'),
    );
    click(clearAll);
    expect(mem.getItem(STORAGE_KEY)).toBeNull();
  });
});
