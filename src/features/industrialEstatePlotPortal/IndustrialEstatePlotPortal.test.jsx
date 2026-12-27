// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import route from '../../learn/routes/industrial-estate-plot-allotment-portal.js';
import IndustrialEstatePlotPortal from './IndustrialEstatePlotPortal.jsx';
import { clearPortalState } from './storage.js';
import { getEstateCatalog } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

async function renderPortal(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <IndustrialEstatePlotPortal {...props} />
      </MemoryRouter>
    );
  });
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickElement(el) {
  act(() => {
    el.click();
  });
}

function pressKey(el, key) {
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

function findButton(pattern) {
  return [...container.querySelectorAll('button')].find((el) =>
    pattern.test(el.textContent || '')
  );
}

const text = () => container.textContent || '';

beforeEach(() => {
  clearPortalState();
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (container) {
    container.remove();
  }
  root = null;
  container = null;
});

describe('IndustrialEstatePlotPortal integration journeys', () => {
  it('registers the auto-discovered learn route cleanly', async () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('industrial-estate-plot-allotment-portal');
    expect(typeof route[0].load).toBe('function');
    const mod = await route[0].load();
    expect(mod.default).toBe(IndustrialEstatePlotPortal);
  });

  it('completes the primary discovery, detail inspection, checklist, and unit-normalized comparison journey', async () => {
    await renderPortal();

    // Directory renders with freshness/source alerts and public-only notice
    expect(container.querySelector('h1').textContent).toMatch(/Industrial Estate Plot Allotment/i);
    expect(text()).toMatch(/Zero applicant, allottee/i);

    // Filter by jurisdiction & verify narrowed results
    setControlValue(container.querySelector('#ieap-filter-jurisdiction'), 'IN-GJ');
    expect(text()).toMatch(/Saykha Engineering & Chemical Estate/i);
    expect(text()).not.toMatch(/Supa–Parner Industrial Park/i);

    // Open Saykha estate details and inspect linked corrigendum + extension chain
    clickElement(findButton(/View Details & Notices/i));
    expect(text()).toMatch(/Extension Notice — Closing Date Extended/i);
    expect(text()).toMatch(/Corrigendum 1 — Minimum Plot Size Clarification/i);
    expect(text()).toMatch(/SUPERSEDED · v1\.0/i);
    expect(text()).toMatch(/Infrastructure Status \(Separated by Utility\)/i);
    expect(text()).toMatch(/Allotment Grievances & Refund Appeals/i);
    expect(text()).toMatch(/Infrastructure Service Grievances/i);

    // Switch to Checklists tab and toggle an item
    clickElement(container.querySelector('#ieap-tab-checklists'));
    const docCheckbox = container.querySelector('#doc-ind-gj-saykha-corrigendum-doc-entity-reg');
    expect(docCheckbox.checked).toBe(false);
    clickElement(docCheckbox);
    expect(docCheckbox.checked).toBe(true);
    expect(text()).toMatch(/Pre-Application Documents \(1 \/ 5\)/i);

    // Switch to Compare tab and convert area units to acres
    clickElement(container.querySelector('#ieap-tab-compare'));
    setControlValue(container.querySelector('#ieap-area-unit'), 'acre');
    expect(text()).toMatch(/Side-by-Side Estate Comparison \(acre\)/i);
    expect(text()).toMatch(/Published: 10,000 – 65,000 sq ft/i);
  });

  it('shows empty filter state with working reset recovery', async () => {
    await renderPortal();

    setControlValue(container.querySelector('#ieap-search'), 'zzz-no-match-estate');
    expect(text()).toMatch(/No industrial estates match your current filters/i);

    clickElement(findButton(/Reset All Filters/i));
    expect(text()).toMatch(/Supa–Parner Industrial Park/i);
  });

  it('supports loading and failed source retrieval states with retry recovery', async () => {
    await renderPortal({ initialLoadState: 'loading' });
    expect(text()).toMatch(/Loading published industrial estate notices/i);
    act(() => root.unmount());
    container.remove();

    const loader = vi
      .fn()
      .mockImplementationOnce(() => {
        throw new Error('Upstream notice portal timed out.');
      })
      .mockImplementationOnce(() => getEstateCatalog());

    await renderPortal({ catalogLoader: loader, initialLoadState: 'error' });
    expect(container.querySelector('[role="alert"]').textContent).toMatch(
      /Unable to retrieve industrial estate disclosure data/i
    );
    expect(text()).toMatch(/Recovery guidance:/i);

    clickElement(findButton(/Retry Loading Sources/i));
    expect(text()).toMatch(/Upstream notice portal timed out/i);

    clickElement(findButton(/Retry Loading Sources/i));
    expect(text()).toMatch(/Supa–Parner Industrial Park/i);
  });

  it('surfaces cancelled allotment, revised criteria, phased development, stale inventory, and broken link warnings', async () => {
    await renderPortal();

    clickElement(container.querySelector('#ieap-tab-detail'));
    const selector = container.querySelector('#ieap-detail-selector');

    setControlValue(selector, 'ind-tn-oragadam-cancelled');
    expect(text()).toMatch(/Cancellation Notice — Tranche IV Allotment Withdrawn/i);
    expect(text()).toMatch(/100% refund of deposited EMD/i);
    expect(text()).toMatch(/Withheld — Allotment cancelled/i);

    setControlValue(selector, 'ind-ka-harohalli-revised');
    expect(text()).toMatch(/Revised Criteria Notice — Startup & MSME Eligibility Expanded/i);
    expect(text()).toMatch(/Exempted for eligible MSME\/startup band/i);

    setControlValue(selector, 'ind-up-kursi-phased');
    expect(text()).toMatch(/Phased Estate Development Breakdown/i);
    expect(text()).toMatch(/Phase I — Operational Food Cluster/i);
    expect(text()).toMatch(/Phase II — Expansion Block/i);

    setControlValue(selector, 'ind-rj-bhiwadi-stale-broken');
    expect(text()).toMatch(/Broken link flagged/i);
    expect(text()).toMatch(/Withheld — Official source unavailable/i);

    clickElement(container.querySelector('#ieap-tab-health'));
    expect(text()).toMatch(/Source Freshness, Broken Links & Recovery Guide/i);
    expect(text()).toMatch(/stale_inventory/i);
  });

  it('supports keyboard arrow and Home/End navigation across tabs', async () => {
    await renderPortal();

    const firstTab = container.querySelector('#ieap-tab-directory');
    firstTab.focus();
    pressKey(firstTab, 'ArrowRight');
    const detailTab = container.querySelector('#ieap-tab-detail');
    expect(document.activeElement).toBe(detailTab);
    expect(detailTab.getAttribute('aria-selected')).toBe('true');

    pressKey(detailTab, 'End');
    const healthTab = container.querySelector('#ieap-tab-health');
    expect(document.activeElement).toBe(healthTab);

    pressKey(healthTab, 'Home');
    expect(document.activeElement).toBe(firstTab);
  });
});
