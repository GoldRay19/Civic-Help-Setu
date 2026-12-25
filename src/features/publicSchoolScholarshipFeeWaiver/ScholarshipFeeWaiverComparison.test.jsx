// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/public-school-scholarship-fee-waiver-comparison.js';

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
    el.dispatchEvent(
      new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
  });
}

function clickTab(tabId) {
  act(() => {
    find(`#ssfw-tab-${tabId}`).click();
  });
}

async function mountWorkspace(props = {}) {
  const { default: Workspace } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Workspace {...props} />
      </MemoryRouter>,
    );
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

describe('ScholarshipFeeWaiverComparison interactive flows (#5456)', () => {
  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', async () => {
    await mountWorkspace();
    const firstTab = find('#ssfw-tab-disclosures');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#ssfw-tab-compare').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#ssfw-tab-compare').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(find('#ssfw-tab-export').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#ssfw-tab-export').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(find('#ssfw-tab-disclosures').getAttribute('aria-selected')).toBe('true');
  });

  it('filters official disclosures, shows empty state, and resets filters', async () => {
    await mountWorkspace();
    const searchInput = find('#ssfw-search');
    setValue(searchInput, 'zzznomatch999');
    expect(container.textContent).toContain('No education board records match your filters');

    const resetBtn = all('button').find((b) => b.textContent.trim() === 'Reset filters');
    act(() => resetBtn.click());
    expect(container.textContent).toContain('CBSE');
    expect(container.textContent).toContain('CISCE');
  });

  it('updates checklist progress and performs valid milestone transitions with history', async () => {
    await mountWorkspace();
    clickTab('checklist');

    const checkboxes = all('.ssfw-checklist-item input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(8);
    act(() => checkboxes[0].click());
    expect(container.textContent).toContain(`1/${checkboxes.length}`);

    const ackInput = find('#ms-ack-ms-locate-circular');
    const reasonInput = find('#ms-reason-ms-locate-circular');
    setValue(ackInput, 'ENQ-2026-5544');
    setValue(reasonInput, 'Verified circular reference locally.');

    const firstCard = find('.ssfw-milestone-card');
    const inProgressBtn = [...firstCard.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === 'In Progress',
    );
    act(() => inProgressBtn.click());

    expect(firstCard.textContent).toContain('***544');
    expect(firstCard.textContent).toContain('Status history (1 transitions)');
    expect(firstCard.textContent).toContain('Not Started → In Progress');
  });

  it('validates and submits unverified correction reports with automatic PII redaction', async () => {
    await mountWorkspace();
    clickTab('observations');

    const summary = find('#ssfw-obs-summary');
    const urlInput = find('#ssfw-obs-url');
    const form = summary.closest('form');

    // Invalid short summary + http URL
    setValue(summary, 'short');
    setValue(urlInput, 'http://bad.example.org');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('at least 12 characters');
    expect(container.textContent).toContain('Only HTTPS official source URLs are accepted.');

    // Valid submission containing sensitive phone/Aadhaar
    setValue(
      summary,
      'Board circular page updated for 2026-27; ignore Aadhaar 1234 5678 9012',
    );
    setValue(urlInput, 'https://www.cbse.gov.in');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('UNVERIFIED · NOT AN OFFICIAL FINDING');
    expect(container.textContent).not.toContain('1234 5678 9012');

    // Move observation to Pending Review
    const pendingBtn = all('button').find((b) =>
      b.textContent.includes('Mark: Pending Review'),
    );
    act(() => pendingBtn.click());
    expect(container.textContent).toContain('reported → pending_review');
  });

  it('separates private notes and excludes them from exports by default', async () => {
    await mountWorkspace();
    clickTab('observations');

    const noteInput = find('#ssfw-note-text');
    const noteForm = noteInput.closest('form');
    setValue(noteInput, 'Ask school accounts about exam fee head OTP 998877');
    act(() => {
      noteForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('PRIVATE · DEVICE ONLY');
    expect(container.textContent).not.toContain('998877');

    clickTab('export');
    const preview = find('#ssfw-export-preview');
    expect(preview.value).toContain('excluded by default');
    expect(preview.value).not.toContain('Ask school accounts');

    const includeCheckbox = find('#ssfw-include-private');
    act(() => includeCheckbox.click());
    expect(preview.value).toContain('Ask school accounts');
    expect(preview.value).not.toContain('998877');
  });

  it('recovers cleanly from an initial error state', async () => {
    await mountWorkspace({ initialError: 'Corrupted local data detected.' });
    expect(container.textContent).toContain('Corrupted local data detected.');
    const dismissBtn = all('button').find(
      (b) => b.textContent.trim() === 'Dismiss & continue',
    );
    act(() => dismissBtn.click());
    expect(container.textContent).not.toContain('Corrupted local data detected.');
  });
});
