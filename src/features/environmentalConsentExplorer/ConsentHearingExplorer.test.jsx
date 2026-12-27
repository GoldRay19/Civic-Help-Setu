// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
  vi.restoreAllMocks();
  root = null;
  container = null;
});

describe('ConsentHearingExplorer UI', () => {
  it('displays legal neutrality disclaimer, namesake disambiguation warning, provenance, OCR labels, and lifecycle badges', () => {
    expect(find('.ece-skip-link').getAttribute('href')).toBe('#ece-main-workspace');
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

  it('filters records by lifecycle status, document type, authority, location, and publication date', () => {
    setValue(find('#ece-lifecycle-filter'), 'superseded');
    expect(all('.ece-doc-card')).toHaveLength(1);
    expect(find('.ece-doc-card').textContent).toContain('Original Issued Version');

    setValue(find('#ece-lifecycle-filter'), '');
    setValue(find('#ece-type-filter'), 'compliance_report');
    expect(all('.ece-doc-card')).toHaveLength(1);
    expect(find('.ece-doc-card').textContent).toContain('OCR confidence 68%');

    setValue(find('#ece-type-filter'), '');
    setValue(find('#ece-date-from'), '2026-07-01');
    setValue(find('#ece-date-to'), '2026-12-31');
    expect(all('.ece-doc-card')).toHaveLength(2);

    const resetBtn = all('#ece-panel-records button').find((b) =>
      b.textContent.includes('Reset record filters'),
    );
    expect(resetBtn).toBeTruthy();
    act(() => resetBtn.click());
    expect(all('.ece-doc-card')).toHaveLength(6);
  });

  it('compares versions showing reordered pages, amended conditions, side-by-side toggle, plain-language summary, and downloads', () => {
    clickTab('compare');
    const summary = find('.ece-summary-card');
    expect(summary.textContent).toContain('Plain-language accessible summary');
    expect(summary.textContent).toContain('1 moved to a different page with identical text');
    expect(summary.textContent).toContain('2 both moved and edited');
    expect(summary.querySelectorAll('a[target="_blank"]').length).toBeGreaterThanOrEqual(2);

    const movedEditedBtn = all('.ece-chip').find((b) => b.textContent.startsWith('Moved & edited'));
    act(() => movedEditedBtn.click());
    expect(all('.ece-diff-card')).toHaveLength(2);
    expect(find('.ece-diff-list').textContent).toContain('p. 5');
    expect(find('.ece-diff-list').textContent).toContain('p. 3');

    const sideBySideBtn = all('.ece-chip').find((b) => b.textContent === 'Side-by-side');
    act(() => sideBySideBtn.click());
    expect(all('.ece-side-by-side')).toHaveLength(2);

    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test-summary');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const downloadBtn = all('.ece-summary-card button').find((b) =>
      b.textContent.includes('Download summary'),
    );
    act(() => downloadBtn.click());
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:test-summary');
    expect(find('.ece-summary-card [role="status"]').textContent).toContain('Downloaded');
  });

  it('jumps directly from a superseded record card to compare it with its newer version', () => {
    const compareNewerButtons = all('#ece-panel-records button').filter((b) =>
      b.textContent.includes('Compare with newer version'),
    );
    expect(compareNewerButtons.length).toBeGreaterThanOrEqual(1);
    act(() => compareNewerButtons[0].click());
    expect(find('#ece-tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(find('#ece-panel-compare').hidden).toBe(false);
  });

  it('supports keyboard tab navigation across workspace panels (ArrowRight, ArrowLeft, Home, End)', () => {
    const firstTab = find('#ece-tab-records');
    firstTab.focus();
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#ece-tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(find('#ece-panel-compare').hidden).toBe(false);

    act(() => {
      find('#ece-tab-compare').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(find('#ece-tab-custom').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#ece-tab-custom').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(find('#ece-tab-records').getAttribute('aria-selected')).toBe('true');
  });

  it('filters issue register, blocks PII entries, links optional response refs, and avoids browser storage', () => {
    clickTab('issues');
    expect(all('.ece-issue-card').length).toBeGreaterThanOrEqual(5);

    setValue(find('#ece-issue-search'), 'groundwater');
    expect(all('.ece-issue-card')).toHaveLength(1);
    expect(find('.ece-issue-card').textContent).toContain('ISS-001');

    // Attempt to submit personal phone/email -> must be blocked
    setValue(find('#ece-issue-search'), '');
    setValue(find('#ece-new-topic'), 'Dust control');
    setValue(find('#ece-new-summary'), 'Call me at 9876543210 or resident@example.org.');
    act(() => {
      find('.ece-form-card').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    expect(find('.ece-form-card [role="alert"]').textContent).toContain('privacy');

    // Valid redacted entry with optional linked response
    setValue(find('#ece-new-summary'), 'Request wheel-wash log publication schedule.');
    setValue(find('#ece-new-section'), 'COND-AIR');
    setValue(find('#ece-new-resp-doc'), 'doc-p1-consent-amend');
    setValue(find('#ece-new-resp-section'), 'COND-GRIEVANCE');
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

  it('flags missing annexures, broken/insecure links, validates pasted URLs, and blocks unsafe URLs', () => {
    clickTab('audits');
    const auditsText = find('#ece-panel-audits').textContent;
    expect(auditsText).toContain('Annexure III');
    expect(auditsText).toContain('Annexure V');
    expect(auditsText).toContain('Annexure VI');
    expect(auditsText).toContain('HTTP 404');
    expect(auditsText).toContain('Unreachable');
    expect(auditsText).toContain('Insecure HTTP');

    setValue(find('#ece-url-check-input'), 'javascript:alert(1)');
    expect(find('#ece-panel-audits [role="status"]').textContent).toContain('Blocked unsafe URL');

    setValue(find('#ece-project-select'), 'proj-kaveri-wtp-east');
    expect(find('a[href^="ftp:"]')).toBeNull();
    expect(find('a[href^="javascript:"]')).toBeNull();
    expect(find('#ece-panel-audits').textContent).toContain('Blocked unsafe URL');
    expect(find('#ece-panel-audits').textContent).toContain(
      'ftp://legacy.env-board.example/old-redirect',
    );
    expect(find('#ece-panel-audits').textContent).toContain('Annexure B');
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
