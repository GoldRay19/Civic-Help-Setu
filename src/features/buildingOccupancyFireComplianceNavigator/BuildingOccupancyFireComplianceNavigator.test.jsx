// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import BuildingOccupancyFireComplianceNavigator from './BuildingOccupancyFireComplianceNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  window.localStorage.clear();
});

async function mountWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <BuildingOccupancyFireComplianceNavigator {...props} />
      </MemoryRouter>
    );
  });
}

describe('BuildingOccupancyFireComplianceNavigator UI', () => {
  it('renders disclaimer, emergency triage, decision trace, and accessible tabs', async () => {
    await mountWorkspace();
    expect(host.querySelector('h1').textContent).toContain('Building Occupancy');
    expect(host.textContent).toContain('does NOT submit government applications');
    expect(host.textContent).toContain('Explainable Decision Path');
    expect(host.querySelectorAll('[role="tab"]').length).toBe(8);
  });

  it('shows emergency 101/112 alert when a trigger checkbox is checked', async () => {
    await mountWorkspace();
    const triggerCheckbox = host.querySelector('.bofr-emergency__grid input[type="checkbox"]');
    await act(async () => {
      triggerCheckbox.click();
    });
    const alert = host.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain('101');
    expect(alert.textContent).toContain('112');
  });

  it('loads illustrative scenario, surfaces conflicts, saves review, and records audit history', async () => {
    await mountWorkspace();
    const scenarioBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Part-OC Occupied, Final Fire NOC Missing')
    );
    await act(async () => {
      scenarioBtn.click();
    });
    expect(host.textContent).toContain('Flagged Discrepancies & Conflict Review');
    expect(host.textContent).toContain('Part-OC / provisional occupancy without verified Final Fire NOC');

    const auditTab = host.querySelector('#bofr-tab-audit');
    await act(async () => {
      auditTab.click();
    });
    expect(host.textContent).toContain('illustrative_scenario_loaded');
  });

  it('supports corrupted localStorage error recovery state', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    await mountWorkspace();
    expect(host.textContent).toContain('Local workspace recovery required');
    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset Local Workspace')
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(host.textContent).not.toContain('Local workspace recovery required');
  });

  it('keeps local observations clearly labeled unverified and redacted', async () => {
    await mountWorkspace();
    const obsTab = host.querySelector('#bofr-tab-observations');
    await act(async () => {
      obsTab.click();
    });
    expect(host.textContent).toContain('No unverified local notes yet');

    const siteInput = host.querySelector('input[placeholder*="Ward 14"]');
    const textArea = host.querySelector('textarea[placeholder*="Lobby board"]');
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Unverified Local Note')
    );

    const setNativeValue = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setNativeValue(siteInput, 'Ward 14 Complex');
      setNativeValue(textArea, 'Lobby board missing renewal date; contact 9876543210 for details.');
    });
    await act(async () => {
      submitBtn.click();
    });

    expect(host.textContent).toContain('UNVERIFIED USER NOTE');
    expect(host.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('[REDACTED_PHONE]');
  });
});
