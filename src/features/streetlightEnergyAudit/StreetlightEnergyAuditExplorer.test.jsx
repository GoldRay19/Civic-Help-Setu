// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StreetlightEnergyAuditExplorer from './StreetlightEnergyAuditExplorer.jsx';
import { CATALOG_REFERENCE_DATE, PROJECT_DISCLOSURES } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);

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
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickTab(tabId) {
  act(() => {
    find(`#slsea-tab-${tabId}`).click();
  });
}

function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <StreetlightEnergyAuditExplorer referenceDate={CATALOG_REFERENCE_DATE} {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('StreetlightEnergyAuditExplorer integration flows (#6230)', () => {
  it('completes the main discovery, comparison, privacy-safe report, map/print, and history journey', () => {
    mount();

    // Provenance, estimated vs measured separation, duplicate streets, overlap, superseded & missing flags
    expect(container.textContent).toContain('illustrative demonstration records');
    expect(container.textContent).toContain('ESTIMATED (Modeled / Projected)');
    expect(container.textContent).toContain('MEASURED (Metered / Billed)');
    expect(container.textContent).toContain('Duplicate street names detected');
    expect(container.textContent).toContain('Overlapping contractor jurisdictions flagged');
    expect(container.textContent).toContain('Missing attachment');
    expect(container.textContent).toContain('Superseded revision.');

    // Filter to Mumbai BMC
    const localBodySelect = find('select');
    setValue(localBodySelect, 'mh-bmc');
    expect(container.textContent).toContain('Ward F/South (Sample)');
    expect(container.textContent).not.toContain('Market Road Cluster Maintenance Disclosure');

    // Empty search state recovery
    const searchInput = find('input[type="search"]');
    setValue(searchInput, 'nonexistent-corridor-xyz');
    expect(container.textContent).toContain('No matching records');
    act(() => {
      [...container.querySelectorAll('button')]
        .find((b) => b.textContent.includes('Clear all filters'))
        .click();
    });
    expect(container.textContent).toContain(`${PROJECT_DISCLOSURES.length} disclosures shown`);

    // Keyboard navigation between tabs (ArrowRight from index -> compare)
    const indexTab = find('#slsea-tab-index');
    act(() => {
      indexTab.focus();
      indexTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('slsea-tab-compare');
    expect(find('#slsea-panel-compare').hidden).toBe(false);

    // Switch to Report tab, reject unsafe PII/household draft, then save clean draft
    clickTab('report');
    const landmarkInput = find('input[placeholder*="North pedestrian crossing"]');
    const textarea = find('textarea');
    const submitBtn = [...container.querySelectorAll('button[type="submit"]')][0];

    setValue(landmarkInput, 'Flat No 12A');
    setValue(textarea, 'Call 9876543210 about unlocked transformer door');
    act(() => submitBtn.click());
    expect(container.textContent).toContain('Please fix before saving');
    expect(container.textContent).toContain('private household address/flat number');
    expect(container.textContent).toContain('phone number');

    setValue(landmarkInput, 'North pedestrian crossing near bus bay');
    setValue(textarea, 'Five consecutive poles are dark along the main crossing.');
    act(() => submitBtn.click());
    expect(container.textContent).toContain('Local privacy-safe draft saved on this device');
    expect(container.textContent).toContain('No complaint was sent to any municipal authority');

    // Accessible Map Alternative & Printable Ward Summary
    clickTab('map-print');
    expect(find('table caption').textContent).toContain('Streetlight energy audit and repair contract summary');
    expect(container.textContent).toContain('STREETLIGHT ENERGY AUDIT & REPAIR CONTRACT SUMMARY');

    // Sources & Correction History
    clickTab('history');
    expect(container.textContent).toContain('GCC Complaints Directory');
    expect(container.textContent).toContain('BMC Sankalan FAQ');
    expect(container.textContent).toContain('SUPERSEDED');
  });

  it('handles failed source retrieval and recovers on retry', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('HTTP 503 disclosure gateway down'))
      .mockResolvedValueOnce(PROJECT_DISCLOSURES);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StreetlightEnergyAuditExplorer
            sourceLoader={loader}
            referenceDate={CATALOG_REFERENCE_DATE}
          />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Unable to retrieve disclosure source');
    expect(container.textContent).toContain('HTTP 503 disclosure gateway down');

    const retryBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry loading disclosures'),
    );
    await act(async () => {
      retryBtn.click();
    });

    expect(loader).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain(`${PROJECT_DISCLOSURES.length} disclosures shown`);
  });

  it('displays stale and unavailable states clearly with recovery guidance', () => {
    mount({ initialSourceState: 'unavailable', initialRecords: [] });
    expect(container.textContent).toContain('Source temporarily unavailable');

    act(() => root.unmount());
    container.remove();

    mount({ initialSourceState: 'stale' });
    expect(container.textContent).toContain('Stale disclosure feed');
  });

  it('shows amended/superseded records and supports officially gated aggregate complaint counts', () => {
    const officialRecord = {
      ...PROJECT_DISCLOSURES[0],
      aggregateComplaints: {
        hasOfficialPublicSource: true,
        officialSourceUrl: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
        lastVerifiedDate: '2026-12-22',
        reportingPeriod: 'Dec 2026',
        totalReceived: 50,
        totalResolved: 42,
        totalPending: 8,
      },
    };
    mount({ initialRecords: [officialRecord, PROJECT_DISCLOSURES[1]] });
    expect(container.textContent).toContain('Received 50 · Resolved 42 · Pending 8 (Dec 2026)');
    expect(container.textContent).toContain('Superseded revision.');
  });
});
