// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/environmental-consent-hearing-explorer';
import { MAX_CUSTOM_TEXT_LENGTH } from './compareEngine';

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

function clickTab(tabId) {
  act(() => {
    find(`#ece-tab-${tabId}`).click();
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Explorer } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Explorer />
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

describe('ConsentHearingExplorer UI', () => {
  it('displays legal neutrality disclaimer, namesake disambiguation warning, provenance, OCR labels, and lifecycle badges', () => {
    expect(find('.ece-callout--disclaimer').textContent).toContain(
      'never prove legal compliance or non-compliance',
    );
    expect(find('.ece-callout--namesake').textContent).toContain(
      'Similarly named projects kept separate',
    );
    const recordsText = find('#ece-panel-records').textContent;
    expect(recordsText).toContain('Draft');
    expect(recordsText).toContain('Final');
    expect(recordsText).toContain('Amended');
    expect(recordsText).toContain('Superseded');
    expect(recordsText).toContain('OCR confidence 74%');
    expect(recordsText).toContain('2026-04-02');
    expect(recordsText).toContain('2026-04-03 07:05:00 UTC');
    expect(recordsText).toContain('SPCB/CZ/PH-2026/104');
  });

  it('filters records by lifecycle status and document type', () => {
    setValue(find('#ece-lifecycle-filter'), 'superseded');
    expect(all('.ece-doc-card')).toHaveLength(1);
    expect(find('.ece-doc-card').textContent).toContain('Original Issued Version');

    setValue(find('#ece-lifecycle-filter'), '');
    setValue(find('#ece-type-filter'), 'compliance_report');
    expect(all('.ece-doc-card')).toHaveLength(1);
    expect(find('.ece-doc-card').textContent).toContain('OCR confidence 68%');
  });

  it('compares versions showing reordered pages, amended conditions, plain-language summary, and original links', () => {
    clickTab('compare');
    const summary = find('.ece-summary-card');
    expect(summary.textContent).toContain('Plain-language accessible summary');
    expect(summary.textContent).toContain('1 moved to a different page with identical text');
    expect(summary.textContent).toContain('2 both moved and edited');
    expect(summary.querySelectorAll('a[target="_blank"]').length).toBeGreaterThanOrEqual(2);

    // Filter to moved & edited
    const movedEditedBtn = all('.ece-chip').find((b) => b.textContent.startsWith('Moved & edited'));
    act(() => movedEditedBtn.click());
    expect(all('.ece-diff-card')).toHaveLength(2);
    expect(find('.ece-diff-list').textContent).toContain('p. 5');
    expect(find('.ece-diff-list').textContent).toContain('p. 3');
  });

  it('supports keyboard tab navigation across workspace panels', () => {
    const firstTab = find('#ece-tab-records');
    firstTab.focus();
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#ece-tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(find('#ece-panel-compare').hidden).toBe(false);
  });

  it('filters issue register, updates status, and adds a local in-memory entry without touching browser storage', () => {
    clickTab('issues');
    expect(all('.ece-issue-card').length).toBeGreaterThanOrEqual(5);

    setValue(find('#ece-issue-search'), 'groundwater');
    expect(all('.ece-issue-card')).toHaveLength(1);
    expect(find('.ece-issue-card').textContent).toContain('ISS-001');

    setValue(find('#ece-issue-search'), '');
    setValue(find('#ece-new-topic'), 'Dust control');
    setValue(find('#ece-new-summary'), 'Request wheel-wash log publication schedule.');
    setValue(find('#ece-new-section'), 'COND-AIR');
    act(() => {
      find('.ece-form-card').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    expect(find('.ece-form-card [role="status"]').textContent).toContain('Added ISS-');
    expect(find('#ece-panel-issues').textContent).toContain('Dust control');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('flags missing annexures, broken/insecure links, and blocks unsafe javascript: URLs from rendering as anchors', () => {
    clickTab('audits');
    const auditsText = find('#ece-panel-audits').textContent;
    expect(auditsText).toContain('Annexure III');
    expect(auditsText).toContain('Annexure V');
    expect(auditsText).toContain('Annexure VI');
    expect(auditsText).toContain('HTTP 404');
    expect(auditsText).toContain('Unreachable');
    expect(auditsText).toContain('Insecure HTTP');

    // Switch to Kaveri WTP project containing unsupported ftp:// legacy link
    setValue(find('#ece-project-select'), 'proj-kaveri-wtp-east');
    expect(find('a[href^="ftp:"]')).toBeNull();
    expect(find('a[href^="javascript:"]')).toBeNull();
    expect(find('#ece-panel-audits').textContent).toContain('Blocked unsafe URL');
    expect(find('#ece-panel-audits').textContent).toContain(
      'ftp://legacy.env-board.example/old-redirect',
    );
  });

  it('compares custom redacted extracts with OCR mode, rejects oversized input, clears cleanly, and labels every control', () => {
    expect(all('input, select, textarea').every((el) => el.labels && el.labels.length > 0)).toBe(
      true,
    );

    clickTab('custom');
    const textA = find('#ece-custom-text-a');
    const textB = find('#ece-custom-text-b');
    const compareBtn = all('#ece-panel-custom button').find(
      (b) => b.textContent === 'Compare extracts',
    );
    expect(compareBtn.disabled).toBe(true);

    setValue(textA, 'PAGE 1\nCondition C-1: Limit\nTSS limit 50 mg/L. See Annexure IX.');
    setValue(textB, 'PAGE 3\nCondition C-1: Limit\nTSS limit 3O mg/L.');
    act(() => find('#ece-custom-scan-b').click());
    act(() => compareBtn.click());

    const customPanel = find('#ece-panel-custom');
    expect(customPanel.textContent).toContain('Moved & edited');
    expect(customPanel.textContent).toContain('OCR uncertainty');
    expect(customPanel.textContent).toContain('Annexure IX');

    setValue(textA, 'a'.repeat(MAX_CUSTOM_TEXT_LENGTH + 1));
    expect(find('#ece-panel-custom [role="alert"]')).toBeTruthy();
    expect(compareBtn.disabled).toBe(true);

    const clearBtn = all('#ece-panel-custom button').find((b) => b.textContent === 'Clear extracts');
    act(() => clearBtn.click());
    expect(textA.value).toBe('');
    expect(textB.value).toBe('');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
