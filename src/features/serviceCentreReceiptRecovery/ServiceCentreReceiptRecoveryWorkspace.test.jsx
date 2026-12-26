// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ServiceCentreReceiptRecoveryWorkspace from './ServiceCentreReceiptRecoveryWorkspace.jsx';
import { clearStorageForTesting } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function renderWorkspace(props = {}) {
  if (!root) {
    root = createRoot(container);
  }
  act(() => {
    root.render(<ServiceCentreReceiptRecoveryWorkspace {...props} />);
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
    el.dispatchEvent(
      new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
}

function clickEl(el) {
  act(() => {
    el.click();
  });
}

function submitForm(form) {
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

beforeEach(() => {
  clearStorageForTesting();
  if (typeof localStorage !== 'undefined') localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = null;
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('ServiceCentreReceiptRecoveryWorkspace interactive flows', () => {
  it('supports keyboard navigation across tabs and updates triage and checklist progress', () => {
    renderWorkspace({ now: '2026-12-01' });

    const journeyTab = find('#scrr-tab-journey');
    journeyTab.focus();
    act(() => {
      journeyTab.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      );
    });

    const receiptsTab = find('#scrr-tab-receipts');
    expect(receiptsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(receiptsTab);

    act(() => {
      receiptsTab.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
      );
    });
    expect(journeyTab.getAttribute('aria-selected')).toBe('true');

    const checkboxes = all('input[type="checkbox"]');
    clickEl(checkboxes[1]); // Money was paid or debited
    expect(container.textContent).toContain('Payment reported without receipt');

    clickEl(checkboxes[4]); // First required evidence checklist item
    expect(container.textContent).toContain('1 of 4 required items ready');
  });

  it('blocks PII, saves masked drafts, flags duplicates, and labels entries unofficial', () => {
    renderWorkspace({ initialTab: 'receipts', now: '2026-12-01' });

    const form = find('form[aria-label="Save redacted receipt draft"]');
    setValue(find('#scrr-service-name'), 'Caste Certificate');
    setValue(find('#scrr-attempt-date'), '2026-12-12');
    setValue(find('#scrr-ref'), 'ACK-2026-9981');
    setValue(find('#scrr-note'), 'password=secret123');
    submitForm(form);

    const alerts = all('[role="alert"]');
    expect(alerts.some((el) => /Sensitive data|prohibited data/i.test(el.textContent))).toBe(true);

    setValue(find('#scrr-note'), 'Operator said receipt will sync tomorrow');
    submitForm(form);

    expect(container.textContent).toContain('ACK***9981');
    expect(container.textContent).toContain('User-entered (unofficial)');

    // Save same reference again -> duplicate warning
    setValue(find('#scrr-service-name'), 'Caste Certificate');
    setValue(find('#scrr-attempt-date'), '2026-12-12');
    setValue(find('#scrr-ref'), 'ACK-2026-9981');
    submitForm(form);

    expect(container.textContent).toContain('Possible duplicate detected');

    // Delete first draft
    const deleteButtons = all('button').filter((btn) => /Delete Draft/i.test(btn.textContent));
    expect(deleteButtons.length).toBe(2);
    clickEl(deleteButtons[0]);
    expect(container.textContent).toContain('Saved Local Drafts (1)');
  });

  it('shows offline, loading, error, and retry states accurately', () => {
    renderWorkspace({ initialState: 'loading', initialOffline: true });
    expect(container.textContent).toContain('Loading recovery records');
    expect(container.textContent).toContain('Offline mode active');

    renderWorkspace({ initialState: 'error' });
    expect(container.textContent).toContain('Unable to load recovery records');

    const retryBtn = all('button').find((btn) => /Retry loading/i.test(btn.textContent));
    clickEl(retryBtn);
    expect(find('[role="tablist"]')).not.toBeNull();
  });

  it('denies citizen mutations and logs authorized reviewer flags in audit history', () => {
    renderWorkspace({ initialTab: 'review', now: '2026-12-01' });

    const reasonInput = find('#scrr-flag-reason');
    const flagForm = reasonInput.closest('form');
    setValue(reasonInput, 'Notice changed on official portal');
    submitForm(flagForm);
    expect(find('[role="alert"]').textContent).toMatch(/cannot modify public rules/i);

    setValue(find('#scrr-actor-role'), 'maintainer');
    submitForm(flagForm);
    expect(container.textContent).toContain('STATUS_FLAGGED');
  });

  it('renders plain-language glossary distinguishing general guidance from verified sources', () => {
    renderWorkspace({ initialTab: 'glossary', now: '2026-12-01' });
    expect(container.textContent).toContain('Plain-Language Official Terminology Glossary');
    expect(container.textContent).toContain('Verified source context');
    expect(container.textContent).toContain('General guidance');
    expect(container.textContent).toContain('DeGS (District e-Governance Society)');
  });
});
