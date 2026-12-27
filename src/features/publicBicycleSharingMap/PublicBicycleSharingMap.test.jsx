// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PublicBicycleSharingMap from './PublicBicycleSharingMap.jsx';
import { clearWorkspaceDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function getByRoleAndName(role, nameRe) {
  const candidates = [...container.querySelectorAll(`[role="${role}"], ${role === 'button' ? 'button' : role === 'heading' ? 'h1,h2,h3,h4' : role === 'tab' ? '[role="tab"]' : ''}`)];
  return candidates.find((el) => nameRe.test((el.textContent || el.getAttribute('aria-label') || '').trim()));
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<PublicBicycleSharingMap {...props} />);
  });
}

beforeEach(() => {
  clearWorkspaceDraft('default');
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearWorkspaceDraft('default');
  vi.restoreAllMocks();
});

describe('PublicBicycleSharingMap workspace', () => {
  it('renders a single h1, independent disclaimer, and no live feed claim', async () => {
    await mount();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toMatch(/independent civic-information platform/i);
    expect(container.textContent).toMatch(/not connected/i);
  });

  it('supports loading, error, and retry recovery states', async () => {
    await mount({ initialLoadState: 'loading' });
    expect(container.querySelector('[role="status"]').getAttribute('aria-busy')).toBe('true');

    await act(async () => {
      root.render(<PublicBicycleSharingMap initialLoadState="ready" />);
    });
    const errorBtn = getByRoleAndName('button', /preview error state/i);
    await act(async () => {
      errorBtn.click();
    });
    expect(container.querySelector('[role="alert"]')).toBeTruthy();

    const retryBtn = getByRoleAndName('button', /retry loading directory/i);
    await act(async () => {
      retryBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 90));
    });
    expect(container.querySelector('[role="tablist"]')).toBeTruthy();
  });

  it('shows offline mode notice when toggled', async () => {
    await mount();
    const offlineBtn = getByRoleAndName('button', /preview offline mode/i);
    await act(async () => {
      offlineBtn.click();
    });
    expect(container.textContent).toMatch(/offline mode active/i);
  });

  it('filters dock directory and resets from empty state', async () => {
    await mount();
    const search = container.querySelector('#pbs-search');
    await act(async () => {
      setInputValue(search, 'zz-no-match-999');
    });
    expect(container.textContent).toMatch(/no matching dock or rule records/i);

    const resetBtn = getByRoleAndName('button', /reset filters/i);
    await act(async () => {
      resetBtn.click();
    });
    expect(container.textContent).toMatch(/dock directory list \(6\)/i);
  });

  it('supports keyboard navigation on schematic map pins and tabs', async () => {
    await mount();
    const firstPin = container.querySelector('#pbs-pin-dock-d01');
    expect(firstPin).toBeTruthy();
    await act(async () => {
      firstPin.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.textContent).toMatch(/east metro gate 2 feeder dock/i);

    const mapTab = container.querySelector('#pbs-tab-map');
    await act(async () => {
      mapTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#pbs-tab-rules').getAttribute('aria-selected')).toBe('true');
  });

  it('separates all five jurisdiction tiers and surfaces review flags', async () => {
    await mount();
    await act(async () => {
      container.querySelector('#pbs-tab-rules').click();
    });
    expect(container.querySelector('#pbs-tier-national')).toBeTruthy();
    expect(container.querySelector('#pbs-tier-state')).toBeTruthy();
    expect(container.querySelector('#pbs-tier-district')).toBeTruthy();
    expect(container.querySelector('#pbs-tier-municipal')).toBeTruthy();
    expect(container.querySelector('#pbs-tier-agency')).toBeTruthy();
    expect(container.textContent).toMatch(/superseded/i);
    expect(container.textContent).toMatch(/conflicting/i);
    expect(container.textContent).toMatch(/stale/i);
    expect(container.textContent).toMatch(/unavailable/i);
  });

  it('completes guided defect journey with redaction, duplicate warning, save, and print', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    await mount();
    await act(async () => {
      container.querySelector('#pbs-tab-journey').click();
    });

    const firstStepCheckbox = container.querySelector('#pbs-main-panel input[type="checkbox"]');
    await act(async () => {
      firstStepCheckbox.click();
    });
    expect(container.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('20');

    const summaryBox = container.querySelector('#pbs-draft-summary');
    await act(async () => {
      setInputValue(summaryBox, 'Dock bay 4 latch stuck again; phone 9876543210 OTP 123456');
    });

    expect(container.textContent).toMatch(/possible duplicate defect detected/i);
    expect(container.textContent).toMatch(/sensitive patterns detected and redacted/i);

    const saveBtn = getByRoleAndName('button', /save to local defect log/i);
    await act(async () => {
      saveBtn.click();
    });
    expect(container.textContent).toMatch(/saved to local unverified log/i);

    const printBtn = getByRoleAndName('button', /print \/ save summary/i);
    await act(async () => {
      printBtn.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      container.querySelector('#pbs-tab-defects').click();
    });
    expect(container.textContent).not.toContain('9876543210');
    expect(container.textContent).not.toContain('123456');
    expect(container.textContent).toMatch(/user-entered \(unverified local note\)/i);
  });

  it('enforces resident vs reviewer permissions in the audit tab', async () => {
    await mount();
    await act(async () => {
      container.querySelector('#pbs-tab-audit').click();
    });
    await act(async () => {
      setInputValue(container.querySelector('#pbs-rev-summary'), 'Trying to verify as resident');
    });
    await act(async () => {
      getByRoleAndName('button', /append audit entry/i).click();
    });
    expect(container.textContent).toMatch(/action blocked/i);

    const roleSelect = [...container.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === 'reviewer'),
    );
    await act(async () => {
      setInputValue(roleSelect, 'reviewer');
    });
    await act(async () => {
      getByRoleAndName('button', /append audit entry/i).click();
    });
    expect(container.textContent).toMatch(/audit updated/i);
  });

  it('switches UI copy cleanly to Hindi', async () => {
    await mount();
    const langSelect = [...container.querySelectorAll('select')].find((s) =>
      [...s.options].some((o) => o.value === 'hi'),
    );
    await act(async () => {
      setInputValue(langSelect, 'hi');
    });
    expect(container.querySelector('h1').textContent).toContain(
      'सार्वजनिक साइकिल शेयरिंग डॉक उपलब्धता और सुरक्षा दोष मानचित्र',
    );
  });
});
