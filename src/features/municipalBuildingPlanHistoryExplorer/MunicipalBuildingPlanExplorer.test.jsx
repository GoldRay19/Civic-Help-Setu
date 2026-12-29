// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import MunicipalBuildingPlanExplorer from './MunicipalBuildingPlanExplorer.jsx';
import { createInitialBuildingPlanDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { STORAGE_KEY, clearExplorerOverlay } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearExplorerOverlay();
  window.localStorage.clear();
});

function renderExplorer(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <MunicipalBuildingPlanExplorer
          initialDataset={createInitialBuildingPlanDataset()}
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

describe('MunicipalBuildingPlanExplorer UI & LearnRoutes integration (#5611)', () => {
  it('renders single H1, superseded notices, provenance inspector, version diff, and performs zero initial localStorage writes', () => {
    const container = renderExplorer();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toContain('PMC/BP/2024/0184');
    expect(container.textContent).toContain('Superseded by PMC/BP/2025/R1-0184');
    expect(container.textContent).toContain('Publication Restricted (Summary Metadata Only)');
    expect(container.textContent).toContain(
      'NO automatic approval, certification, payment processing, or legal determination',
    );
    expect(container.querySelector('table caption')).not.toBeNull();

    clickButton(container, 'Inspect provenance & checksum');
    expect(container.textContent).toContain('SHA-256 Checksum:');
    expect(container.textContent).toContain('https://pmc.gov.in/');

    clickButton(container, 'Compare v1.0.0 → v1.1.0');
    expect(container.textContent).toContain('Archived Prior Snapshot:');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.mbpe-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Compact Low-Bandwidth Disclosure Digest');
  });

  it('surfaces conflicting, unavailable, and stale states when filtering', () => {
    const container = renderExplorer();
    const healthSelect = container.querySelector('#mbpe-filter-health');

    act(() => {
      healthSelect.value = 'conflicting';
      healthSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Data Conflict Detected (Displayed Side-by-Side)');
    expect(container.textContent).toContain('BBMP/TP/2025/R1-0412');
    expect(container.textContent).toContain('BBMP/TP/WZ/2025/0412');

    act(() => {
      healthSelect.value = 'unavailable';
      healthSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Source Unavailable / Missing Notice');

    act(() => {
      healthSelect.value = 'stale';
      healthSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Stale Data / Expired Effective Period');
  });

  it('supports keyboard tab navigation and enforces RBAC permission boundaries & sensitive submission holds', () => {
    const container = renderExplorer({ defaultRole: ROLES.PUBLIC_VIEWER });

    const firstTab = container.querySelector('#mbpe-tab-explorer');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#mbpe-panel-revisions')).not.toBeNull();

    clickButton(container, '3. Source Health & Ingestion');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Municipal Portal Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);

    clickButton(container, '4. Moderation & Public Notes');
    expect(container.textContent).toContain('cannot inspect the moderation queue');

    const textarea = container.querySelector('#mbpe-sub-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(textarea, 'Owner: Shri Suresh Kulkarni phone 9876543210 missing board copy.');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('sensitive redaction hold');
    expect(container.textContent).not.toContain('Suresh Kulkarni');
    expect(container.textContent).not.toContain('9876543210');

    // Switch role to Editor -> ingestion & moderation queue unlocked
    const roleSelect = container.querySelector('#mbpe-role-select');
    act(() => {
      roleSelect.value = ROLES.EDITOR;
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Confirm Redaction & Verify');

    clickButton(container, '3. Source Health & Ingestion');
    const unlockedIngest = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Municipal Portal Ingestion Batch'),
    );
    expect(unlockedIngest.disabled).toBe(false);
    act(() => {
      unlockedIngest.click();
    });
    expect(container.textContent).toContain('Archived Updates: 1');
    expect(container.textContent).toContain('Skipped Duplicates: 1');
  });

  it('auto-discovers and renders through LearnRoutes at /learn/municipal-building-plan-approval-notice-explorer', async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/learn/municipal-building-plan-approval-notice-explorer']}>
          <Routes>
            <Route path="/learn/*" element={<LearnRoutes />} />
          </Routes>
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(host.querySelector('h1')?.textContent).toContain(
      'Public Municipal Building Plan Approval Notice',
    );
  });
});
