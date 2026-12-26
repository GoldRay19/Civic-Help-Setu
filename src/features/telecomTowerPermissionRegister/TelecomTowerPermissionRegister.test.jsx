// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import TelecomTowerPermissionRegister from './TelecomTowerPermissionRegister.jsx';
import { clearRegisterDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function mountRegister(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <TelecomTowerPermissionRegister {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearRegisterDraft();
});

describe('TelecomTowerPermissionRegister UI & accessibility', () => {
  it('renders single h1, non-authority disclaimer, authoritative .gov.in links, and separated jurisdictions', () => {
    const el = mountRegister();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('not a government authority');
    expect(el.textContent).toContain('https://dot.gov.in');
    expect(el.textContent).toContain('https://gatishaktisanchar.gov.in');
    expect(el.textContent).toContain('https://tarangsanchar.gov.in');
    expect(el.textContent).toContain('Conflicting Active Records Detected');
  });

  it('supports keyboard navigation across tabs using ArrowRight, ArrowLeft, Home, and End', () => {
    const el = mountRegister();
    const tabs = Array.from(el.querySelectorAll('[role="tab"]'));
    expect(tabs.length).toBe(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('filters notices by jurisdiction layer', () => {
    const el = mountRegister();
    const select = el.querySelector('#ttpr-level-filter');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'agency');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(el.textContent).toContain('Showing 1 of');
    expect(el.textContent).toContain('Heritage / Special Zone NOC Check');
  });

  it('updates checklist progress and labels user-entered notes as NOT official', () => {
    const el = mountRegister();
    const journeyTab = el.querySelector('#ttpr-tab-journey');
    act(() => journeyTab.click());

    const bar = el.querySelector('[role="progressbar"]');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');

    const checkbox = el.querySelector('#ttpr-panel-journey input[type="checkbox"]');
    act(() => checkbox.click());
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    const textarea = el.querySelector('#ttpr-note-text');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(
        textarea,
        'Checked ward notice board; call 9876543210',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const form = textarea.closest('form');
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(el.textContent).toContain('User-entered note (NOT official)');
    expect(el.textContent).toContain('[REDACTED_PHONE]');
    expect(el.textContent).not.toContain('9876543210');
  });

  it('renders loading, empty, and error states with retry callback', () => {
    const onRetry = vi.fn();
    const loadingEl = mountRegister({ initialStatus: 'loading' });
    expect(loadingEl.textContent).toContain('Loading notice register');
    act(() => root.unmount());
    loadingEl.remove();

    const emptyEl = mountRegister({ initialRecords: [], initialStatus: 'ready' });
    expect(emptyEl.textContent).toContain('No telecom tower notices indexed');
    act(() => root.unmount());
    emptyEl.remove();

    const errorEl = mountRegister({ initialStatus: 'error', initialError: 'Simulated failure', onRetryLoad: onRetry });
    expect(errorEl.textContent).toContain('Unable to load notice register');
    const retryBtn = Array.from(errorEl.querySelectorAll('button')).find((b) => b.textContent.includes('Retry'));
    act(() => retryBtn.click());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('disables reviewer status changes when role is resident and keeps printable summary non-empty', () => {
    const el = mountRegister();
    act(() => el.querySelector('#ttpr-tab-manage').click());
    const reviewBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Reviewer Action'),
    );
    expect(reviewBtn.disabled).toBe(true);

    act(() => el.querySelector('#ttpr-tab-summary').click());
    const pre = el.querySelector('.ttpr-summary-pre');
    expect(pre.textContent).toContain('IMPORTANT DISCLAIMER');
    expect(pre.textContent).toContain('EVIDENCE CHECKLIST PROGRESS');
  });
});
