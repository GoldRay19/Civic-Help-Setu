// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import VocationalEquipmentTracker from './VocationalEquipmentTracker.jsx';
import { clearTrackerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function renderTracker() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <VocationalEquipmentTracker />
      </MemoryRouter>
    );
  });
}

function setInputValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setSelectValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('VocationalEquipmentTracker UI', () => {
  beforeEach(() => {
    clearTrackerState('submissions');
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('renders clear scope, privacy, and procurement-vs-operational distinction banners with accessible table', () => {
    renderTracker();
    const text = host.textContent;
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(text).toContain('Non-Certification & Out-of-Scope Notice');
    expect(text).toContain('No Learner Personal Data');
    expect(text).toContain('Procurement ≠ Operational Availability');
    expect(host.querySelector('table caption')).not.toBeNull();
    expect(host.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(7);
    expect(text).toContain('Conflicting Sources');
    expect(text).toContain('Stale');
    expect(text).toContain('Source Unavailable');
  });

  it('filters to procured-not-operational gap packages and opens linked timeline with version diff', () => {
    renderTracker();
    const gapCheckbox = host.querySelector('#vet-only-gap');
    act(() => {
      gapCheckbox.click();
    });
    const rows = host.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);

    act(() => {
      host.querySelector('#vet-tab-timeline').click();
    });
    expect(host.textContent).toContain('Chronological Document & Notice Timeline');
    expect(host.textContent).toContain('Version History & Field-Level Diffs');
    expect(host.textContent).toContain('operationalStatus');
    expect(host.textContent).toContain('installed_not_commissioned');
  });

  it('enforces role-based gates for ingestion preview and public correction queue redaction', () => {
    renderTracker();

    // Public viewer cannot run ingestion batch
    act(() => {
      host.querySelector('#vet-tab-health').click();
    });
    const ingestBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Ingestion Batch')
    );
    expect(ingestBtn.disabled).toBe(true);

    // Switch to editor and run ingestion preview
    act(() => {
      setSelectValue(host.querySelector('#vet-role-select'), 'editor');
    });
    expect(ingestBtn.disabled).toBe(false);
    act(() => {
      ingestBtn.click();
    });
    expect(host.textContent).toContain('Duplicate Skipped');
    expect(host.textContent).toContain('Rejected');

    // Submit a correction containing learner PII and confirm redaction
    act(() => {
      host.querySelector('#vet-tab-corrections').click();
    });
    const textarea = host.querySelector('#vet-sub-summary');
    act(() => {
      setInputValue(textarea, 'Check Roll No: ITI2026-44556 and contact 9876543210 regarding lab opening');
    });
    act(() => {
      host.querySelector('form button[type="submit"]').click();
    });
    expect(host.textContent).toContain('REDACTED_LEARNER_ID');
    expect(host.textContent).toContain('REDACTED_PHONE');
    expect(host.textContent).not.toContain('ITI2026-44556');
    expect(host.textContent).not.toContain('9876543210');
  });
});
