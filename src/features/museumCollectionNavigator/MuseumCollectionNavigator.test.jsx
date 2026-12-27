// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MuseumCollectionNavigator from './MuseumCollectionNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);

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
    find(`#tab-${id}`).click();
  });
}

function mount(props = {}) {
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <MuseumCollectionNavigator {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  root = null;
  container = null;
});

describe('MuseumCollectionNavigator integration journey (#6213)', () => {
  it('supports filtering, superseded & suspension visibility, policy comparison, checklist, acknowledgement tracking, correction draft, and printable sheet', () => {
    mount({ asOfDate: '2026-12-27' });

    // Explore tab shows superseded history, stale warning, suspension check, and explicit provenance
    expect(container.textContent).toContain('National Museum, New Delhi');
    expect(container.textContent).toContain('Superseded record history');
    expect(container.textContent).toContain('Temporary access suspension check');
    expect(container.textContent).toContain('Effective date');
    expect(container.textContent).toContain('Publication date');
    expect(container.textContent).toContain('Last verified');

    // Filter to State jurisdiction
    setFieldValue(find('#mcn-jurisdiction'), 'state');
    expect(container.textContent).toContain('Government Museum, Chennai');
    expect(container.textContent).not.toContain('National Museum, New Delhi');

    // Keyboard tab navigation (ArrowRight moves Explore -> Compare)
    act(() => {
      find('#tab-explore').focus();
      find('#tab-explore').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(find('#tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('policy difference(s) found');

    // Checklist tab
    clickTab('checklist');
    setFieldValue(find('#mcn-req-inst'), 'national-archives-india');
    setFieldValue(find('#mcn-req-type'), 'reproduction_permission');
    setFieldValue(find('#mcn-item-id'), 'NAI-MAP-04');
    expect(container.textContent).toContain('Form-8');
    expect(container.textContent).toContain('NAI-MAP-04');

    // Acknowledgement tracker tab
    clickTab('tracker');
    setFieldValue(find('#mcn-ack-ref'), 'NM-2026-TEST-11');
    act(() => {
      find('#panel-tracker form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('NM-2026-TEST-11');
    expect(container.textContent).toContain('User-entered only');
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('NM-2026-TEST-11');

    // Correction report tab
    clickTab('correction');
    setFieldValue(find('#mcn-corr-item'), 'ACC-204');
    setFieldValue(find('#mcn-corr-obs'), 'Wrong year listed');
    setFieldValue(find('#mcn-corr-prop'), 'Should read 1894 per printed catalogue');
    act(() => {
      find('#panel-correction form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('ACC-204');
    expect(container.textContent).toContain('Draft only (not submitted)');

    // Printable sheet tab
    clickTab('print');
    expect(container.textContent).toContain('Printable Research Visit Preparation Sheet');
    expect(container.textContent).toContain('NAI-MAP-04');
  });

  it('handles failed source retrieval with error state and recovery button', async () => {
    const failingLoader = vi.fn().mockRejectedValue(new Error('Upstream portal 503'));
    await act(async () => {
      mount({ dataLoader: failingLoader });
    });

    expect(container.textContent).toContain('Could not retrieve museum policy records');
    expect(container.textContent).toContain('Upstream portal 503');

    // Recover using bundled dataset
    const buttons = [...container.querySelectorAll('button')];
    const fallbackBtn = buttons.find((b) => b.textContent.includes('bundled reference dataset'));
    await act(async () => {
      fallbackBtn.click();
    });
    expect(container.textContent).toContain('National Museum, New Delhi');
  });

  it('renders unavailable source state and empty state clearly', async () => {
    await act(async () => {
      mount({ dataLoader: async () => ({ unavailable: true }) });
    });
    expect(container.textContent).toContain('Authoritative source records unavailable');
    expect(container.textContent).toContain('museumsofindia.gov.in');

    act(() => {
      root.unmount();
    });
    await act(async () => {
      mount({
        dataLoader: async () => ({
          institutions: [],
          sourceRecords: [],
          editorialGuides: {},
        }),
      });
    });
    expect(container.textContent).toContain('No museum institution records loaded');
  });
});
