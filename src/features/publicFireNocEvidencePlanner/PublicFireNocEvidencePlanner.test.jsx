// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PublicFireNocEvidencePlanner from './PublicFireNocEvidencePlanner.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function renderPlanner(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <PublicFireNocEvidencePlanner {...props} />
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
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickButtonByText(text) {
  const btn = Array.from(host.querySelectorAll('button')).find((b) =>
    b.textContent.includes(text)
  );
  if (!btn) throw new Error(`Button not found: ${text}`);
  act(() => {
    btn.click();
  });
  return btn;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('PublicFireNocEvidencePlanner UI flows and accessibility', () => {
  it('renders single h1, disclaimer, labeled inputs, and emergency alert triage', async () => {
    await renderPlanner();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('Guidance Only — Not Technical Certification');

    // Every select and date input on initial panel has an associated label
    for (const control of host.querySelectorAll('select, input[type="date"]')) {
      expect(host.querySelector(`label[for="${control.id}"]`)).not.toBeNull();
    }

    // Trigger active emergency hazard
    const firstHazard = host.querySelector('.pfn-emergency__grid input[type="checkbox"]');
    act(() => {
      firstHazard.click();
    });
    const alert = host.querySelector('.pfn-emergency__alert');
    expect(alert).not.toBeNull();
    expect(alert.getAttribute('role')).toBe('alert');
    expect(alert.querySelector('a[href="tel:101"]')).not.toBeNull();
    expect(alert.querySelector('a[href="tel:112"]')).not.toBeNull();
  });

  it('switches state/workflow and displays unavailable portal fallback honestly', async () => {
    await renderPlanner();
    const stateSelect = host.querySelector('#pfn-state');
    act(() => setValue(stateSelect, 'maharashtra'));
    expect(host.textContent).toContain('Form B');
    expect(host.textContent).toContain('https://mahafireservice.gov.in/');

    // Unlisted state shows honest unavailable badge without fake URL
    act(() => setValue(stateSelect, 'other_unlisted'));
    expect(host.textContent).toContain('[UNAVAILABLE]');
    expect(host.textContent).toContain('No verified HTTPS');
  });

  it('supports keyboard tab navigation, rectification validation, and privacy redaction', async () => {
    await renderPlanner();
    const firstTab = host.querySelector('#pfn-tab-plan');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    // ArrowRight moves focus and selects Evidence Checklist tab
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#pfn-tab-checklist').getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe(
      'pfn-tab-checklist'
    );

    // Move to Rectification Planner and test validation error then valid redacted submission
    clickButtonByText('Rectification Planner');
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Add Rectification Item')
    );
    act(() => {
      submitBtn.click();
    });
    expect(host.querySelector('.pfn-callout--error')).not.toBeNull();

    act(() => {
      setValue(host.querySelector('#pfn-rect-memo'), 'Memo 2');
      setValue(host.querySelector('#pfn-rect-title'), 'Pump pressure drop contact 9876543210');
      setValue(
        host.querySelector('#pfn-rect-action'),
        'Hire licensed agency to test and sign hydraulic pressure sheet.'
      );
    });
    act(() => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('LOCAL DRAFT · UNVERIFIED');
    expect(host.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('[REDACTED_PHONE]');

    // Move to Guidance Boundary & Notes tab and test masked tracking ref + redaction
    clickButtonByText('Guidance Boundary & Notes');
    act(() => {
      setValue(host.querySelector('#pfn-note-label'), 'West Wing Block');
      setValue(host.querySelector('#pfn-note-ref'), 'DFS/FSC/2026/4321');
      setValue(host.querySelector('#pfn-note-text'), 'Remind officer at demo@example.com about audit.');
    });
    expect(host.textContent).toContain('••••-4321');
    clickButtonByText('Save Redacted Local Note');
    expect(host.textContent).toContain('USER NOTE · UNVERIFIED');
    expect(host.textContent).not.toContain('demo@example.com');
    expect(host.textContent).toContain('[REDACTED_EMAIL]');

    // Toggle session-only privacy mode and confirm localStorage key is cleared
    const privacyCheckbox = host.querySelector('.pfn-privacy-toggle input[type="checkbox"]');
    act(() => {
      privacyCheckbox.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('filters Official Sources including EmptyState reset, and recovers corrupted localStorage', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    await renderPlanner();
    expect(host.textContent).toContain('Local workspace recovery required');
    clickButtonByText('Reset Local Workspace');
    expect(host.textContent).not.toContain('Local workspace recovery required');

    clickButtonByText('Official Sources & Glossary');
    act(() => {
      setValue(host.querySelector('#pfn-src-filter'), 'outdated');
    });
    expect(host.textContent).toContain('[OUTDATED]');

    act(() => {
      setValue(host.querySelector('#pfn-src-search'), 'nonexistent-query-xyz');
    });
    expect(host.textContent).toContain('No official sources matched');
    clickButtonByText('Reset filters');
    expect(host.textContent).toContain('India Code');
  });
});
