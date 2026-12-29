// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CoastalFisherRegistrationNavigator from './CoastalFisherRegistrationNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function renderComponent(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <CoastalFisherRegistrationNavigator {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe('CoastalFisherRegistrationNavigator component', () => {
  it('renders loading, error + retry, and offline states cleanly', () => {
    renderComponent({ initialLoading: true });
    expect(host.textContent).toContain('Loading Coastal Fisher Navigator');
    act(() => root.unmount());
    host.remove();

    renderComponent({ initialError: 'Simulated failure', initialOffline: true });
    expect(host.textContent).toContain('Offline / Cached Guide Mode');
    expect(host.textContent).toContain('Unable to load navigator data');
    const retryBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => retryBtn.click());
    expect(host.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('supports keyboard tab navigation and switches jurisdictions & languages', () => {
    renderComponent();
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs.length).toBe(6);

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[5].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    const stateSelect = host.querySelector('#cfn-state-select');
    act(() => setValue(stateSelect, 'puducherry'));
    expect(host.textContent).toContain('Mahe');

    const hindiBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('हिन्दी')
    );
    act(() => hindiBtn.click());
    expect(host.textContent).toContain('तटीय मछुआरा पंजीकरण');
  });

  it('handles checklist toggling, CSV export, and source empty-state reset', () => {
    renderComponent({ initialTab: 'documents' });
    const firstCheckbox = host.querySelector('input[type="checkbox"]');
    act(() => firstCheckbox.click());
    expect(firstCheckbox.checked).toBe(true);

    const exportBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Export Checklist')
    );
    act(() => exportBtn.click());
    expect(host.textContent).toContain('"Jurisdiction"');

    const sourcesTab = host.querySelector('#cfn-tab-sources');
    act(() => sourcesTab.click());
    const search = host.querySelector('#cfn-src-search');
    act(() => setValue(search, 'nonexistent-query-xyz'));
    expect(host.textContent).toContain('No matching official sources');

    const resetBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Reset Filters')
    );
    act(() => resetBtn.click());
    expect(host.textContent).toContain('Department of Fisheries, Government of India');
  });

  it('validates and redacts private notes, masks refs, and recovers from corrupt storage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    renderComponent({ initialTab: 'tracker' });

    const saveBtn = host.querySelector('button[type="submit"]');
    act(() => saveBtn.click());
    expect(host.textContent).toContain('Add a short non-personal note');

    act(() => {
      setValue(host.querySelector('#cfn-note-ref'), 'ACK-2026-4321');
      setValue(
        host.querySelector('#cfn-note-text'),
        'Vessel IND-TN-01-MM-9999 phone 9876543210 checked status'
      );
    });
    act(() => saveBtn.click());

    expect(host.textContent).toContain('Automatic Redaction');
    expect(host.textContent).toContain('*********4321');
    expect(host.textContent).not.toContain('IND-TN-01-MM-9999');
    expect(host.textContent).not.toContain('9876543210');

    const stored = window.localStorage.getItem(STORAGE_KEY);
    expect(stored).not.toContain('IND-TN-01-MM-9999');
    expect(stored).not.toContain('9876543210');

    const clearBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Clear All Local Data')
    );
    act(() => clearBtn.click());
    expect(host.textContent).toContain('No saved notes yet');
  });

  it('validates and saves local correction drafts', () => {
    renderComponent({ initialTab: 'correction' });
    const submitBtn = host.querySelector('button[type="submit"]');
    act(() => submitBtn.click());
    expect(host.textContent).toContain('at least 12 characters');

    act(() => {
      setValue(host.querySelector('#cfn-corr-url'), 'https://dof.gov.in/');
      setValue(
        host.querySelector('#cfn-corr-desc'),
        'Ban circular revised with updated territorial water dates.'
      );
    });
    act(() => submitBtn.click());
    expect(host.textContent).toContain('Correction Draft Saved Locally');
  });
});
