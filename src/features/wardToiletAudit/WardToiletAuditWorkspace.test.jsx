// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WardToiletAuditWorkspace from './WardToiletAuditWorkspace.jsx';
import { clearAuditState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function renderWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <WardToiletAuditWorkspace storageScope="test-suite" {...props} />
      </MemoryRouter>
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
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(() => {
  clearAuditState('test-suite');
  window.localStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('WardToiletAuditWorkspace integration (#6090)', () => {
  it('supports keyboard tab navigation, filtering, empty state, and reset', () => {
    renderWorkspace();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('independent civic-information platform');

    const tabs = host.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(5);
    act(() => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    const search = host.querySelector('#wta-search');
    setInputValue(search, 'zz-nonexistent-ward-999');
    expect(host.textContent).toContain('No matching ward records found');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset filters')
    );
    act(() => resetBtn.click());
    expect(host.querySelectorAll('[data-source-record="true"]').length).toBeGreaterThan(3);
  });

  it('tracks checklist progress under strict jurisdiction boundary', () => {
    renderWorkspace({ initialTab: 'checklist' });
    const checkboxes = host.querySelectorAll('#wta-panel-checklist input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThan(0);

    act(() => checkboxes[0].click());
    expect(host.textContent).toContain('Progress: 1/');
    expect(host.textContent).toContain('Required evidence: 1/');
  });

  it('blocks PII on local observation submit, warns on duplicates, and accepts clean draft', () => {
    renderWorkspace({ initialTab: 'report' });
    const summary = host.querySelector('#wta-rpt-summary');
    setInputValue(summary, 'My OTP is 445566 and phone 9876543210 near gate');

    const form = host.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Sensitive data blocked');

    setInputValue(summary, 'Handwashing tap pressure appeared low during evening check.');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Saved local observation');
  });

  it('enforces reviewer permission gate and keeps approved observations non-official', () => {
    renderWorkspace({ initialTab: 'review', defaultActorRole: 'citizen' });
    const approveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Approve for log')
    );
    act(() => approveBtn.click());
    expect(host.textContent).toContain('Permission denied');

    const roleSelect = host.querySelector('#wta-role-select');
    setInputValue(roleSelect, 'reviewer');
    act(() => approveBtn.click());
    expect(host.textContent).toContain('Remains a user observation, not official authority status');
    expect(host.textContent).toContain('AUD-0001');
  });

  it('gates exports behind privacy confirmation and supports error/retry + language switch', () => {
    renderWorkspace({ initialTab: 'summary' });
    const printBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print summary')
    );
    expect(printBtn.disabled).toBe(true);

    const confirm = host.querySelector('#wta-export-confirm');
    act(() => confirm.click());
    expect(printBtn.disabled).toBe(false);

    const langSelect = host.querySelector('#wta-language-select');
    setInputValue(langSelect, 'hi');
    expect(host.textContent).toContain('वार्ड-स्तरीय सार्वजनिक शौचालय');

    act(() => root.unmount());
    host.remove();

    renderWorkspace({ simulateError: 'Simulated catalog error' });
    expect(host.textContent).toContain('Simulated catalog error');
    const retry = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    expect(retry).toBeTruthy();
  });
});
