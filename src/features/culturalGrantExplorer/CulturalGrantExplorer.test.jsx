// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/cultural-grant-evaluation-award-explorer.js';
import { clearExplorerState } from './storage.js';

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
    find(`#cgex-tab-${tabId}`).click();
  });
}

function clickButtonByText(pattern) {
  const btn = [...container.querySelectorAll('button')].find((el) =>
    pattern.test(el.textContent || '')
  );
  if (!btn) {
    throw new Error(`Button matching ${pattern} not found`);
  }
  act(() => {
    btn.click();
  });
}

beforeEach(async () => {
  clearExplorerState('default');
  if (typeof localStorage !== 'undefined') localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: CulturalGrantExplorer } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <CulturalGrantExplorer />
      </MemoryRouter>
    );
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  clearExplorerState('default');
  root = null;
  container = null;
});

describe('CulturalGrantExplorer UI', () => {
  it('renders out-of-scope guarantees, layer legend, and conflict/stale/missing states', () => {
    const h1 = find('h1');
    expect(h1?.textContent).toMatch(
      /Public State Cultural Grant Evaluation Criteria & Award Disclosure Explorer/i
    );
    expect(text()).toMatch(/NO official certification/i);
    expect(text()).toMatch(/NO applicant ranking/i);
    expect(text()).toMatch(/Active conflict detected/i);
    expect(text()).toMatch(/Missing or unverified URL/i);
    expect(text()).toMatch(/Stale \(>180 days\)/i);
  });

  it('filters documents and switches across Compare, Timeline, Ingestion, Review, and Governance tabs', () => {
    setValue(find('#cgex-search'), 'Literary Translation');
    expect(text()).toMatch(/Tamil Nadu Literary Translation Grant Criteria/i);

    clickButtonByText(/Clear filters/i);

    clickTab('compare');
    expect(text()).toMatch(/Criteria & Award Disclosure Comparison Table/i);
    expect(text()).toMatch(/Version History Diff Viewer/i);

    clickTab('timeline');
    expect(text()).toMatch(/Chronological Disclosure Timeline/i);
    expect(text()).toMatch(/Public Clarification, RTI & Grievance Channels/i);

    clickTab('ingestion');
    expect(text()).toMatch(/Batch Ingestion Validator & Duplicate Detector Sandbox/i);
    setValue(find('#cgex-role'), 'editor');
    clickButtonByText(/Validate & Ingest Batch/i);
    expect(text()).toMatch(/Accepted 1 · Duplicates 0 · Rejected 1/i);

    clickTab('governance');
    expect(text()).toMatch(/Privacy, Security & Retention Policy/i);
    expect(text()).toMatch(/Maintainer Correction Workflow/i);
  });

  it('auto-redacts sensitive data on community submission and supports reviewer triage', () => {
    clickTab('review');
    setValue(find('#cgex-sub-summary'), 'Possible leaked personal number');
    setValue(
      find('#cgex-sub-desc'),
      'Saw phone 9876543210 and email leak@example.com on mirror'
    );
    expect(text()).toMatch(/Sensitive data detected/i);

    act(() => {
      find('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(text()).toMatch(/automatic redaction/i);

    setValue(find('#cgex-role'), 'reviewer');
    expect(text()).toMatch(/Possible leaked personal number/i);
    expect(text()).not.toContain('9876543210');
    expect(text()).not.toContain('leak@example.com');
  });
});
