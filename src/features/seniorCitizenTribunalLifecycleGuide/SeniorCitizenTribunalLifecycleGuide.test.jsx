// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SeniorCitizenTribunalLifecycleGuide from './SeniorCitizenTribunalLifecycleGuide.jsx';
import { clearGuideState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function renderGuide(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <SeniorCitizenTribunalLifecycleGuide {...props} />
      </MemoryRouter>
    );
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
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(() => {
  window.localStorage.clear();
  clearGuideState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('SeniorCitizenTribunalLifecycleGuide UI', () => {
  it('renders safeguards, single h1, and switches states dynamically', () => {
    renderGuide();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('Independent Informational Platform');
    expect(host.textContent).toContain('Sub-Divisional Officer (SDO)');

    const stateSelect = host.querySelector('#sct-state');
    setValue(stateSelect, 'delhi');
    expect(host.textContent).toContain('Additional District Magistrate (ADM)');
  });

  it('supports keyboard tab navigation with ArrowRight/End/Home', () => {
    renderGuide();
    const firstTab = host.querySelector('#sct-tab-route');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#sct-lifecycle-heading')).not.toBeNull();

    const lifecycleTab = host.querySelector('#sct-tab-lifecycle');
    act(() => {
      lifecycleTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#sct-admin-heading')).not.toBeNull();

    const adminTab = host.querySelector('#sct-tab-admin');
    act(() => {
      adminTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#sct-route-heading')).not.toBeNull();
  });

  it('shows loading, error, and retry recovery states', () => {
    renderGuide({ initialViewState: 'loading' });
    expect(host.querySelector('[role="status"]').getAttribute('aria-busy')).toBe('true');

    act(() => root.unmount());
    host.remove();

    renderGuide({ initialViewState: 'error' });
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => retryBtn.click());
    expect(host.querySelector('#sct-route-heading')).not.toBeNull();
  });

  it('validates diary entries, redacts PII, and supports empty state removal', () => {
    renderGuide({ initialTab: 'timeline' });
    expect(host.textContent).toContain('No follow-up milestones saved yet');

    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Milestone Locally')
    );
    act(() => saveBtn.click());
    expect(host.textContent).toContain('between 3 and 140 characters');

    setValue(host.querySelector('#sct-note-title'), 'Filed application copy');
    setValue(host.querySelector('#sct-note-body'), 'Contact 9876543210 kept private');
    act(() => saveBtn.click());

    expect(host.textContent).toContain('Filed application copy');
    expect(host.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('redacted');
  });

  it('validates and saves maintainer drafts in the Admin panel', () => {
    renderGuide({ initialTab: 'admin' });
    expect(host.textContent).toContain('Governance Boundary');

    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Validate & Save Draft Locally')
    );
    act(() => submitBtn.click());
    expect(host.textContent).toContain('Please fix the following');

    setValue(host.querySelector('#sct-adm-id'), 'src-test-state');
    setValue(host.querySelector('#sct-adm-title'), 'Test State Social Welfare Portal');
    setValue(host.querySelector('#sct-adm-authority'), 'Government of Test');
    setValue(host.querySelector('#sct-adm-jurisdiction'), 'Test State');
    setValue(host.querySelector('#sct-adm-url'), 'https://example.gov.in/');
    setValue(host.querySelector('#sct-adm-date'), '2026-12-29');
    act(() => submitBtn.click());

    expect(host.querySelector('.sct-code-block').textContent).toContain('src-test-state');
    expect(host.textContent).toContain('Locally Saved Maintainer Drafts (1)');
  });
});
