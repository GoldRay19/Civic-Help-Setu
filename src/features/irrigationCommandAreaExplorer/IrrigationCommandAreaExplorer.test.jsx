// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import IrrigationCommandAreaExplorer from './IrrigationCommandAreaExplorer.jsx';
import { createInitialIrrigationDataset } from './dataset.js';
import { ROLES } from './privacy.js';
import { clearExplorerOverlay } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearExplorerOverlay();
});

function renderExplorer(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <IrrigationCommandAreaExplorer
          initialDataset={createInitialIrrigationDataset()}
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

describe('IrrigationCommandAreaExplorer UI (#5610)', () => {
  it('renders map source/scale, uncertain parcel referral, provenance inspector, and low-bandwidth toggle', () => {
    const container = renderExplorer();

    expect(container.textContent).toContain('1:25,000');
    expect(container.textContent).toContain('Maharashtra WRD Command Area GIS Atlas');
    expect(container.textContent).toContain('Uncertain Parcel-Level Applicability');
    expect(container.textContent).toContain('NO automatic approval, certification, payment processing, or legal determination');

    clickButton(container, 'Inspect provenance & checksum');
    expect(container.textContent).toContain('SHA-256 Checksum:');
    expect(container.textContent).toContain('https://wrd.maharashtra.gov.in/');

    clickButton(container, 'Low-Bandwidth Mode: OFF');
    expect(container.querySelector('.ica-low-bandwidth')).not.toBeNull();
    expect(container.textContent).toContain('Compact Low-Bandwidth Disclosure Digest');
  });

  it('surfaces conflicting, unavailable, and stale states when filtering or inspecting projects', () => {
    const container = renderExplorer();

    const healthSelect = container.querySelector('#ica-filter-health');
    act(() => {
      healthSelect.value = 'conflicting';
      healthSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('Data Conflict Detected (Displayed Side-by-Side)');
    expect(container.textContent).toContain('6450');
    expect(container.textContent).toContain('5980');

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

  it('supports keyboard tabs, version diffs, and enforces role permission boundaries', () => {
    const container = renderExplorer({ defaultRole: ROLES.PUBLIC_VIEWER });

    // Public viewer blocked from running ingestion or inspecting moderation queue
    clickButton(container, '3. Source Health & Ingestion');
    const ingestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Run Sample Portal Extract Ingestion Batch'),
    );
    expect(ingestBtn.disabled).toBe(true);

    clickButton(container, '4. Moderation & Public Notes');
    expect(container.textContent).toContain('cannot inspect the moderation queue');

    // Submit sensitive public notice -> automatically redacted & held_sensitive
    const textarea = container.querySelector('#ica-sub-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(textarea, 'Farmer: Shri Ramesh Naik phone 9876543210 missing roster copy.');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('sensitive redaction hold');
    expect(container.textContent).not.toContain('Ramesh Naik');
    expect(container.textContent).not.toContain('9876543210');

    // Switch role to Editor and run ingestion + inspect version diffs
    const roleSelect = container.querySelector('#ica-role-select');
    act(() => {
      roleSelect.value = ROLES.EDITOR;
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    clickButton(container, '3. Source Health & Ingestion');
    clickButton(container, 'Run Sample Portal Extract Ingestion Batch');
    expect(container.textContent).toContain('Accepted 0, Superseded 1, Duplicates Skipped 1, Rejected 1');

    clickButton(container, '2. Periods, Timeline & Versions');
    expect(container.textContent).toContain('v1.0.0 → v2.0.0');

    // Keyboard tab navigation (ArrowRight moves to Tab 3, End moves to Tab 5)
    const tab2 = container.querySelector('#ica-tab-timeline');
    act(() => {
      tab2.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(container.querySelector('#ica-panel-workflows')).not.toBeNull();

    // Public exports preserve source references & disclaimers
    clickButton(container, 'Export Safe JSON Bundle');
    expect(container.textContent).toContain('NO automatic approval');
    expect(container.textContent).toContain('https://wrd.maharashtra.gov.in/');

    clickButton(container, 'Export Formula-Safe CSV');
    expect(container.textContent).toContain('# Disclaimer:');
    expect(container.textContent).toContain('# Parcel Referral:');
  });
});
