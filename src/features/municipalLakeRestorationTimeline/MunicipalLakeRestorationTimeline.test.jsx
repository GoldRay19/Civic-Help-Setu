// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MunicipalLakeRestorationTimeline from './MunicipalLakeRestorationTimeline.jsx';
import { createInitialLakeDataset } from './dataset.js';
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
  vi.restoreAllMocks();
  clearWorkspaceOverlay();
});

function renderTimeline(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <MunicipalLakeRestorationTimeline
          initialDataset={createInitialLakeDataset()}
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

describe('MunicipalLakeRestorationTimeline UI & accessibility (#5626)', () => {
  it('renders single H1, explicit alerts, zero initial storage writes, accessible table, provenance expand, and low-bandwidth mode', () => {
    window.localStorage.clear();
    const container = renderTimeline();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.textContent).toContain('does NOT independently certify ecological recovery');
    expect(container.textContent).toContain('Conflicting Official Records');
    expect(container.textContent).toContain('Stale Data Visible');
    expect(container.textContent).toContain('Unavailable or Missing Provenance');

    const table = container.querySelector('table.mlr-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);

    clickButton(container, 'Inspect provenance');
    expect(container.textContent).toContain('sha256:');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.mlr-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Low-Bandwidth Lake Brief');
  });

  it('filters timeline, views comparison & version diffs, and blocks public viewers from ingestion', () => {
    const container = renderTimeline({ defaultRole: ROLES.PUBLIC_VIEWER });

    const stateSelect = container.querySelector('#mlr-state');
    act(() => {
      stateSelect.value = 'MH';
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Pashan Lake');
    expect(container.textContent).not.toContain('Velachery Retention Pond');

    clickButton(container, '2. Comparisons & Version Diffs');
    expect(container.textContent).toContain('v1.0.0 → v1.1.0');
    expect(container.textContent).toContain('CONFLICT');

    clickButton(container, '3. Ingestion & Source Health');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Lake Source Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Permission boundary enforced');
  });

  it('runs editor ingestion, segregates/redacts user observations, transitions editorial review, and exports safe evidence bundle', () => {
    const container = renderTimeline({ defaultRole: ROLES.EDITOR });

    clickButton(container, '3. Ingestion & Source Health');
    clickButton(container, 'Run Sample Lake Source Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Superseded 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 2');

    clickButton(container, '4. Observations & Editorial Review');
    const textarea = container.querySelector('#mlr-obs-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Reporter: Kiran Deshmukh phone 9876543210 email kiran@example.org saw gate closed.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('sensitive moderation hold');
    expect(container.textContent).not.toContain('Kiran Deshmukh');
    expect(container.textContent).not.toContain('9876543210');
    expect(container.textContent).not.toContain('kiran@example.org');

    clickButton(container, 'Transition → under_review');
    expect(container.textContent).toContain('Editorial Audit Trail (1)');

    const reviewTab = container.querySelector('#mlr-tab-review');
    act(() => {
      reviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#mlr-tab-exports').getAttribute('aria-selected')).toBe('true');

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-evidence');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    clickButton(container, 'Export Safe JSON Evidence Bundle');
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(container.querySelector('pre.mlr-pre').textContent).toContain(
      'does NOT independently certify ecological recovery',
    );
  });
});
