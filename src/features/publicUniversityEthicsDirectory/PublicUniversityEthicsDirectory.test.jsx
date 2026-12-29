// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import PublicUniversityEthicsDirectory from './PublicUniversityEthicsDirectory.jsx';
import { createInitialEthicsDataset } from './dataset.js';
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

function renderDirectory(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <PublicUniversityEthicsDirectory
          initialDataset={createInitialEthicsDataset()}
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

describe('PublicUniversityEthicsDirectory UI & accessibility (#5612)', () => {
  it('renders single H1, visible stale/missing/conflict alerts, zero initial storage writes, accessible table, and low-bandwidth mode', () => {
    window.localStorage.clear();
    const container = renderDirectory();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    expect(container.textContent).toContain('Civic Help Setu does NOT approve research');
    expect(container.textContent).toContain('Conflicting Official Notices');
    expect(container.textContent).toContain('Stale Data Visible');
    expect(container.textContent).toContain('Unavailable or Missing Provenance');

    const table = container.querySelector('table.ure-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);

    clickButton(container, 'Inspect provenance');
    expect(container.textContent).toContain('sha256:');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.ure-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Low-Bandwidth Committee Brief');
  });

  it('filters committees, inspects timelines & version diffs, and blocks public viewers from ingestion', () => {
    const container = renderDirectory({ defaultRole: ROLES.PUBLIC_VIEWER });

    const typeSelect = container.querySelector('#ure-ctype');
    act(() => {
      typeSelect.value = 'irb_social_behavioral';
      typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('DU-IRB-SSH');
    expect(container.textContent).toContain('irb-desk@du.ac.in');

    clickButton(container, '2. Meeting Notices & Update History');
    expect(container.textContent).toContain('series-status-bhu-ibsc');
    expect(container.textContent).toContain('v1.0.0 → v1.1.0');

    clickButton(container, '3. Ingestion & Source Health');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample University Circular Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Permission boundary enforced');
  });

  it('enforces RBAC for ingestion and moderation, redacts participant/protocol inputs, and exports safe bundles', () => {
    const container = renderDirectory({ defaultRole: ROLES.EDITOR });

    clickButton(container, '3. Ingestion & Source Health');
    clickButton(container, 'Run Sample University Circular Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Superseded 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 2');

    clickButton(container, '4. Moderation & Public Submissions');
    const textarea = container.querySelector('#ure-sub-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Participant: Rohan Kulkarni MRN-77221 phone 9876543210 submitted confidential protocol: Phase 3 note.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('sensitive moderation hold');
    expect(container.textContent).not.toContain('Rohan Kulkarni');
    expect(container.textContent).not.toContain('77221');
    expect(container.textContent).not.toContain('9876543210');

    clickButton(container, 'Transition → under_review');
    expect(container.textContent).toContain('Moderation Audit Trail (1)');

    const modTab = container.querySelector('#ure-tab-moderation');
    act(() => {
      modTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#ure-tab-governance').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Retention, Correction & Update Workflows');

    clickButton(container, 'Export Safe JSON Bundle');
    expect(container.querySelector('pre.ure-pre').textContent).toContain('Civic Help Setu does NOT approve research');
  });
});
