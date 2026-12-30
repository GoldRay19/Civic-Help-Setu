// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import HostelMaintenanceDisclosureDashboard from './HostelMaintenanceDisclosureDashboard.jsx';
import { createInitialHostelDataset } from './dataset.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function renderDashboard() {
  act(() => {
    root.render(
      <MemoryRouter>
        <HostelMaintenanceDisclosureDashboard initialDataset={createInitialHostelDataset()} />
      </MemoryRouter>,
    );
  });
}

function clickTab(label) {
  const btn = Array.from(host.querySelectorAll('[role="tab"]')).find((el) =>
    el.textContent.includes(label),
  );
  expect(btn).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('HostelMaintenanceDisclosureDashboard UI (#5618)', () => {
  it('renders overview profiles with explicit non-live, conflict, stale, and unavailable indicators', () => {
    renderDashboard();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    const text = host.textContent;
    expect(text).toContain('NOT decide legal rights');
    expect(text).toContain('Authority Live Feeds');
    expect(text).toContain('Not Live · Policy Rule');
    expect(text).toContain('Not Live · Snapshot');
    expect(text).toContain('Conflicting Official Disclosures Detected');
    expect(text).toContain('Varanasi Working Women & Student Hostel');
    expect(text).toContain('Jaipur SC/ST Residential Hostel');
    expect(text).toContain('100%');
  });

  it('filters profiles by state and search query', () => {
    renderDashboard();
    const stateSelect = host.querySelector('#hmd-state');
    act(() => {
      stateSelect.value = 'TN';
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Chennai Dr. Ambedkar Government College Hostel');
    expect(host.textContent).not.toContain('Lucknow Post-Matric Boys Hostel');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset Filters'),
    );
    act(() => {
      resetBtn.click();
    });
    expect(host.textContent).toContain('Lucknow Post-Matric Boys Hostel');
  });

  it('supports keyboard tab navigation, comparison table, and version diff view', () => {
    renderDashboard();
    const firstTab = host.querySelector('#hmd-tab-overview');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#hmd-tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('table caption').textContent).toContain('comparison');
    expect(host.textContent).toContain('Not Live · Policy Rule');

    clickTab('Timeline & Versions');
    expect(host.textContent).toContain('Document Version Comparison');
    expect(host.textContent).toContain('100');
    expect(host.textContent).toContain('120');
  });

  it('runs ingestion sandbox batch and updates active policy version without duplicating entries', () => {
    renderDashboard();
    clickTab('Source Health & Ingestion');

    const applyButtons = Array.from(host.querySelectorAll('button')).filter(
      (b) => b.textContent.trim() === 'Run & Apply',
    );
    expect(applyButtons.length).toBeGreaterThanOrEqual(1);
    act(() => {
      applyButtons[0].click();
    });

    expect(host.textContent).toContain('duplicate_identical_hash');
    expect(host.textContent).toContain('updated_new_version');
    expect(host.textContent).toContain('2.2.0');
  });

  it('redacts PII on user observation submission and records human editorial audit trail', () => {
    renderDashboard();
    clickTab('Observations & Review');

    const textarea = host.querySelector('#hmd-obs-summary');
    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    ).set;
    act(() => {
      setter.call(textarea, 'Broken tap near Room 302 call 9876543210.');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Automatic PII Redaction Preview');

    const form = host.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('[REDACTED-PHONE]');
    expect(host.textContent).toContain('Held (Sensitive / Redacted)');
    expect(host.textContent).not.toContain('9876543210');

    // Move seeded conflict item to In Editorial Review with rationale note
    const noteInput = host.querySelector('#hmd-note-rev-seed-conflict-che');
    const inputSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    ).set;
    act(() => {
      inputSetter.call(noteInput, 'Reviewing both TNADW circulars for discrepancy.');
      noteInput.dispatchEvent(new Event('input', { bubbles: true }));
      noteInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const conflictCard = noteInput.closest('li');
    const transitionBtn = Array.from(conflictCard.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Move → In Editorial Review'),
    );
    act(() => {
      transitionBtn.click();
    });
    expect(host.textContent).toContain('Editorial Audit Trail (1)');
  });

  it('renders evidence bundle checksum preview and handles JSON/CSV export clicks', () => {
    const createUrlMock = vi.fn(() => 'blob:mock-url');
    const revokeUrlMock = vi.fn();
    URL.createObjectURL = createUrlMock;
    URL.revokeObjectURL = revokeUrlMock;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderDashboard();
    clickTab('Evidence & Privacy');
    expect(host.textContent).toContain('SHA-256 Bundle Checksum: sha256:');
    expect(host.textContent).toContain('Traceability Audit');

    const jsonBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Download JSON Evidence Bundle'),
    );
    const csvBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Download CSV Evidence Bundle'),
    );
    act(() => {
      jsonBtn.click();
      csvBtn.click();
    });
    expect(createUrlMock).toHaveBeenCalledTimes(2);
    expect(clickSpy).toHaveBeenCalledTimes(2);
    expect(revokeUrlMock).toHaveBeenCalledTimes(2);
  });
});
