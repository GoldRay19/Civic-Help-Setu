// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl.js';
import { STORAGE_KEY } from './schema.js';
import { clearWorkspaceState } from './storage.js';
import GovernmentHostelSafeguardingTracker from './GovernmentHostelSafeguardingTracker.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function renderTracker(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <GovernmentHostelSafeguardingTracker {...props} />
      </MemoryRouter>,
    );
  });
  return host;
}

function setNativeValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function clickButtonByText(container, text) {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent.includes(text),
  );
  if (!btn) throw new Error(`Button not found: ${text}`);
  act(() => {
    btn.click();
  });
  return btn;
}

beforeEach(() => {
  window.localStorage.clear();
  clearWorkspaceState();
  setCurrentActor(null);
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (host) host.remove();
  root = null;
  host = null;
  window.localStorage.clear();
  setCurrentActor(null);
});

describe('GovernmentHostelSafeguardingTracker component & integration tests', () => {
  it('renders single h1, non-government boundary, helplines, and keyboard tab navigation', async () => {
    const container = await renderTracker();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toContain('Not a Government Authority');
    expect(container.textContent).toContain('112');
    expect(container.textContent).toContain('1098');
    expect(container.textContent).toContain('1800-180-5522');

    const overviewTab = container.querySelector('#ghst-tab-overview');
    await act(async () => {
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#ghst-tab-directory').getAttribute('aria-selected')).toBe('true');

    // Language switch to Hindi
    const langSelect = container.querySelector('#ghst-lang-select');
    await act(async () => {
      setNativeValue(langSelect, 'hi');
    });
    expect(container.textContent).toContain('सरकारी छात्रावास निवासी सुरक्षा');

    // Verify all external links are HTTPS and carry noopener noreferrer
    const extLinks = Array.from(container.querySelectorAll('a[target="_blank"]'));
    expect(extLinks.length).toBeGreaterThan(0);
    for (const link of extLinks) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
  });

  it('filters strictly by jurisdiction, warns on mixed authorities, and shows honest unavailable/conflicting states', async () => {
    const container = await renderTracker({ initialTab: 'directory' });
    expect(container.textContent).toContain('Multiple authorities shown');
    expect(container.textContent).toContain('Records With Unavailable Counts');

    // Filter to Maharashtra -> hides mixed authority warning
    const stateSelect = container.querySelector('#ghst-state-select');
    await act(async () => {
      setNativeValue(stateSelect, 'MH');
    });
    expect(container.textContent).not.toContain('Multiple authorities shown');
    expect(container.textContent).toContain('HST-MH-PUN-01');

    // Search miss shows empty state + reset
    const searchInput = container.querySelector('#ghst-search-input');
    await act(async () => {
      setNativeValue(searchInput, 'nonexistent-query-xyz');
    });
    expect(container.textContent).toContain('No matching safeguarding records');
    clickButtonByText(container, 'Reset All Filters');
    expect(container.textContent).toContain('Showing 1–4 of 8 records');
    expect(container.textContent).toContain('HST-KA-BLR-01');
    clickButtonByText(container, 'Next');
    expect(container.textContent).toContain('Showing 5–8 of 8 records');
    expect(container.textContent).toContain('HST-MH-PUN-01');
  });

  it('renders notice version comparison and explicit withdrawn/superseded states', async () => {
    const container = await renderTracker({ initialTab: 'documents' });
    expect(container.textContent).toContain('Compare Notice Versions Side-by-Side');
    expect(container.textContent).toContain('Superseded by:');
    expect(container.textContent).toContain('Withdrawn Reason:');
    expect(container.textContent).toContain('Changed');
  });

  it('supports offline banner, error state with retry, and corrupt draft recovery', async () => {
    const offlineContainer = await renderTracker({ simulateOffline: true });
    expect(offlineContainer.textContent).toContain('You appear to be offline');
    act(() => root.unmount());
    offlineContainer.remove();

    const errContainer = await renderTracker({ simulateLoadError: true });
    expect(errContainer.textContent).toContain('Could not load tracker records');
    clickButtonByText(errContainer, 'Retry Loading');
    expect(errContainer.textContent).toContain('Urgent Safeguarding & Safety Helplines');
    act(() => root.unmount());
    errContainer.remove();

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recoveryContainer = await renderTracker({ initialTab: 'workflow' });
    expect(recoveryContainer.textContent).toContain('Local draft reset safely');
  });

  it('completes the 5-step workflow with PII redaction, draft recovery, transition, and two-step purge', async () => {
    const container = await renderTracker({ initialTab: 'workflow' });

    await act(async () => {
      setNativeValue(container.querySelector('#ghst-wf-state'), 'MH');
      setNativeValue(container.querySelector('#ghst-wf-district'), 'Pune');
    });
    await act(async () => {
      setNativeValue(container.querySelector('#ghst-wf-authority'), 'auth-mh-sjsa');
      setNativeValue(container.querySelector('#ghst-wf-code'), 'HST-MH-PUN-01');
    });
    clickButtonByText(container, 'Next Step');

    await act(async () => {
      setNativeValue(container.querySelector('#ghst-wf-date'), '2026-12-22');
      setNativeValue(
        container.querySelector('#ghst-wf-summary'),
        'Dim exit light on corridor floor; dummy Aadhaar 1234 5678 9012 should be scrubbed.',
      );
    });
    expect(container.textContent).toContain('Sensitive identifiers were detected');
    clickButtonByText(container, 'Next Step'); // -> Step 3
    clickButtonByText(container, 'Next Step'); // -> Step 4

    expect(container.textContent).not.toContain('1234 5678 9012');
    await act(async () => {
      container.querySelector('#ghst-wf-privacy-confirm').click();
    });
    clickButtonByText(container, 'Next Step'); // -> Step 5
    clickButtonByText(container, 'Save Follow-up Note Locally');

    expect(container.textContent).toContain('LOCAL-HS-001');
    clickButtonByText(container, 'Mark: closed locally');
    expect(container.textContent).toContain('closed_locally');

    // Remount to verify draft recovery banner appears
    act(() => root.unmount());
    container.remove();
    const remounted = await renderTracker({ initialTab: 'workflow' });
    expect(remounted.textContent).toContain('Resume your saved local draft');

    // Two-step purge
    clickButtonByText(remounted, 'Delete Saved Local Data');
    expect(remounted.querySelector('[role="alertdialog"]')).not.toBeNull();
    clickButtonByText(remounted, 'Yes, Delete Everything');
    expect(remounted.textContent).toContain('Saved Local Follow-up Notes (0)');
  });

  it('keeps public info review read-only for citizens and enables decisions for admins', async () => {
    const container = await renderTracker({ initialTab: 'review' });
    expect(container.textContent).toContain('Citizen / Guest (read-only queue)');

    await act(async () => {
      setNativeValue(
        container.querySelector('#ghst-prop-title'),
        'Maharashtra Welfare Hostel Safety, Fire Referral & Corrective Action Circular (v2.0)',
      );
      setNativeValue(container.querySelector('#ghst-prop-version'), '2.0');
      setNativeValue(container.querySelector('#ghst-prop-url'), 'https://sjsa.maharashtra.gov.in/');
      setNativeValue(
        container.querySelector('#ghst-prop-summary'),
        'Checking duplicate detection against existing official circular in catalog.',
      );
    });
    await act(async () => {
      container.querySelector('form button[type="submit"]').click();
    });

    expect(container.textContent).toContain('DUPLICATE WARNING');
    expect(container.textContent).toContain('Read-only:');

    // Switch to admin actor (must include id so accessControl notifies listeners)
    await act(async () => {
      setCurrentActor({ id: 'admin-1', role: 'admin', username: 'verifier-admin' });
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Admin (review actions enabled locally)');
    await act(async () => {
      setNativeValue(
        container.querySelector('#ghst-rat-PROP-HS-001'),
        'Duplicate confirmed; keeping existing verified circular.',
      );
    });
    clickButtonByText(container, 'Reject');
    expect(container.textContent).toContain('Local Admin Review Audit Trail (1)');
  });
});
