// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/industrial-estate-utility-accountability-map.js';
import { clearMapState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const text = () => container.textContent || '';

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
    find(`#tab-${tabId}`).click();
  });
}

function clickButtonByText(pattern) {
  const btn = [...container.querySelectorAll('button')].find((el) =>
    pattern.test(el.textContent || ''),
  );
  if (!btn) {
    throw new Error(`Button matching ${pattern} not found`);
  }
  act(() => {
    btn.click();
  });
}

beforeEach(async () => {
  clearMapState('default');
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: IndustrialEstateUtilityMap } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <IndustrialEstateUtilityMap />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  clearMapState('default');
  root = null;
  container = null;
});

describe('IndustrialEstateUtilityMap UI (#5632)', () => {
  it('renders single h1, out-of-scope notice, distinct layer badges, and asset responsibility cards', () => {
    const headings = container.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Industrial Estate Common Utility Service');
    expect(text()).toMatch(/no official certification/i);
    expect(text()).toContain('[OFFICIAL]');
    expect(text()).toContain('[DERIVED]');
    expect(text()).toContain('[COMMUNITY]');
    expect(text()).toContain('Chakan Phase II Arterial Roads & Culverts');
    expect(text()).toContain('Bhosari Sector S Stormwater & Outfall Drainage');
  });

  it('filters assets by search query and switches to sortable comparison table', () => {
    const search = find('#ieu-search');
    setValue(search, 'CETP');
    expect(text()).toContain('Vatva CETP Common Effluent Collection Header');
    expect(text()).not.toContain('Chakan Phase II Arterial Roads & Culverts');

    clickTab('compare');
    expect(find('table')).toBeTruthy();
    expect(text()).toMatch(/Common utility responsibility and maintenance SLA comparison/i);
  });

  it('surfaces conflicts, auto-flags sensitive community reports, and gates editorial review by role', () => {
    clickTab('health');
    expect(text()).toMatch(/bhosari-drain-authority/i);
    expect(text()).toMatch(/PASS \(0 integrity errors\)/i);

    clickTab('review');
    expect(text()).toMatch(/does not have queue visibility/i);

    const summary = find('#sub-summary');
    setValue(summary, 'Drainage blocked near Plot No. C-19, contact 9876543210 for details.');
    expect(text()).toMatch(/Sensitive data detected/i);
    clickButtonByText(/Queue for Editorial Review/i);

    setValue(find('#ieu-role-select'), 'reviewer');
    expect(text()).toMatch(/flagged sensitive/i);
    expect(text()).not.toContain('9876543210');
  });

  it('supports editor batch ingestion with version archival', () => {
    setValue(find('#ieu-role-select'), 'editor');
    clickTab('ingest');
    clickButtonByText(/Validate & Ingest Batch/i);

    expect(text()).toMatch(/Ingestion Result/i);
    expect(text()).toMatch(/Updated \(prior version archived\): 1/i);
  });
});
