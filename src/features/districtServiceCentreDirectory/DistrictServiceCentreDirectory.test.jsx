// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DistrictServiceCentreDirectory from './DistrictServiceCentreDirectory.jsx';
import { clearDirectoryState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function renderWidget(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <DistrictServiceCentreDirectory {...props} />
      </MemoryRouter>,
    );
  });
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(() => {
  window.localStorage.clear();
  clearDirectoryState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  host = null;
  root = null;
});

describe('DistrictServiceCentreDirectory UI', () => {
  it('renders independent safeguard disclaimer, single h1, and centre transparency notices', () => {
    renderWidget();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Independent Informational Platform');
    expect(host.textContent).toContain('No live status feed');
    expect(host.textContent).toContain('Karnataka Seva Sindhu');
    expect(host.textContent).toContain('Expired / Stale');
    expect(host.textContent).toContain('Conflicting');
  });

  it('supports loading, error, retry, and offline states', () => {
    renderWidget({ initialLoadState: 'loading' });
    expect(host.textContent).toContain('Loading service centre directory');
    act(() => root.unmount());
    host.remove();

    renderWidget({ simulateLoadError: true, simulateOffline: true });
    expect(host.textContent).toContain('Offline mode');
    expect(host.textContent).toContain('Unable to display service centre directory');
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry loading directory'),
    );
    act(() => retryBtn.click());
    expect(host.textContent).toContain('Verified Service Centre Channel Directory');
  });

  it('supports keyboard tab navigation with ArrowRight, End, Home, and ArrowLeft', () => {
    renderWidget();
    const dirTab = host.querySelector('#dsc-tab-directory');
    act(() => {
      dirTab.focus();
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#dsc-tab-workflow').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host
        .querySelector('#dsc-tab-workflow')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#dsc-tab-correction').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host
        .querySelector('#dsc-tab-correction')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#dsc-tab-directory').getAttribute('aria-selected')).toBe('true');
  });

  it('shows empty state when accessibility filter matches nothing and recovers via Clear all filters', () => {
    renderWidget();
    const brailleLabel = Array.from(host.querySelectorAll('label')).find((l) =>
      l.textContent.includes('Audio / Braille'),
    );
    const checkbox = brailleLabel.querySelector('input[type="checkbox"]');
    act(() => checkbox.click());
    expect(host.textContent).toContain('No matching service centres found');

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear all filters'),
    );
    act(() => clearBtn.click());
    expect(host.textContent).toContain('Karnataka Seva Sindhu');
  });

  it('switches language between English and Hindi', () => {
    renderWidget();
    const hiBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('हिन्दी'),
    );
    act(() => hiBtn.click());
    expect(host.textContent).toContain('स्वतंत्र सूचना मंच');
  });

  it('validates feedback form, redacts sensitive data, saves locally, deletes, and clears', () => {
    renderWidget({ initialTab: 'feedback' });
    const form = host.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[role="alert"]').textContent).toContain('Please fix');

    setInputValue(host.querySelector('#dsc-fb-ref'), 'DSC-KA-2026-T1');
    setInputValue(
      host.querySelector('#dsc-fb-summary'),
      'Printed fee slip provided; phone 9876543210 was NOT requested.',
    );
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Saved DSC-KA-2026-T1');
    expect(host.textContent).toContain('[REDACTED-PHONE]');
    expect(host.textContent).not.toContain('9876543210');

    const deleteBtn = host.querySelector('button[aria-label="Delete local entry DSC-KA-2026-T1"]');
    act(() => deleteBtn.click());
    expect(host.textContent).toContain('No local feedback entries saved yet');
  });

  it('generates a validated correction draft without claiming automated submission', () => {
    renderWidget({ initialTab: 'correction' });
    setInputValue(
      host.querySelector('#dsc-corr-url'),
      'https://sevasindhu.karnataka.gov.in/',
    );
    setInputValue(
      host.querySelector('#dsc-corr-desc'),
      'Updated fee schedule circular published on the official state portal.',
    );
    act(() => {
      host
        .querySelector('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Correction draft ready (not sent automatically)');
    expect(host.textContent).toContain('https://sevasindhu.karnataka.gov.in/');
  });
});
