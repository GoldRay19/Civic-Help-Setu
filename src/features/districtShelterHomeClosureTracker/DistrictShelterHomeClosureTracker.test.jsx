// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import DistrictShelterHomeClosureTracker from './DistrictShelterHomeClosureTracker.jsx';
import { createInitialShelterClosureDataset } from './dataset.js';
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

function renderTracker(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <DistrictShelterHomeClosureTracker
          initialDataset={createInitialShelterClosureDataset()}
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

describe('DistrictShelterHomeClosureTracker UI & accessibility (#5614)', () => {
  it('renders single H1, visible stale/missing/conflict banners, zero initial storage writes, accessible table, and low-bandwidth mode', () => {
    window.localStorage.clear();
    const container = renderTracker();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    expect(container.textContent).toContain(
      'Civic Help Setu does NOT independently certify facility safety',
    );
    expect(container.textContent).toContain('Conflicting Official Records');
    expect(container.textContent).toContain('Stale Data Visible');
    expect(container.textContent).toContain('Unavailable or Missing Provenance');

    const table = container.querySelector('table.dsh-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);

    clickButton(container, 'Inspect provenance');
    expect(container.textContent).toContain('sha256:');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.dsh-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Low-Bandwidth Closure Brief');
  });

  it('filters recommendations, inspects timelines & version diffs, and blocks public viewers from ingestion', () => {
    const container = renderTracker({ defaultRole: ROLES.PUBLIC_VIEWER });

    const categorySelect = container.querySelector('#dsh-hcat');
    act(() => {
      categorySelect.value = 'womens_shelter_home';
      categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('REC-MH-PUN-2026-04');
    expect(container.textContent).toContain('2026-12-02');

    clickButton(container, '2. Inspection & Action Timelines');
    expect(container.textContent).toContain('series-status-dl-nw-fire');
    expect(container.textContent).toContain('v1.0.0 → v1.1.0');

    clickButton(container, '3. Ingestion & Source Health');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Follow-Up Inspection Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Permission boundary enforced');
  });

  it('enforces RBAC for ingestion and moderation, redacts resident identities, and exports safe bundles', () => {
    const container = renderTracker({ defaultRole: ROLES.EDITOR });

    clickButton(container, '3. Ingestion & Source Health');
    clickButton(container, 'Run Sample Follow-Up Inspection Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Superseded 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 2');

    clickButton(container, '4. Moderation & Public Submissions');
    const textarea = container.querySelector('#dsh-sub-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Resident: Meena Verma INMATE-9911 phone 9876543210 reported broken follow-up link.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('sensitive moderation hold');
    expect(container.textContent).not.toContain('Meena Verma');
    expect(container.textContent).not.toContain('9911');
    expect(container.textContent).not.toContain('9876543210');

    clickButton(container, 'Transition → under_review');
    expect(container.textContent).toContain('Moderation Audit Trail (1)');

    const modTab = container.querySelector('#dsh-tab-moderation');
    act(() => {
      modTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#dsh-tab-governance').getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(container.textContent).toContain('Retention, Correction & Update Workflows');

    clickButton(container, 'Export Safe JSON Bundle');
    expect(container.querySelector('pre.dsh-pre').textContent).toContain(
      'Civic Help Setu does NOT independently certify facility safety',
    );
  });
});
