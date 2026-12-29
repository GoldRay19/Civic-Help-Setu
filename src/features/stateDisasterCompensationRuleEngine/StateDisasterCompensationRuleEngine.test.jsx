// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import StateDisasterCompensationRuleEngine from './StateDisasterCompensationRuleEngine.jsx';
import { createInitialDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { STORAGE_KEY, clearOverlay } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearOverlay();
});

function renderEngine(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <StateDisasterCompensationRuleEngine initialDataset={createInitialDataset()} {...props} />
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

describe('StateDisasterCompensationRuleEngine UI & accessibility (#5625)', () => {
  it('renders single H1, explicit conflict/stale/unavailable banners, zero initial storage writes, accessible table, and low-bandwidth toggle', () => {
    window.localStorage.clear();
    const container = renderEngine();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(container.textContent).toContain('does NOT determine individual entitlement');
    expect(container.textContent).toContain('Conflicting Official Orders Visible');
    expect(container.textContent).toContain('Stale Data Visible');
    expect(container.textContent).toContain('Unavailable (1) or Missing Provenance (1)');

    const table = container.querySelector('table.sdcre-table');
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);

    clickButton(container, 'Inspect provenance');
    expect(container.textContent).toContain('sha256:');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.sdcre-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Low-Bandwidth Rule Brief Active');
  });

  it('filters by as-of date, compares versions & jurisdiction appeal routes, and blocks public viewers from ingestion', () => {
    const container = renderEngine({ defaultRole: ROLES.PUBLIC_VIEWER });

    const asOfInput = container.querySelector('#sdcre-filter-asof');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(asOfInput, '2020-06-01');
      asOfInput.dispatchEvent(new Event('input', { bubbles: true }));
      asOfInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('historical snapshot');

    clickButton(container, '2. Compare Versions & Appeals');
    expect(container.textContent).toContain('v1.0.0 → v2.1.0');
    expect(container.textContent).toContain('MHA-RR-2024-Window');

    clickButton(container, 'Compare Jurisdiction Appeal Routes');
    expect(container.textContent).toContain('Tahsildar / Block Relief Verification Desk');
    expect(container.textContent).toContain('Sub-Divisional Magistrate (SDM)');

    clickButton(container, '3. Ingestion & Source Health');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Official Order Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Permission boundary enforced');
  });

  it('allows editors to run ingestion, auto-redacts sensitive user observations, and previews exports cleanly', () => {
    const container = renderEngine({ defaultRole: ROLES.REGISTRY_EDITOR });

    clickButton(container, '3. Ingestion & Source Health');
    clickButton(container, 'Run Sample Official Order Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Superseded 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 3');

    clickButton(container, '4. Editorial Review & Observations');
    const textarea = container.querySelector('#sdcre-obs-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Claimant: Anil Verma Aadhaar 1234 5678 9012 phone 9876543210 noted outdated appeal sheet.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('Sensitive pattern detected');

    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Held (Sensitive Redacted)');
    expect(container.textContent).toContain('[REDACTED:aadhaar]');

    clickButton(container, '5. Evidence Bundle Export');
    expect(container.textContent).toContain('Layers included: official, derived');
    const checkbox = container.querySelector('#sdcre-panel-export input[type="checkbox"]');
    act(() => {
      checkbox.click();
    });
    expect(container.textContent).toContain('Layers included: official, derived, user_observation');
  });
});
