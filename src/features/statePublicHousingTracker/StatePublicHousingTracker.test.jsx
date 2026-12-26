// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/state-public-housing-tracker.js';
import StatePublicHousingTracker from './StatePublicHousingTracker.jsx';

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
    find(`#sph-tab-${tabId}`).click();
  });
}

function mount(node) {
  root = createRoot(container);
  act(() => {
    root.render(<MemoryRouter>{node}</MemoryRouter>);
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('StatePublicHousingTracker UI workflows (#5458)', () => {
  it('renders loading and error states with retry recovery', () => {
    mount(<StatePublicHousingTracker initialViewState="loading" />);
    expect(container.textContent).toContain('Loading public housing tracker');

    act(() => root.unmount());
    mount(<StatePublicHousingTracker initialViewState="error" initialErrorMessage="Storage read failed." />);
    expect(container.textContent).toContain('Unable to load tracker records');
    expect(container.textContent).toContain('Storage read failed.');

    const retryBtn = all('button').find((b) => b.textContent.includes('Retry loading'));
    act(() => retryBtn.click());
    expect(container.textContent).toContain('Allotment Waiting-List & Grievance Records');
  });

  it('filters records, distinguishes origins, warns on stale/unavailable sources, and handles empty state', async () => {
    const { default: Tracker } = await route[0].load();
    mount(<Tracker />);

    expect(container.textContent).toContain('Official Record');
    expect(container.textContent).toContain('Community Observation');
    expect(container.textContent).toContain('Private Note');
    expect(container.textContent).toContain('Stale source warning');
    expect(container.textContent).toContain('Unavailable source warning');

    const search = find('input[type="search"]');
    setValue(search, 'zzznomatchrecord');
    expect(container.textContent).toContain('No matching records');

    const showAllBtn = all('button').find((b) => b.textContent.includes('Show all records'));
    act(() => showAllBtn.click());
    expect(container.textContent).toContain('Showing 6 of 6 records.');
  });

  it('supports keyboard tab navigation, checklist export updates, and status history append', () => {
    mount(<StatePublicHousingTracker />);

    const firstTab = find('#sph-tab-records');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#sph-tab-sources').getAttribute('aria-selected')).toBe('true');

    clickTab('process');
    const boxes = all('.sph-checklist-item input[type="checkbox"]');
    expect(boxes.length).toBeGreaterThan(5);
    act(() => boxes[0].click());
    expect(container.textContent).toContain(`1/${boxes.length}`);
    expect(find('textarea.sph-preview').value).toContain('- [x] Verified scheme notice URL');

    clickTab('records');
    const noteInput = find('input[placeholder*="Checked official portal notice page"]');
    setValue(noteInput, 'Checked portal today; otp=554433');
    const appendBtn = all('button').find((b) => b.textContent.includes('Append history entry'));
    act(() => appendBtn.click());
    expect(container.textContent).toContain('Checked portal today;');
    expect(container.textContent).not.toContain('554433');
  });

  it('redacts sensitive data in user entries, enquiry drafts, and correction reports', () => {
    mount(<StatePublicHousingTracker />);

    clickTab('enquiry');
    const titleInput = find('input[placeholder*="Check revised waiting-list circular"]');
    const ackInput = find('input[placeholder*="ACK-2026-8842"]');
    setValue(titleInput, 'Follow-up otp=991122');
    setValue(ackInput, 'MHD-2026-8842');
    const saveBtn = all('button').find((b) => b.textContent.includes('Save entry locally'));
    act(() => saveBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(container.textContent).toContain('automatic redaction');

    const enqSummary = find('textarea[placeholder*="official status clarification"]');
    setValue(enqSummary, 'Aadhaar 1234 5678 9012 checked.');
    const preview = find('#sph-panel-enquiry textarea.sph-preview');
    expect(preview.value).not.toContain('1234 5678');
    expect(preview.value).toContain('XXXX-XXXX-9012');

    clickTab('correction');
    const corrDetails = find('textarea[placeholder*="outdated date"]');
    setValue(corrDetails, 'Broken circular link seen; phone 9876543210');
    const corrBtn = all('button').find((b) => b.textContent.includes('Create redacted correction report'));
    act(() => corrBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(container.textContent).toContain('Saved Correction Reports');
    expect(container.textContent).not.toContain('9876543210');
  });
});
