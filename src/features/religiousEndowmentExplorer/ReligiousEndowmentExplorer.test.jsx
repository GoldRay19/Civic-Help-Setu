// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/religious-endowment-asset-lease-explorer.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function setFieldValue(el, value) {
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

function clickTab(id) {
  act(() => {
    find(`#ree-tab-${id}`).click();
  });
}

beforeEach(async () => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Explorer } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Explorer />
      </MemoryRouter>
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('ReligiousEndowmentExplorer integration (#6221)', () => {
  it('completes main discovery journey: metadata, separation, filtering, and empty-state reset', () => {
    expect(find('h1').textContent).toMatch(/Religious Endowment Asset Lease Notice/i);
    expect(container.textContent).toContain('Illustrative Reference Data Notice');
    expect(container.textContent).toContain('Strict Separation: Asset Leases vs. Beneficiary Services');
    expect(container.textContent).toContain('PTR-PUN-COM-042');
    expect(container.textContent).toContain('Missing Attachment Flag');

    setFieldValue(find('#ree-jurisdiction-filter'), 'Tamil Nadu');
    expect(all('#ree-panel-notices article.ree-card')).toHaveLength(1);
    expect(find('#ree-panel-notices').textContent).toContain('Withdrawn Tender');

    // Empty state + reset recovery
    setFieldValue(find('#ree-search'), 'NO-SUCH-PARCEL-999');
    expect(container.textContent).toContain('No matching notices found');
    act(() => {
      const resetBtn = all('#ree-panel-notices button').find((b) =>
        b.textContent.includes('Reset all filters')
      );
      resetBtn.click();
    });
    expect(all('#ree-panel-notices article.ree-card')).toHaveLength(5);
  });

  it('supports keyboard tab navigation across all sections and compares revised notice versions', () => {
    const noticesTab = find('#ree-tab-notices');
    act(() => {
      noticesTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#ree-tab-services').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Annadanam Public Dining Hall');
    expect(container.textContent).toContain('Not Documented in Source');

    act(() => {
      find('#ree-tab-services').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#ree-tab-compare').getAttribute('aria-selected')).toBe('true');
    setFieldValue(find('#ree-compare-record'), 'END-MH-PUN-2026-014');
    setFieldValue(find('#ree-from-version'), 'v1');
    setFieldValue(find('#ree-to-version'), 'v3');
    expect(find('#ree-panel-compare').textContent).toContain('Effective-date shift: 32 day(s)');
    expect(find('#ree-panel-compare').textContent).toContain('Revised');

    // Jump to end with End key
    act(() => {
      find('#ree-tab-compare').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(find('#ree-tab-glossary').getAttribute('aria-selected')).toBe('true');
    setFieldValue(find('#ree-glossary-search'), 'Earnest Money');
    expect(all('#ree-panel-glossary article.ree-card')).toHaveLength(1);
  });

  it('redacts sensitive PII and site-security text when saving local query/objection drafts', () => {
    clickTab('objections');
    setFieldValue(find('#ree-draft-topic'), 'Deadline query 9876543210');
    setFieldValue(find('#ree-draft-note'), 'Aadhaar 1234 5678 9012 and CCTV blind spot.');
    expect(find('#ree-panel-objections').textContent).toContain('Privacy / Site-Security Guard Triggered');

    act(() => {
      find('#ree-panel-objections form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).not.toContain('9876543210');
    expect(savedRaw).not.toContain('1234 5678 9012');
    expect(savedRaw).toContain('[REDACTED-PHONE]');
    expect(savedRaw).toContain('[REDACTED-AADHAAR]');
    expect(savedRaw).toContain('[REDACTED-SITE-SECURITY]');
  });

  it('handles loading, error, and unavailable-source retrieval states with recovery retry', () => {
    const findStateButton = (label) =>
      all('.ree-sim-bar button').find((b) => b.textContent.trim() === label);

    act(() => findStateButton('Loading').click());
    expect(container.textContent).toContain('Loading officially disclosed notices');

    act(() => findStateButton('Error').click());
    expect(container.textContent).toContain('Unable to retrieve endowment notice records');

    act(() => {
      const retry = all('button').find((b) => b.textContent.includes('Retry retrieval'));
      retry.click();
    });
    expect(all('#ree-panel-notices article.ree-card')).toHaveLength(5);

    act(() => findStateButton('Unavailable Source').click());
    expect(container.textContent).toContain('Official source temporarily unavailable');

    act(() => {
      const recover = all('button').find((b) => b.textContent.includes('Return to verified local snapshot'));
      recover.click();
    });
    expect(all('#ree-panel-notices article.ree-card')).toHaveLength(5);
  });

  it('switches language summaries showing human review status and inspects provenance queue', () => {
    setFieldValue(find('#ree-lang-select'), 'mr');
    expect(container.textContent).toContain('Machine Draft — Pending Human Review');

    clickTab('editorial');
    expect(find('#ree-panel-editorial').textContent).toContain('Editorial Review Queue');
    expect(find('#ree-panel-editorial').textContent).toContain('Field Provenance Log');
    expect(find('#ree-panel-editorial').textContent).toContain('missing attachment');
    expect(find('#ree-panel-editorial').textContent).toContain('source conflict');
  });
});
