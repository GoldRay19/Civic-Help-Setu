// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PublicSchoolRepairTraceabilityPortal from './PublicSchoolRepairTraceabilityPortal.jsx';
import { createInitialTraceabilityDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { clearWorkspaceOverlay } from './storage.js';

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
        <PublicSchoolRepairTraceabilityPortal
          initialDataset={createInitialTraceabilityDataset()}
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

describe('PublicSchoolRepairTraceabilityPortal UI (#5601)', () => {
  it('displays explicit conflict, unavailable, and stale states, verifiable claims, and low-bandwidth toggle', () => {
    const container = renderPortal();
    expect(container.textContent).toContain('Data Conflict Detected');
    expect(container.textContent).toContain('Source Unavailable');
    expect(container.textContent).toContain('Stale Data (>90 days)');
    expect(container.textContent).toContain('[ESTIMATE — DERIVED]');

    // Inspect source proof button for a material claim
    clickButton(container, 'Inspect source & verification');
    expect(container.textContent).toContain('SHA-256 Digest:');
    expect(container.textContent).toContain('https://education.maharashtra.gov.in/');

    // Toggle low-bandwidth mode
    clickButton(container, 'Low-Bandwidth View: OFF');
    expect(container.querySelector('.psrt-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Compact Low-Bandwidth Disclosure Digest');
  });

  it('shows immutable version diffs and runs portal extract ingestion batch for Editor role', () => {
    const container = renderPortal({ defaultRole: ROLES.EDITOR });

    clickButton(container, '2. Version History & Diffs');
    expect(container.textContent).toContain('series-work-mh-wagholi-roof');
    expect(container.textContent).toContain('1850000');
    expect(container.textContent).toContain('2140000');

    clickButton(container, '3. Source Health & Ingestion');
    clickButton(container, 'Run Sample Portal Extract Ingestion Batch');
    expect(container.textContent).toContain('Accepted 1');
    expect(container.textContent).toContain('Duplicates Skipped 1');
    expect(container.textContent).toContain('Rejected 1');
  });

  it('redacts child and staff personal details on community observation submission', () => {
    const container = renderPortal({ defaultRole: ROLES.REVIEWER });
    clickButton(container, '4. Editorial & Community');

    const textarea = container.querySelector('#psrt-obs-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(
        textarea,
        'Student: Rohan Deshmukh and Headmaster: Mr. Prakash Rao phone 9876543210 inspected roof.',
      );
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Observation queued under sensitive hold');
    expect(container.textContent).not.toContain('Rohan Deshmukh');
    expect(container.textContent).not.toContain('Prakash Rao');
    expect(container.textContent).not.toContain('9876543210');
  });

  it('filters schools by financial year and source health state', () => {
    const container = renderPortal();
    const fySelect = container.querySelector('#psrt-fy');
    act(() => {
      fySelect.value = '2026-27';
      fySelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Schools (1)');
    expect(container.textContent).toContain('Government Nodal High School, Athagarh Block');
  });
});
