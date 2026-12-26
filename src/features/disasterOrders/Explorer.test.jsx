// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/disaster-compensation-orders.js';
import { GOVERNMENT_ORDERS } from './orders.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

async function mountExplorer(props = {}) {
  const { default: Explorer } = await routes[0].load();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Explorer asOfDate="2026-12-26" {...props} />
      </MemoryRouter>
    );
  });
  return host;
}

function setValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function clickButton(container, label) {
  const btn = [...container.querySelectorAll('button')].find((b) =>
    b.textContent.trim().includes(label)
  );
  expect(btn, `Button "${label}" not found`).toBeTruthy();
  act(() => btn.click());
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe('DisasterOrdersExplorer integration', () => {
  it('completes the main journey: disclaimer, provenance, overlaps, amendments, FY compare, and local language badge', async () => {
    const container = await mountExplorer();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('a[href="/learn"]')).not.toBeNull();
    expect(container.textContent).toContain('No guarantee of eligibility or payment');
    expect(container.textContent).toContain('stale source(s) need re-verification');
    expect(container.textContent).toContain('live source unavailable');
    expect(container.textContent).toContain('Hospitalization relief vs. Ayushman Bharat');
    expect(container.textContent).toContain('SDRF agricultural input subsidy vs. PMFBY');

    // Switch local language to Hindi and verify human-validation warning badge
    setValue(container.querySelector('#dco-lang-select'), 'hi');
    expect(container.textContent).toContain('Human validation required');

    // Navigate tabs with keyboard ArrowRight / End
    const firstTab = container.querySelector('#dco-tab-categories');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#dco-tab-eligibility').getAttribute('aria-selected')).toBe('true');

    act(() => {
      container
        .querySelector('#dco-tab-eligibility')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.textContent).toContain('Supersession & amendment chain');

    // Open superseding / earlier order from chain
    clickButton(container, 'View earlier order');
    expect(container.textContent).toContain('Superseded historical order');

    // Open FY comparison tab
    act(() => {
      container.querySelector('#dco-tab-compare').click();
    });
    expect(container.textContent).toContain('Nominal amounts separated by financial year');
    expect(container.textContent).toContain('FY 2015-16 vs. FY 2022-23');
    expect(container.textContent).toContain('₹8,500 / ha');
    expect(container.textContent).toContain('₹6,800 / ha');
  });

  it('handles failed source retrieval with alert and recovers on retry', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Upstream portal unreachable'))
      .mockResolvedValueOnce(GOVERNMENT_ORDERS);

    const container = await mountExplorer({ loadOrders: loader });
    expect(container.textContent).toContain('Unable to retrieve official order index');
    expect(container.textContent).toContain('Upstream portal unreachable');

    await act(async () => {
      clickButton(container, 'Retry source retrieval');
    });
    expect(loader).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('order(s) indexed');
  });

  it('renders empty state when source returns zero records', async () => {
    const container = await mountExplorer({ loadOrders: async () => [] });
    expect(container.textContent).toContain('No government orders indexed yet');
  });

  it('detects sensitive identifiers in optional notes and triggers citation export/print safely', async () => {
    const createUrl = vi.fn(() => 'blob:mock-url');
    const revokeUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createUrl });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeUrl });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const container = await mountExplorer();

    // Open steps & grievances tab
    act(() => {
      container.querySelector('#dco-tab-steps').click();
    });
    expect(container.textContent).toContain('CPGRAMS');
    expect(container.querySelector('a[href="https://pgportal.gov.in/"]')).not.toBeNull();

    setValue(container.querySelector('#dco-prep-notes'), 'My Aadhaar is 1234 5678 9012');
    expect(container.textContent).toContain('Sensitive identifier detected');

    clickButton(container, 'Download JSON citations');
    clickButton(container, 'Download CSV citations');
    clickButton(container, 'Download text summary');
    clickButton(container, 'Print this order');

    expect(createUrl).toHaveBeenCalledTimes(3);
    expect(clickSpy).toHaveBeenCalledTimes(3);
    expect(revokeUrl).toHaveBeenCalledTimes(3);
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('filters to amended/retrospective and stale/unavailable views and resets cleanly', async () => {
    const container = await mountExplorer();

    setValue(container.querySelector('#dco-status'), 'retrospective');
    expect(container.textContent).toContain('Retrospective boundary notice');
    expect(container.textContent).toContain('Stale source verification warning');

    setValue(container.querySelector('#dco-state'), 'OD');
    expect(container.textContent).toContain('No orders match your current filters');

    clickButton(container, 'Reset filters');
    expect(container.textContent).toContain(`Showing ${GOVERNMENT_ORDERS.length} of ${GOVERNMENT_ORDERS.length}`);
  });
});
