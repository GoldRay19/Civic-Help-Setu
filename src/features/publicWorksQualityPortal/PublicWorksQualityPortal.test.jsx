// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PublicWorksQualityPortal from './PublicWorksQualityPortal.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  if (host) {
    host.remove();
    host = null;
  }
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

function mountPortal(props = {}) {
  const storage = props.storage || createMemoryStorage();
  const onDownload = props.onDownload || vi.fn(() => true);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <PublicWorksQualityPortal storage={storage} onDownload={onDownload} {...props} />
      </MemoryRouter>
    );
  });
  return { host, storage, onDownload };
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
}

function clickButtonByText(container, pattern) {
  const buttons = Array.from(container.querySelectorAll('button'));
  const target = buttons.find((b) => pattern.test(b.textContent || ''));
  expect(target, `Expected button matching ${pattern}`).toBeTruthy();
  act(() => {
    target.click();
  });
  return target;
}

describe('PublicWorksQualityPortal integration (#6228)', () => {
  it('separates contractor-submitted records from independent inspections and displays disclaimers', () => {
    const { host: el } = mountPortal();

    expect(el.querySelector('h1')?.textContent).toMatch(/Public Works Quality Test Report/i);
    expect(el.textContent).toMatch(/do NOT replace certified civil engineering inspection/i);
    expect(el.textContent).toMatch(/Stale data indicator:/i);
    expect(el.textContent).toMatch(/Source unavailable notice:/i);
    expect(el.textContent).toContain('Contractor-Submitted Quality Test Records');
    expect(el.textContent).toContain('Independent Inspection Findings');
    expect(el.querySelector('svg[role="img"]')).toBeTruthy();
  });

  it('filters records, recovers from empty state, and toggles superseded historical versions', () => {
    const { host: el } = mountPortal();

    const searchInput = el.querySelector('#pwq-search');
    setInputValue(searchInput, 'NON_EXISTENT_XYZ_999');
    expect(el.textContent).toMatch(/No quality reports match your filters/i);

    clickButtonByText(el, /Reset all filters/i);
    expect(el.textContent).toContain('RPT-MH-003-V2');
    expect(el.textContent).not.toContain('RPT-MH-003-V1');

    const checkbox = el.querySelector('input[type="checkbox"]');
    act(() => {
      checkbox.click();
    });
    expect(el.textContent).toContain('RPT-MH-003-V1');
  });

  it('supports keyboard arrow navigation across tabs and renders phase changes, defects, corrections, and glossary', () => {
    const { host: el } = mountPortal();

    const reportsTab = el.querySelector('#pwq-tab-reports');
    act(() => {
      reportsTab.focus();
      reportsTab.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });

    const projectsTab = el.querySelector('#pwq-tab-projects');
    expect(projectsTab.getAttribute('aria-selected')).toBe('true');
    expect(el.textContent).toContain('Prior contractor transition:');
    expect(el.textContent).toContain('Defect Liability Period (DLP)');

    clickButtonByText(el, /Defect Notices/i);
    expect(el.textContent).toContain('DEF-MH-01');
    expect(el.textContent).toContain('DEF-KA-01');

    clickButtonByText(el, /Gaps, Conflicts & Amendments/i);
    expect(el.textContent).toContain('Source Corrections & Revised Reports Log');
    expect(el.textContent).toContain('Unit transcription error corrected from kN/m² to MPa');

    clickButtonByText(el, /Glossary/i);
    const glossarySearch = el.querySelector('#pwq-glossary-search');
    setInputValue(glossarySearch, 'honeycombing');
    expect(el.textContent).toContain('Surface Honeycombing');
  });

  it('prepares and auto-redacts a factual information request from an absent period and supports downloads', () => {
    const { host: el, onDownload } = mountPortal();

    clickButtonByText(el, /Gaps, Conflicts & Amendments/i);
    clickButtonByText(el, /Prepare request/i);

    const notesInput = el.querySelector('#pwq-req-notes');
    setInputValue(notesInput, 'Follow up contact: citizen@example.com phone 9876543210');

    expect(el.textContent).toContain('Auto-redacted sensitive patterns');
    const preview = el.querySelector('.pwq-draft-preview');
    expect(preview.textContent).toContain('[REDACTED_EMAIL]');
    expect(preview.textContent).not.toContain('citizen@example.com');

    clickButtonByText(el, /Download \.txt/i);
    expect(onDownload).toHaveBeenCalledTimes(1);

    clickButtonByText(el, /Reports CSV/i);
    expect(onDownload).toHaveBeenCalledTimes(2);
    expect(onDownload.mock.calls[1][0]).toContain('Report ID');
  });

  it('renders loading and error states with recovery controls', () => {
    const first = mountPortal({ initialLoadState: 'loading' });
    expect(first.host.textContent).toContain('Loading disclosed quality reports');
    clickButtonByText(first.host, /Load bundled snapshot immediately/i);
    expect(first.host.textContent).toContain('RPT-MH-001');
    act(() => root.unmount());
    root = null;
    host.remove();
    host = null;

    const second = mountPortal({
      initialLoadState: 'error',
      simulatedSourceError: 'Simulated upstream portal timeout (503).',
    });
    expect(second.host.querySelector('[role="alert"]').textContent).toContain(
      'Simulated upstream portal timeout'
    );
    clickButtonByText(second.host, /Load bundled snapshot/i);
    expect(second.host.textContent).toContain('RPT-MH-001');
  });

  it('displays jurisdiction provenance card when filtered to a single jurisdiction', () => {
    const { host: el } = mountPortal();
    const jurSelect = el.querySelector('#pwq-jurisdiction');
    setInputValue(jurSelect, 'jur-mh-pune');

    expect(el.textContent).toContain(
      'Jurisdiction Source Provenance: Maharashtra — Pune Division'
    );
    expect(el.textContent).toContain('Public Works Department, Government of Maharashtra');
  });
});
