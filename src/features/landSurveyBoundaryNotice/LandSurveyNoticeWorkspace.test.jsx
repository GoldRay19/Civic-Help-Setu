// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/land-survey-boundary-notice-workspace.js';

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
    find(`#lsbn-tab-${tabId}`).click();
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Workspace } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Workspace />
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

describe('LandSurveyNoticeWorkspace interactive flows (#5492)', () => {
  it('displays non-determination and hearing verification warnings and switches between state workflows', () => {
    expect(container.textContent).toContain('Does not determine ownership, boundaries, or legal rights');
    expect(container.textContent).toContain('Verify hearing & measurement dates directly');
    expect(container.textContent).toContain('Synthetic sample:');
    expect(container.textContent).toContain('They are not real notices');
    expect(container.textContent).toContain('7/12 Extract (Satbara)');

    const noticeSelect = find('select[aria-label="Select active land survey notice"]');
    setValue(noticeSelect, 'sample-ka-missing-pages');

    expect(container.textContent).toContain('Karnataka');
    expect(container.textContent).toContain('RTC (Pahani)');
    expect(container.textContent).toContain('Incomplete / Missing Pages (3)');
  });

  it('supports conflicting map versions, rescheduled hearings, and privacy-safe joint parties', () => {
    clickTab('maps-parties');
    expect(container.textContent).toContain('Conflicting map versions detected');
    expect(container.textContent).toContain('0.84 Hectare');
    expect(container.textContent).toContain('Co-sharer A');

    const partyInput = find('input[placeholder="e.g., Co-sharer C"]');
    setValue(partyInput, 'Co-sharer D 9876543210');
    const addPartyForm = partyInput.closest('form');
    act(() => {
      addPartyForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Sensitive personal identifier detected');
    expect(container.textContent).not.toContain('9876543210');
  });

  it('creates a separate user-entered notice with captured jurisdiction, issuer, locality, references, and date', () => {
    act(() => {
      find('button.lsbn-btn--primary').click();
    });
    const form = find('form.lsbn-card');
    setValue(form.querySelector('input[placeholder="e.g., TILR / Tahsildar Survey Office"]'), 'Survey Office');
    setValue(form.querySelector('input[placeholder="e.g., Mauje Shirur, Ward 4"]'), 'Sample Ward 8');
    setValue(form.querySelector('input[placeholder="e.g., TILR/MOJNI/2026/4418"]'), 'CASE/2026/9081');
    setValue(form.querySelector('input[placeholder="e.g., Gat No. 318/2B or Khasra 89/4"]'), 'Gat No. 909/4A');
    setValue(form.querySelector('input[type="date"]'), '2026-12-31');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Active notice (5 in workspace)');
    expect(container.textContent).toContain('User-entered record:');
    expect(container.textContent).toContain('Civic Help Setu has not verified the notice');
    expect(container.textContent).toContain('Gat No. ***/4A');
    expect(find('input[type="date"]').value).toBe('2026-12-31');
  });

  it('updates checklist progress and keeps neutral summary masked by default', () => {
    clickTab('checklist-chronology');
    const checkboxes = all('.lsbn-checklist-item input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThan(5);
    act(() => {
      checkboxes[0].click();
    });
    expect(container.textContent).toContain(`1/${checkboxes.length} reviewed`);

    clickTab('export');
    const preview = find('textarea[aria-label="Neutral summary preview"]');
    expect(preview.value).toContain('Full parcel and survey references are always masked');
    expect(preview.value).not.toContain('318/2B');
    expect(preview.value).not.toContain('4418');
    expect(find('.lsbn-print-summary').textContent).toBe(preview.value);
    expect(container.textContent).not.toContain('Include unmasked local');
  });
});
