// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SchoolFeeReceiptDisputeWorkspace from './SchoolFeeReceiptDisputeWorkspace.jsx';
import { clearWorkspaceDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function mountWorkspace(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <SchoolFeeReceiptDisputeWorkspace {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

function setInputValue(element, value) {
  const proto =
    element.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : element.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('SchoolFeeReceiptDisputeWorkspace interactive workflow (#6094)', () => {
  beforeEach(() => {
    clearWorkspaceDraft();
  });

  afterEach(() => {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('supports keyboard tab navigation and Hindi locale switching', () => {
    const el = mountWorkspace();
    const overviewTab = el.querySelector('#sfdr-tab-overview');
    overviewTab.focus();
    act(() => {
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });

    expect(el.querySelector('#sfdr-tab-orders').getAttribute('aria-selected')).toBe('true');

    setInputValue(el.querySelector('#sfdr-locale-select'), 'hi');
    expect(el.querySelector('h1').textContent).toContain('स्कूल शुल्क रसीद');
  });

  it('isolates jurisdiction rules and displays conflict/stale warnings accurately', () => {
    const el = mountWorkspace({ initialTab: 'compare' });
    setInputValue(el.querySelector('#sfdr-jurisdiction-select'), 'IN-MH');
    expect(el.textContent).toContain('Side-by-Side Conflict Notice');

    setInputValue(el.querySelector('#sfdr-jurisdiction-select'), 'IN-TN');
    expect(el.textContent).toContain('Order Source Caution');
  });

  it('validates new order submissions and blocks duplicate records', () => {
    const el = mountWorkspace({ initialTab: 'orders' });
    const submitBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Validate & Submit Order Record'),
    );
    act(() => {
      submitBtn.click();
    });
    expect(el.querySelector('[role="alert"]').textContent).toContain('Order number');

    setInputValue(el.querySelector('#ord-number'), 'UP-DFRC/SAMPLE/2026-27/04');
    setInputValue(el.querySelector('#ord-title'), 'Duplicate Test Circular');
    setInputValue(el.querySelector('#ord-authority'), 'Sample DFRC');
    setInputValue(el.querySelector('#ord-url'), 'https://madhyamikshiksha.upsdc.gov.in/');
    setInputValue(el.querySelector('#ord-amount'), '12000');
    act(() => {
      submitBtn.click();
    });
    expect(el.querySelector('[role="alert"]').textContent).toContain('Possible duplicate record');
  });

  it('blocks unauthorized review actions and logs authorized reviewer updates', () => {
    const el = mountWorkspace({ initialTab: 'review', initialActorRole: 'citizen' });
    setInputValue(el.querySelector('#rev-note'), 'Attempted unauthorized status edit.');
    const applyBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Apply Review Decision'),
    );
    act(() => {
      applyBtn.click();
    });
    expect(el.querySelector('[role="alert"]').textContent).toContain(
      'Only reviewer, moderator, or admin',
    );

    setInputValue(el.querySelector('#rev-role'), 'reviewer');
    setInputValue(el.querySelector('#rev-note'), 'Confirmed circular metadata on portal.');
    act(() => {
      applyBtn.click();
    });
    expect(el.textContent).toContain('Confirmed circular metadata on portal.');
  });

  it('shows offline banner with retry action and detects duplicate receipt snapshots', () => {
    const el = mountWorkspace({ initialTab: 'compare', initialOffline: true });
    expect(el.textContent).toContain('Offline mode');
    expect(el.textContent).toContain('Retry connection check');

    const saveBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Snapshot'),
    );
    act(() => {
      saveBtn.click();
    });
    expect(el.querySelector('[role="status"]').textContent).toContain(
      'Saved receipt comparison snapshot',
    );

    act(() => {
      saveBtn.click();
    });
    expect(el.querySelector('[role="alert"]').textContent).toContain(
      'Possible duplicate receipt',
    );
  });
});
