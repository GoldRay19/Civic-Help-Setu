// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import CremationBurialTransparencyDirectory from './CremationBurialTransparencyDirectory.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function mount() {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <CremationBurialTransparencyDirectory />
      </MemoryRouter>,
    );
  });
}

function setValue(el, value) {
  const proto = Object.getPrototypeOf(el);
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  act(() => {
    descriptor.set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  window.localStorage.clear();
  root = null;
  container = null;
});

describe('CremationBurialTransparencyDirectory UI workflow', () => {
  it('renders safeguards, no-live-status banner, language toggle, and directory cards', () => {
    mount();
    expect(container.querySelector('h1').textContent).toContain(
      'Cremation and Burial Ground Service Transparency Directory',
    );
    expect(container.textContent).toContain('No Live Status');
    expect(container.textContent).toContain('not affiliated');
    expect(container.querySelectorAll('article.cbtd-card').length).toBeGreaterThanOrEqual(5);

    const langBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Switch to Hindi'),
    );
    act(() => langBtn.click());
    expect(container.querySelector('h1').textContent).toContain('श्मशान एवं कब्रिस्तान');
  });

  it('supports filtering, natural empty state, and preview loading/error/retry states', () => {
    mount();
    const search = container.querySelector('#flt-search');
    setValue(search, 'no-such-ground-xyz');
    expect(container.textContent).toContain('No directory entries match these filters');

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset filters'),
    );
    act(() => resetBtn.click());
    expect(container.querySelectorAll('article.cbtd-card').length).toBeGreaterThanOrEqual(5);

    const viewSelect = container.querySelector('#flt-view-state');
    setValue(viewSelect, 'loading');
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();

    setValue(viewSelect, 'error');
    expect(container.querySelector('[role="alert"]')).not.toBeNull();

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry directory'),
    );
    act(() => retryBtn.click());
    expect(container.querySelectorAll('article.cbtd-card').length).toBeGreaterThanOrEqual(5);
  });

  it('supports keyboard tab navigation across workflow sections', () => {
    mount();
    const firstTab = container.querySelector('#cbtd-tab-directory');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#cbtd-tab-routing').getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('#cbtd-routing-heading')).not.toBeNull();
  });

  it('validates correction form and produces redacted unsent draft on valid submit', () => {
    mount();
    act(() => container.querySelector('#cbtd-tab-correction').click());
    const form = container.querySelector('form');
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(container.querySelector('[role="alert"]')).not.toBeNull();

    setValue(container.querySelector('#corr-facility'), 'Example Ghat');
    setValue(container.querySelector('#corr-url'), 'https://mcdonline.nic.in/portal');
    setValue(
      container.querySelector('#corr-details'),
      'Notice board fee differs from portal. Phone 9876543210 should be redacted.',
    );
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(container.textContent).toContain('Redacted correction draft ready');
    const preText = container.querySelector('pre').textContent;
    expect(preText).toContain('NOT SUBMITTED');
    expect(preText).toContain('[REDACTED_PHONE]');
    expect(preText).not.toContain('9876543210');
  });

  it('enforces consent-gated local follow-up save and withdrawal purge', () => {
    mount();
    act(() => container.querySelector('#cbtd-tab-followup').click());
    const form = container.querySelector('form');
    setValue(container.querySelector('#fu-facility'), 'North Zone Ghat');
    setValue(container.querySelector('#fu-note'), 'Fee display board missing near entry gate.');
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.textContent).toContain('Enable local browser consent');

    const consentCheckbox = container.querySelector('input[type="checkbox"]');
    act(() => consentCheckbox.click());
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    expect(container.textContent).toContain('North Zone Ghat');

    act(() => consentCheckbox.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
