// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ChildProtectionReferralDirectory from './ChildProtectionReferralDirectory.jsx';
import { STORAGE_KEY, clearAllLocalDirectoryState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearAllLocalDirectoryState();
});

function renderPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <ChildProtectionReferralDirectory {...props} />
      </MemoryRouter>,
    );
  });
  return host;
}

function setFieldValue(el, value) {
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

function clickButton(container, text) {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent.toLowerCase().includes(text.toLowerCase()),
  );
  if (!btn) throw new Error(`Button not found: ${text}`);
  act(() => {
    btn.click();
  });
  return btn;
}

describe('ChildProtectionReferralDirectory UI, states & accessibility (#6899)', () => {
  it('renders single H1, skip link, non-gov disclaimer, emergency 112/1098, zero auto-storage writes, and keyboard tab navigation', () => {
    window.localStorage.clear();
    const container = renderPage();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('a.cprd-skip-link').getAttribute('href')).toBe(
      '#cprd-main-content',
    );
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.textContent).toContain('Not a government service');
    expect(container.textContent).toContain('112');
    expect(container.textContent).toContain('1098');
    expect(container.textContent).toContain('Section 74');

    const firstTab = container.querySelector('#cprd-tab-workflow');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#cprd-tab-directory').getAttribute('aria-selected')).toBe('true');

    const dirTab = container.querySelector('#cprd-tab-directory');
    act(() => {
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(container.querySelector('#cprd-tab-sources').getAttribute('aria-selected')).toBe('true');

    const sourcesTab = container.querySelector('#cprd-tab-sources');
    act(() => {
      sourcesTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(container.querySelector('#cprd-tab-workflow').getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdictions to show conflicting notices (MH), stale/outdated/incomplete/unavailable warnings, and decision routing', () => {
    const container = renderPage();

    const stateSelect = container.querySelector('#cprd-state-select');
    setFieldValue(stateSelect, 'MH');
    expect(container.textContent).toContain('Side-by-Side Comparison of Conflicting Official Notices');
    expect(container.textContent).toContain('MH-1098-INT-Circ-2026-A');
    expect(container.textContent).toContain('MH-1098-STD-Circ-2025-B');

    setFieldValue(stateSelect, 'AS');
    expect(container.textContent).toContain('Directory Entry Unavailable');
    expect(container.textContent).toContain('Verified fallback authority');

    const immediateRadio = container.querySelector('input[name="cprd-q-situation"][value="immediate"]');
    act(() => {
      immediateRadio.click();
    });
    expect(container.textContent).toContain('Immediate danger: call 112');
    expect(container.textContent).toContain('Point-of-Use Official Sources & Freshness');
  });

  it('implements and tests loading, error + retry, offline, and empty + reset states', () => {
    const loadingContainer = renderPage({ initialViewState: 'loading' });
    expect(loadingContainer.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(loadingContainer.textContent).toContain('112');
    act(() => root.unmount());
    host.remove();

    const errorContainer = renderPage({ initialViewState: 'error' });
    expect(errorContainer.querySelector('[role="alert"]')).not.toBeNull();
    expect(errorContainer.textContent).toContain('1098');
    clickButton(errorContainer, 'Retry');
    expect(errorContainer.querySelector('#cprd-state-select')).not.toBeNull();
    act(() => root.unmount());
    host.remove();

    const offlineContainer = renderPage({ initialOffline: true });
    expect(offlineContainer.textContent).toContain('Offline mode:');
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(offlineContainer.textContent).not.toContain('Offline mode:');
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(offlineContainer.textContent).toContain('Offline mode:');
    act(() => root.unmount());
    host.remove();

    const dirContainer = renderPage({ initialTab: 'directory' });
    const table = dirContainer.querySelector('table.cprd-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);

    const search = dirContainer.querySelector('#cprd-search-input');
    setFieldValue(search, 'zzz-no-match-office');
    expect(dirContainer.textContent).toContain('No matching directory entries');
    clickButton(dirContainer, 'Reset all filters');
    expect(dirContainer.querySelector('table.cprd-table')).not.toBeNull();
  });

  it('blocks sensitive PII in follow-up log & correction reports, prevents public leaks, and supports quick wipe', () => {
    const container = renderPage({ initialTab: 'followup' });

    const tagInput = container.querySelector('#cprd-fu-tag');
    const noteInput = container.querySelector('#cprd-fu-note');
    setFieldValue(tagInput, '9876543210');
    setFieldValue(noteInput, 'Child name: Test Minor Aadhaar 2345 6789 0123');
    act(() => {
      noteInput.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Blocked for safeguarding');
    expect(container.textContent).toContain('No private follow-up reminders recorded yet');

    setFieldValue(tagInput, 'REF-SAFE-01');
    setFieldValue(noteInput, 'Called 1098 to ask for active CWC sitting hours.');
    act(() => {
      noteInput.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('REF-SAFE-01');

    clickButton(container, 'Preview Sanitized Export Summary');
    expect(container.querySelector('pre.cprd-pre').textContent).toContain('REF-SAFE-01');
    expect(container.querySelector('pre.cprd-pre').textContent).toContain('Section 74');

    // Correction draft stays private and never leaks into public directory tab
    clickButton(container, 'Escalation & Sources');
    const corrSummary = container.querySelector('#cprd-corr-summary');
    const corrUrl = container.querySelector('#cprd-corr-url');
    setFieldValue(corrUrl, 'https://example.org/bad');
    setFieldValue(corrSummary, 'Updated circular published on official GNCTD portal page.');
    act(() => {
      corrSummary.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('.gov.in');

    setFieldValue(corrUrl, 'https://wcd.delhi.gov.in/');
    setFieldValue(corrSummary, 'UNIQUE-PRIVATE-DRAFT-TOKEN official circular version updated.');
    act(() => {
      corrSummary.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('private_review_only');

    clickButton(container, '4-Tier Directory');
    expect(container.textContent).not.toContain('UNIQUE-PRIVATE-DRAFT-TOKEN');

    // Area Type filter distinguishes urban vs rural local-body records, and Reset restores full list
    const stateFilter = container.querySelector('#cprd-filter-state');
    const tierFilter = container.querySelector('#cprd-filter-tier');
    const areaFilter = container.querySelector('#cprd-filter-area');
    setFieldValue(stateFilter, 'KA');
    setFieldValue(tierFilter, 'local');
    setFieldValue(areaFilter, 'rural');
    expect(container.textContent).toContain('Karnataka Gram Panchayat VLCPC');
    expect(container.textContent).not.toContain('Karnataka Urban Ward Child Protection Committee');
    clickButton(container, 'Reset filters');
    expect(container.textContent).toContain('Karnataka Urban Ward Child Protection Committee');

    // Escalation ladder shows point-of-use freshness badges and drafts can be removed
    clickButton(container, 'Escalation & Sources');
    expect(
      container.querySelector('[aria-labelledby="cprd-escalation-heading"] .cprd-badge'),
    ).not.toBeNull();
    const removeDraftBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.getAttribute('aria-label')?.startsWith('Remove correction draft for'),
    );
    expect(removeDraftBtn).toBeDefined();
    act(() => {
      removeDraftBtn.click();
    });
    expect(container.textContent).not.toContain('UNIQUE-PRIVATE-DRAFT-TOKEN');

    // Clear all local data wipes reminders and opt-in state
    clickButton(container, 'Safe Follow-Up Log');
    clickButton(container, 'Clear all local data');
    expect(container.textContent).toContain('All session reminders, checklists, drafts, and local device data cleared.');
    expect(container.textContent).not.toContain('REF-SAFE-01');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('uses initialReferenceDate in follow-up form, updates note counter, handles empty records, and warns if storage clear fails', () => {
    const emptyContainer = renderPage({ records: [], initialTab: 'directory' });
    expect(emptyContainer.textContent).toContain('No matching directory entries');
    act(() => root.unmount());
    host.remove();

    const container = renderPage({
      initialTab: 'followup',
      initialReferenceDate: '2026-12-28',
    });
    expect(container.querySelector('#cprd-fu-date').value).toBe('2026-12-28');
    const noteInput = container.querySelector('#cprd-fu-note');
    setFieldValue(noteInput, 'Checked 1098');
    expect(container.querySelector('#cprd-fu-note-count').textContent).toContain('12 / 300');

    const spy = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    try {
      clickButton(container, 'Clear all local data');
      expect(container.textContent).toContain('browser storage could not be wiped');
    } finally {
      spy.mockRestore();
    }
  });
});
