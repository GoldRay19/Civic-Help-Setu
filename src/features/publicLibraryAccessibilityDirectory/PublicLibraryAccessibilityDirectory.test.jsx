// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PublicLibraryAccessibilityDirectory from './PublicLibraryAccessibilityDirectory.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

function mount(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <PublicLibraryAccessibilityDirectory
          customStorage={createMockStorage()}
          {...props}
        />
      </MemoryRouter>
    );
  });
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) host.remove();
  root = null;
  host = null;
});

function setControlValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

describe('PublicLibraryAccessibilityDirectory UI', () => {
  it('renders safeguards, directory records, and loading/error/retry states', () => {
    mount();
    expect(host.textContent).toContain('Public Library Accessibility and Membership Service Directory');
    expect(host.textContent).toContain('independent informational platform');
    expect(host.textContent).toContain('No live seat counts');
    expect(host.textContent).toContain('Delhi Public Library - Central Library');

    act(() => root.unmount());
    host.remove();

    mount({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading Public Library Directory');

    act(() => root.unmount());
    host.remove();

    mount({ initialViewState: 'error', initialError: 'Simulated failure' });
    expect(host.textContent).toContain('Unable to load directory view');
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => retryBtn.click());
    expect(host.textContent).toContain('Delhi Public Library - Central Library');
  });

  it('filters records, shows empty state, and resets cleanly', () => {
    mount();
    const search = host.querySelector('input[type="search"]');
    setControlValue(search, 'nonexistent-library-xyz');
    expect(host.textContent).toContain('No matching public libraries');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset Directory Filters')
    );
    act(() => resetBtn.click());
    expect(host.textContent).toContain('Delhi Public Library - Central Library');
  });

  it('supports keyboard tab navigation across sections', () => {
    mount();
    const firstTab = host.querySelector('#plad-tab-directory');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#plad-tab-workflow').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host.querySelector('#plad-tab-workflow').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#plad-tab-admin').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host.querySelector('#plad-tab-admin').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#plad-tab-directory').getAttribute('aria-selected')).toBe('true');
  });

  it('validates citizen corrections, blocks reading history, and lets admins triage submissions', () => {
    mount({ initialTab: 'correction' });
    const textarea = host.querySelector('textarea');
    const urlInput = host.querySelector('input[type="url"]');
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Submit Correction to Review Queue')
    );

    // Invalid short summary & non-HTTPS link
    setControlValue(textarea, 'short');
    setControlValue(urlInput, 'http://bad.example.com');
    act(() => submitBtn.click());
    expect(host.textContent).toContain('at least 10 characters');
    expect(host.textContent).toContain('must start with https://');

    // Reading history rejected
    setControlValue(textarea, 'My borrowing history is missing books from last week');
    setControlValue(urlInput, 'https://dpl.gov.in/rules');
    act(() => submitBtn.click());
    expect(host.textContent).toContain('Do not include borrowing history');

    // Valid factual correction
    setControlValue(textarea, 'Updated adult membership notice published on official desk circular.');
    act(() => submitBtn.click());
    expect(host.textContent).toContain('Correction queued locally for Administrator Maintenance review');

    // Switch to Admin tab and approve
    act(() => host.querySelector('#plad-tab-admin').click());
    expect(host.textContent).toContain('Citizen Correction Review Queue (1)');
    const approveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.trim() === 'Approve'
    );
    act(() => approveBtn.click());
    expect(host.textContent).toContain('approved');
    expect(host.textContent).toContain('correction_approved');
  });

  it('allows adding a follow-up step and toggling workflow checklist items', () => {
    mount({ initialTab: 'workflow' });
    const firstCheckbox = host.querySelector('.plad-checklist-item input[type="checkbox"]');
    act(() => firstCheckbox.click());
    expect(firstCheckbox.checked).toBe(true);

    const titleInput = host.querySelector('.plad-form input[type="text"]');
    const addBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Follow-Up Step')
    );
    setControlValue(titleInput, 'Verify Braille workstation slot');
    act(() => addBtn.click());
    expect(host.textContent).toContain('Verify Braille workstation slot');
    expect(host.textContent).toContain('Follow-up step saved locally');
  });

  it('saves and reverts an admin metadata override with validation', () => {
    mount({ initialTab: 'admin' });
    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Local Override')
    );
    act(() => saveBtn.click());
    expect(host.textContent).toContain('Saved local metadata override');

    const revertBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Revert to Seed Data')
    );
    act(() => revertBtn.click());
    expect(host.textContent).toContain('Cleared local override');
  });
});
