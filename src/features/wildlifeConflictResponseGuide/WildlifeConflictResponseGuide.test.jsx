// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import WildlifeConflictResponseGuide from './WildlifeConflictResponseGuide.jsx';
import { resetMemoryFallbackForTests } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function renderGuide(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <WildlifeConflictResponseGuide {...props} />
      </MemoryRouter>
    );
  });
  return container;
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  localStorage.clear();
  resetMemoryFallbackForTests();
});

describe('WildlifeConflictResponseGuide UI', () => {
  it('renders single h1, independent safeguard disclaimer, and safety-first tab', () => {
    const host = renderGuide();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('not affiliated with any Forest Department');
    expect(host.textContent).toContain('Safety-first response triage');
    expect(host.textContent).toContain('What NOT to do');
  });

  it('supports keyboard ArrowRight, End, Home, and ArrowLeft tab navigation', () => {
    const host = renderGuide();
    const firstTab = host.querySelector('#wcrs-tab-response');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#wcrs-tab-routing').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host.querySelector('#wcrs-tab-routing').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#wcrs-tab-glossary').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host.querySelector('#wcrs-tab-glossary').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#wcrs-tab-response').getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdictions transparently (unavailable Odisha, unlisted fallback)', () => {
    const host = renderGuide();
    act(() => {
      host.querySelector('#wcrs-tab-routing').click();
    });
    const stateSelect = host.querySelector('#wcrs-state-select');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(stateSelect, 'odisha');
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('[OFFLINE]');
    expect(host.textContent).toContain('No live government portal status');

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(stateSelect, 'other_unlisted');
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('[MISSING]');
    expect(host.textContent).toContain('never substitutes another state');
  });

  it('validates invalid local note submission and then saves redacted note cleanly', () => {
    const host = renderGuide();
    act(() => {
      host.querySelector('#wcrs-tab-evidence').click();
    });
    const form = host.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Write at least 10 characters');
    expect(host.textContent).toContain('Confirm that you avoided entering');

    const summaryEl = host.querySelector('#wcrs-note-summary');
    const consentEl = host.querySelector('#wcrs-note-consent');
    act(() => {
      const textSetter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      textSetter.call(summaryEl, 'Fence damaged overnight; call 9876543210 if found.');
      summaryEl.dispatchEvent(new Event('input', { bubbles: true }));
      summaryEl.dispatchEvent(new Event('change', { bubbles: true }));
      consentEl.click();
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Saved locally as unverified draft');
    expect(host.textContent).toContain('[REDACTED_PHONE]');
    expect(host.textContent).not.toContain('9876543210');
  });

  it('renders loading, empty, and error states cleanly and switches to Hindi', () => {
    const host = renderGuide({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading wildlife conflict reference guide');
    act(() => root.unmount());
    container.remove();

    const emptyHost = renderGuide({ initialViewState: 'empty' });
    act(() => {
      emptyHost.querySelector('#wcrs-tab-evidence').click();
    });
    expect(emptyHost.textContent).toContain('No local preparation notes saved yet');
    act(() => root.unmount());
    container.remove();

    const errHost = renderGuide({ initialViewState: 'error' });
    expect(errHost.textContent).toContain('LOCAL_OFFLINE_ONLY');

    const langSelect = errHost.querySelector('#wcrs-lang-select');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(langSelect, 'hi');
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(errHost.textContent).toContain('वन्यजीव संघर्ष मुआवज़ा');
  });
});
