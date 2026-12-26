// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/public-market-trader-licence-workspace.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickButtonMatching(text) {
  const btn = all('button').find((b) => b.textContent.includes(text));
  if (!btn) throw new Error(`Button containing "${text}" not found`);
  act(() => {
    btn.click();
  });
  return btn;
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: WorkspacePage } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <WorkspacePage referenceDate="2026-12-26" />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('MarketTraderLicenceWorkspace UI (#5509)', () => {
  it('renders non-official disclaimer, separate versioned authority, mid-year split, and fee distinction guide', () => {
    expect(find('[data-testid="non-official-assessment-banner"]').textContent).toContain(
      'NEVER an official municipal assessment',
    );
    expect(find('[data-testid="authority-version-strip"]').textContent).toContain('MCD-MKT-2025.2');
    expect(find('[data-testid="midyear-split-box"]').textContent).toContain(
      'Mid-Year Revised',
    );
    expect(find('[data-testid="conflicting-circulars-panel"]').textContent).toContain(
      'MCD/ZONE-SP/2025/MKT-119',
    );

    const guideText = find('[data-testid="fee-distinction-guide"]').textContent;
    expect(guideText).toContain('Licence Renewal Fee');
    expect(guideText).toContain('Category / Scope Change Fee');
    expect(guideText).toContain('Late Renewal Penalty / Surcharge');
    expect(guideText).toContain('Prior-Period Arrears');
  });

  it('switches authorities and loads category dispute with missing schedule pages', () => {
    clickButtonMatching('Category Dispute & Missing Schedule Pages (BMC Mumbai)');
    expect(find('[data-testid="authority-version-strip"]').textContent).toContain('BMC-LIC-2025.1');
    expect(find('[data-testid="missing-schedule-alerts"]').textContent).toContain('Page 4');
    expect(find('[data-testid="category-comparison-table"]').textContent).toContain(
      'Cannot compute (missing page)',
    );
  });

  it('captures partial payments, objections, documents, and redacts personal, bank, and tax IDs in export preview', () => {
    clickButtonMatching('Partial Payments & Uncredited Challan Arrears Dispute (LMC Lucknow)');
    clickButtonMatching('Notice, Receipts & Objections');

    expect(find('[data-testid="privacy-risk-alert"]').textContent).toContain(
      'automatically redacted in all exports',
    );

    // Add another partial payment receipt
    setValue(find('#pmtl-rcpt-ref'), 'LMC/CH/2025/7777');
    setValue(find('#pmtl-rcpt-date'), '2025-06-15');
    setValue(find('#pmtl-rcpt-amount'), '300');
    setValue(find('#pmtl-rcpt-notes'), 'Paid by Asha Tiwari GSTIN 09ABCDE1234F1Z2');
    clickButtonMatching('Add payment receipt');

    // Add objection correspondence
    setValue(find('#pmtl-corr-ref'), 'LMC/DIARY/999');
    setValue(find('#pmtl-corr-summary'), 'Submitted reconciliation ledger copy.');
    clickButtonMatching('Add correspondence entry');

    // Switch to Reconciliation tab
    clickButtonMatching('Assessment Review & Reconciliation');
    expect(find('[data-testid="comparison-disclaimer"]').textContent).toContain(
      'not an official assessment',
    );
    expect(find('[data-testid="metric-total-paid"]').textContent).toContain('1,900');
    expect(find('[data-testid="discrepancy-flags"]').textContent).toContain(
      'Uncredited Partial Payment',
    );

    // Switch to Document Index & Chronology tab
    clickButtonMatching('Document Index & Chronology');
    setValue(find('#pmtl-doc-title'), 'Treasury Passbook Extract');
    setValue(find('#pmtl-doc-ref'), 'TR/2025/10');
    clickButtonMatching('Add document to index');

    expect(find('[data-testid="document-index-table"]').textContent).toContain(
      'Treasury Passbook Extract',
    );
    expect(find('[data-testid="followup-chronology"]').textContent).toContain('2025-06-15');

    // Switch to Official Channels & Redacted Exports tab
    clickButtonMatching('Official Channels & Redacted Exports');
    const channelsText = find('[data-testid="verified-channels-list"]').textContent;
    expect(channelsText).toContain('https://lmc.up.nic.in/');
    expect(channelsText).toContain('https://jansunwai.up.nic.in/');

    const exportText = find('[data-testid="export-preview"]').textContent;
    expect(exportText).not.toContain('Asha Tiwari');
    expect(exportText).not.toContain('ABCDE9876K');
    expect(exportText).not.toContain('09ABCDE1234F1Z2');
    expect(exportText).not.toContain('998877665544');
    expect(exportText).toContain('[REDACTED-TRADER-NAME]');
  });

  it('supports late renewal scenario, keyboard tab navigation, and clearing browser storage', () => {
    clickButtonMatching('Late Renewal Penalty & Circular Conflict (BBMP Bengaluru)');
    expect(find('[data-testid="authority-version-strip"]').textContent).toContain('BBMP-TRD-2025.3');
    expect(find('[data-testid="conflicting-circulars-panel"]').textContent).toContain(
      'BBMP/ZREV/2025/89',
    );

    const firstTab = find('#pmtl-tab-schedules');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#pmtl-tab-evidence').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#pmtl-tab-evidence').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(find('#pmtl-tab-channels').getAttribute('aria-selected')).toBe('true');

    clickButtonMatching('Clear Local Browser Data');
    expect(find('[role="status"]').textContent).toContain('Cleared local workspace storage');
    expect(find('[data-testid="authority-version-strip"]').textContent).toContain('MCD-MKT-2025.2');
  });
});
