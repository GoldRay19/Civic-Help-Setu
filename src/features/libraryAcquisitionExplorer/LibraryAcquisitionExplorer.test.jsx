// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import LibraryAcquisitionExplorer from './LibraryAcquisitionExplorer.jsx';
import { clearExplorerStorage } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function renderExplorer(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <LibraryAcquisitionExplorer {...props} />
      </MemoryRouter>
    );
  });
}

function setNativeValue(element, value) {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickButtonByText(text) {
  const btn = [...host.querySelectorAll('button')].find((b) =>
    b.textContent.toLowerCase().includes(text.toLowerCase())
  );
  if (!btn) {
    throw new Error(`Button containing "${text}" not found.`);
  }
  act(() => {
    btn.click();
  });
  return btn;
}

beforeEach(() => {
  clearExplorerStorage();
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  root = null;
  host = null;
  clearExplorerStorage();
});

describe('LibraryAcquisitionExplorer UI', () => {
  it('renders scope notice, non-certification guard, conflict alert, and accessible table', () => {
    renderExplorer();

    const h1 = host.querySelector('h1');
    expect(h1?.textContent).toContain('Public District Public Library');
    expect(host.textContent).toContain('official accreditation');
    expect(host.textContent).toContain('zero personal reading history');

    const alert = host.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Cross-Source Conflict');

    const headers = host.querySelectorAll('table thead th[scope="col"]');
    expect(headers.length).toBe(7);
  });

  it('filters records by source health and opens provenance detail panel', () => {
    renderExplorer();

    const healthSelect = host.querySelector('#lae-health');
    act(() => {
      setNativeValue(healthSelect, 'stale');
    });

    const table = host.querySelector('table');
    expect(table?.textContent).toContain('Ernakulam Collection Development Policy');

    const detailBtn = [...table.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'Details'
    );
    act(() => {
      detailBtn.click();
    });

    const panel = host.querySelector('aside[aria-label="Selected disclosure provenance details"]');
    expect(panel?.textContent).toContain('Published');
    expect(panel?.textContent).toContain('Reviewed');
  });

  it('separates user suggestions from official acquisition decisions', () => {
    renderExplorer();

    clickButtonByText('Budgets & Policies');
    expect(host.textContent).toContain('Official Acquisition Decisions (Sourced)');
    expect(host.textContent).toContain('User Suggestions & Observations (Not Decisions)');
    expect(host.textContent).toContain('Public Submission · Not an Acquisition Decision');
  });

  it('switches to Timeline and Version Diff tabs and gates validator by role', () => {
    renderExplorer({ initialRole: 'public_viewer' });

    clickButtonByText('Timeline');
    expect(host.textContent).toContain('Cross-Source Disclosure Timeline');

    clickButtonByText('Version Diff & Validator');
    expect(host.textContent).toContain('v1.0.0 → v1.1.0');
    expect(host.textContent).toContain('Disclosure Editor');

    const roleSelect = host.querySelector('#lae-role-select');
    act(() => {
      setNativeValue(roleSelect, 'editor');
    });
    expect(host.textContent).toContain('Validate Record');
  });

  it('redacts reading history and PII on submission and enforces review access boundaries', () => {
    renderExplorer({ initialRole: 'public_viewer' });

    clickButtonByText('Corrections & Review');
    expect(host.textContent).toContain('editorial review queue is restricted');

    const textarea = host.querySelector('#lae-corr-desc');
    act(() => {
      setNativeValue(
        textarea,
        'I borrowed "Civic Law" with email citizen@example.org and the budget link is 404.'
      );
    });
    expect(host.textContent).toContain('Privacy Redaction Preview');

    const form = host.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Queued as unverified public submission');

    const roleSelect = host.querySelector('#lae-role-select');
    act(() => {
      setNativeValue(roleSelect, 'reviewer');
    });

    clickButtonByText('Mark under review');
    expect(host.textContent).toContain('Editorial Audit Trail');
  });
});
