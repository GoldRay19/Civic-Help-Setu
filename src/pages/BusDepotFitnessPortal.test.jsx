// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BusDepotFitnessPortal from './BusDepotFitnessPortal.jsx';
import { ROUTE_PATTERNS } from '../utils/diagnostics.js';
import { resolveRouteMetadata } from '../components/RouteMetadata.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

let root;
let host;

function mountPortal(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" {...props} />
      </MemoryRouter>
    );
  });
}

function setField(el, value) {
  act(() => {
    const proto =
      el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : el.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickButton(label) {
  const btn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes(label));
  expect(btn, `Expected button containing "${label}"`).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('BusDepotFitnessPortal integration (#6232)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('registers routes and metadata and renders semantic accessible structure', () => {
    expect(ROUTE_PATTERNS).toContain('/bus-depot-fitness');
    expect(ROUTE_PATTERNS).toContain('/services/bus-depot-fitness');
    expect(ROUTE_PATTERNS).toContain('/bus-depot-maintenance');
    expect(resolveRouteMetadata('/bus-depot-fitness').title).toContain('City Bus Depot');

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BusDepotFitnessPortal todayIso="2026-12-26" storage={storage} />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('for="bdf-search"');
  });

  it('completes main discovery, renamed depot search, defect reporting, grievance routing, and printable summary', () => {
    const onPrint = vi.fn();
    mountPortal({ storage, onPrint });

    // Search by former/renamed depot name
    setField(host.querySelector('#bdf-search'), 'Legacy Label');
    expect(host.textContent).toContain('Matched via former name');
    expect(host.textContent).toContain('DTC South Region Maintenance Hub');

    // Empty state + clear recovery
    setField(host.querySelector('#bdf-search'), 'nonexistent-depot-xyz');
    expect(host.textContent).toContain('No matching depots found');
    clickButton('Clear all filters');
    expect(host.textContent).toContain('BMTC Central-West Operations Depot');

    // Switch to Report tab, validate security/PII guard, then prepare safe report
    clickButton('Report Recurring Defect');
    setField(host.querySelector('#bdf-report-desc'), 'Phone 9876543210 near CCTV blind spot.');
    clickButton('Prepare Report & Grievance Route');
    expect(host.textContent).toContain('Please correct the following');

    setField(
      host.querySelector('#bdf-report-desc'),
      'Wheelchair boarding ramp failed to deploy across repeated evening trips.'
    );
    clickButton('Prepare Report & Grievance Route');
    expect(host.textContent).toContain('Unverified Citizen Draft');
    expect(host.textContent).toContain('https://dtc.delhi.gov.in/services/passenger-feedback');

    clickButton('Print Summary');
    expect(onPrint).toHaveBeenCalledTimes(1);
    expect(onPrint.mock.calls[0][0]).toContain('CITY BUS DEPOT CONTACT & COMPLAINT PREPARATION SUMMARY');
    expect(onPrint.mock.calls[0][0]).toContain('UNVERIFIED');
  });

  it('handles failed source retrieval, loading, unavailable feed, stale/conflicting notices, and superseded history', () => {
    mountPortal({ storage });

    // Verify stale, conflicting, and unavailable statuses visible in directory
    expect(host.textContent).toContain('Stale record:');
    expect(host.textContent).toContain('Conflicting official notices:');
    expect(host.textContent).toContain('Source unavailable:');

    // Disruptions & Transfers tab shows amended/superseded lineage and transfer double-count guard
    clickButton('Disruptions & Transfers');
    expect(host.textContent).toContain('Replaced by');
    expect(host.textContent).toContain('REF-DTC-DIS-02');
    expect(host.textContent).toContain('Double-counting safeguard:');

    // Simulate failed source retrieval & recover
    clickButton('Simulate Source Error');
    expect(host.textContent).toContain('Source Retrieval Failed (SOURCE_RETRIEVAL_FAILED)');
    clickButton('Retry Loading');
    expect(host.textContent).toContain('Maintenance-Caused Service Disruptions');

    // Simulate loading and unavailable feed
    clickButton('Simulate Loading');
    expect(host.textContent).toContain('Loading depot disclosures');
    clickButton('Simulate Unavailable Feed');
    expect(host.textContent).toContain('Live Official Feed Unavailable (LIVE_FEED_UNAVAILABLE)');
    clickButton('Return to Reference Catalog');
    expect(host.textContent).toContain('Maintenance-Caused Service Disruptions');
  });

  it('supports keyboard tab navigation, glossary Escape handling, plain-language and low-bandwidth modes', () => {
    mountPortal({ storage });

    const firstTab = host.querySelector('#bdf-tab-depots');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#bdf-tab-disruptions').getAttribute('aria-selected')).toBe('true');

    clickButton('Plain Language Mode');
    expect(host.textContent).toContain('City Bus Depot Safety & Maintenance Guide');

    clickButton('Low-Bandwidth Mode');
    expect(host.querySelector('.bdf-low-bandwidth')).toBeTruthy();

    clickButton('Glossary of Terms');
    expect(host.querySelector('[role="dialog"]')).toBeTruthy();
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  });
});
