// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PublicHousingRepairTracker from './PublicHousingRepairTracker.jsx';
import { clearTrackerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function setNativeValue(element, value) {
  const proto =
    element.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : element.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PublicHousingRepairTracker UI', () => {
  beforeEach(() => {
    clearTrackerState('workspace');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
    }
    if (container) container.remove();
    root = null;
    container = null;
    clearTrackerState('workspace');
  });

  it('renders timeline with scope/privacy callouts, conflicts, stale/unavailable indicators, and layer separation', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PublicHousingRepairTracker />
        </MemoryRouter>
      );
    });

    const text = container.textContent;
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(text).toContain('no official accreditation');
    expect(text).toContain('public facility records');
    expect(text).toContain('Derived Conflict Alert');
    expect(text).toContain('Stale');
    expect(text).toContain('Unavailable');
    expect(text).toContain('Public Submission (Unverified)');
  });

  it('filters records in the accessible table and shows version diffs & traceability', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PublicHousingRepairTracker />
        </MemoryRouter>
      );
    });

    const searchTab = container.querySelector('#phrt-tab-search');
    await act(async () => {
      searchTab.click();
    });
    expect(container.querySelector('table caption').textContent).toContain('matching');

    const input = container.querySelector('#phrt-search-input');
    await act(async () => {
      setNativeValue(input, 'Yamuna');
    });
    expect(container.querySelector('tbody').textContent).toContain('Yamuna Civic Infra');

    const versionsTab = container.querySelector('#phrt-tab-versions');
    await act(async () => {
      versionsTab.click();
    });
    expect(container.textContent).toContain('approvedBudgetInr');
    expect(container.textContent).toContain('Traceable');
  });

  it('enforces role boundaries on ingestion and correction queue, and redacts sensitive submissions', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <PublicHousingRepairTracker />
        </MemoryRouter>
      );
    });

    // Public viewer cannot run ingestion batch
    await act(async () => {
      container.querySelector('#phrt-tab-health').click();
    });
    expect(container.querySelector('.phrt-btn--primary').disabled).toBe(true);

    // Public viewer cannot view internal queue but can submit redacted correction
    await act(async () => {
      container.querySelector('#phrt-tab-corrections').click();
    });
    expect(container.textContent).toContain('Editorial Queue Restricted');

    await act(async () => {
      setNativeValue(
        container.querySelector('#phrt-sub-summary'),
        'Lobby board outdated near Flat 501 reported by Mr. Ravi Nair phone 9876543210 regarding lift schedule.'
      );
    });
    await act(async () => {
      container.querySelector('form button[type="submit"]').click();
    });
    expect(container.textContent).toContain('automatically redacted');

    // Switch role to Senior Editor to inspect queue and redacted summary
    await act(async () => {
      setNativeValue(container.querySelector('#phrt-role-select'), 'editor');
    });
    expect(container.textContent).toContain('[REDACTED_PRIVATE_UNIT]');
    expect(container.textContent).toContain('[REDACTED_NAME]');
    expect(container.textContent).toContain('[REDACTED_PHONE]');
  });
});
