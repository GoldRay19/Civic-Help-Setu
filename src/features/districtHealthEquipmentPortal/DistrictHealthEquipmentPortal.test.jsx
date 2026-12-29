// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DistrictHealthEquipmentPortal from './DistrictHealthEquipmentPortal.jsx';
import { createInitialEquipmentDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { STORAGE_KEY, clearWorkspaceOverlay } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearWorkspaceOverlay();
});

function renderPortal(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <DistrictHealthEquipmentPortal
          initialDataset={createInitialEquipmentDataset()}
          {...props}
        />
      </MemoryRouter>,
    );
  });
  return host;
}

function clickButton(container, labelSubstring) {
  const btn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent.toLowerCase().includes(labelSubstring.toLowerCase()),
  );
  if (!btn) throw new Error(`Button not found: ${labelSubstring}`);
  act(() => {
    btn.click();
  });
  return btn;
}

describe('DistrictHealthEquipmentPortal UI (#5609)', () => {
  it('renders single H1, distinct 4 states, stale/missing/conflict alerts, zero initial storage writes, and low-bandwidth mode', () => {
    window.localStorage.clear();
    const container = renderPortal();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    expect(container.textContent).toContain('Operational');
    expect(container.textContent).toContain('Installed');
    expect(container.textContent).toContain('Under Maintenance');
    expect(container.textContent).toContain('Unverified');
    expect(container.textContent).toContain('Conflicting Official Disclosures');
    expect(container.textContent).toContain('Stale Data Visible');
    expect(container.textContent).toContain('Missing or Unavailable Provenance');

    // Accessible table structure
    const table = container.querySelector('table.dhe-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(5);

    // Inspect provenance + checksum
    clickButton(container, 'Inspect provenance');
    expect(container.textContent).toContain('Checksum: sha256:');

    // Toggle low-bandwidth mode
    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.dhe-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Low-Bandwidth Equipment Digest');
  });

  it('filters inventory by operational state and switches tabs to inspect timelines and ingestion permissions', () => {
    const container = renderPortal({ defaultRole: ROLES.PUBLIC_VIEWER });

    const opSelect = container.querySelector('#dhe-op-state');
    act(() => {
      opSelect.value = 'under_maintenance';
      opSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('1000 LPM PSA Medical Oxygen Generation Plant');

    // Timelines & version diffs tab
    clickButton(container, '2. Timelines & Update History');
    expect(container.textContent).toContain('series-status-mh-ct');
    expect(container.textContent).toContain('v1.0.0');
    expect(container.textContent).toContain('v1.1.0');

    // Public viewer blocked from running ingestion batch
    clickButton(container, '3. Ingestion & Source Health');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Facility Extract Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Permission boundary enforced');
  });

  it('runs ingestion for Editor role and redacts patient PII on public submission', () => {
    const container = renderPortal({ defaultRole: ROLES.EDITOR });

    clickButton(container, '3. Ingestion & Source Health');
    clickButton(container, 'Run Sample Facility Extract Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Superseded 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 1');

    clickButton(container, '4. Moderation & Public Submissions');
    const textarea = container.querySelector('#dhe-sub-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Patient: Meera Deshmukh UHID-77221 phone 9876543210 could not get scan.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('sensitive moderation hold');
    expect(container.textContent).not.toContain('Meera Deshmukh');
    expect(container.textContent).not.toContain('77221');
    expect(container.textContent).not.toContain('9876543210');

    // Reviewer/Editor can triage moderation queue
    clickButton(container, 'Transition → under_review');
    expect(container.textContent).toContain('Status: under_review');

    // Tab 5: Retention, correction/update workflows & public exports
    const modTab = container.querySelector('#dhe-tab-moderation');
    act(() => {
      modTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#dhe-tab-governance').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Retention, Correction & Update Workflows');
    expect(container.textContent).toContain('Export Public CSV (with Source & Disclaimer)');
    expect(container.textContent).toContain('Export Safe JSON Bundle');
  });
});
