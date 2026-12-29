// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import TelecomComplaintOutageWorkbench from './TelecomComplaintOutageWorkbench.jsx';
import { clearWorkbenchDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <TelecomComplaintOutageWorkbench {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

function setInputValue(el, value) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearWorkbenchDraft();
});

describe('TelecomComplaintOutageWorkbench UI & accessibility', () => {
  it('renders single h1, non-authority disclaimer, conflict alert, vetted .gov.in links, and related tools', () => {
    const el = mount();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('not a government authority');
    expect(el.textContent).toContain('Active Source Conflict: TRAI Appeal Window');
    expect(el.textContent).toContain('https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf');
    expect(el.textContent).toContain('https://pgportal.gov.in/');
    expect(el.textContent).toContain('https://consumerhelpline.gov.in');
    expect(el.textContent).toContain('https://e-jagriti.gov.in');
    expect(el.textContent).toContain('Telecom Outage Evidence Planner');
    expect(el.querySelector('a[href="/learn/telecom-outage-planner"]')).not.toBeNull();
  });

  it('supports keyboard tab navigation and explicit labels on controls', () => {
    const el = mount();
    const tabs = Array.from(el.querySelectorAll('[role="tab"]'));
    expect(tabs.length).toBe(6);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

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

    for (const control of el.querySelectorAll('input, select, textarea')) {
      expect(control.labels.length).toBeGreaterThan(0);
    }
  });

  it('filters sources by jurisdiction and records billing disputes and personal notes safely', () => {
    const el = mount();
    const filter = el.querySelector('#tcow-level-filter');
    act(() => setInputValue(filter, 'municipal'));
    expect(el.textContent).toContain('Showing 1 of');

    act(() => el.querySelector('#tcow-tab-billing').click());
    act(() => {
      setInputValue(el.querySelector('#tcow-bill-cycle'), 'Nov 2026');
      setInputValue(el.querySelector('#tcow-bill-disputed'), '299');
      setInputValue(el.querySelector('#tcow-bill-note'), 'Charged via demo@okaxis');
    });
    act(() => {
      el.querySelector('#tcow-bill-cycle')
        .closest('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(el.textContent).toContain('INR 299.00');
    expect(el.textContent).toContain('[REDACTED_UPI]');
    expect(el.textContent).not.toContain('demo@okaxis');

    act(() => el.querySelector('#tcow-tab-journey').click());
    const progress = el.querySelector('[role="progressbar"]');
    expect(progress.getAttribute('aria-valuenow')).toBe('0');
    act(() => el.querySelector('#tcow-panel-journey input[type="checkbox"]').click());
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    act(() => setInputValue(el.querySelector('#tcow-note-text'), 'Desk callback 9876543210'));
    act(() => {
      el.querySelector('#tcow-note-text')
        .closest('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(el.textContent).toContain('User-entered note — NOT official status');
    expect(el.textContent).toContain('[REDACTED_PHONE]');
    expect(el.textContent).not.toContain('9876543210');
  });

  it('guards reviewer actions, toggles Hindi language, and gates print/export behind privacy review', () => {
    const el = mount();
    act(() => setInputValue(el.querySelector('#tcow-lang-select'), 'hi'));
    expect(el.textContent).toContain('दूरसंचार शिकायत वृद्धि एवं नेटवर्क आउटेज साक्ष्य कार्यस्थल');

    act(() => el.querySelector('#tcow-tab-review').click());
    const saveReviewBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save reviewer action'),
    );
    expect(saveReviewBtn.disabled).toBe(true);

    act(() => setInputValue(el.querySelector('#tcow-role-select'), 'reviewer'));
    expect(saveReviewBtn.disabled).toBe(false);

    act(() => el.querySelector('#tcow-tab-summary').click());
    const printBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print summary'),
    );
    expect(printBtn.disabled).toBe(true);
    act(() => el.querySelector('#tcow-privacy-confirm').click());
    expect(printBtn.disabled).toBe(false);
    expect(el.querySelector('.tcow-summary-pre').textContent).toContain('IMPORTANT DISCLAIMER');
  });

  it('renders loading, empty, and error states with retry callback', () => {
    const onRetry = vi.fn();
    const loadingEl = mount({ initialStatus: 'loading' });
    expect(loadingEl.textContent).toContain('Loading telecom workbench');
    act(() => root.unmount());
    loadingEl.remove();

    const emptyEl = mount({ initialRecords: [], initialStatus: 'ready' });
    expect(emptyEl.textContent).toContain('No source records indexed');
    act(() => root.unmount());
    emptyEl.remove();

    const errorEl = mount({
      initialStatus: 'error',
      initialError: 'Simulated failure',
      onRetryLoad: onRetry,
    });
    expect(errorEl.textContent).toContain('Unable to load telecom workbench');
    const retryBtn = Array.from(errorEl.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry'),
    );
    act(() => retryBtn.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('supports offline notice and consent-gated draft save and clear', () => {
    const el = mount();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(el.textContent).toContain('Offline mode:');

    const consent = el.querySelector('#tcow-consent-toggle');
    act(() => consent.click());
    expect(el.textContent).toContain('Draft saving enabled in this browser.');

    const clearBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear saved draft'),
    );
    act(() => clearBtn.click());
    expect(el.textContent).toContain('Local draft cleared');
  });
});
