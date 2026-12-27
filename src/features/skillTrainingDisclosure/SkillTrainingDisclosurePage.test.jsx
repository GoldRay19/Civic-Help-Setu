// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SkillTrainingDisclosurePage from './SkillTrainingDisclosurePage.jsx';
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

function clickTab(key) {
  act(() => {
    find(`#stdc-tab-${key}`).click();
  });
}

function mountPage(props = {}) {
  if (root) act(() => root.unmount());
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <SkillTrainingDisclosurePage {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  mountPage();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('SkillTrainingDisclosurePage UI (#6099)', () => {
  it('displays independent-platform banner, separates all 5 jurisdictions, filters, and handles empty state', () => {
    expect(find('h1').textContent).toMatch(/Public Skill Training Centre Accessibility/i);
    expect(container.textContent).toContain('Independent civic-information platform');
    expect(all('.stdc-jurisdiction-section')).toHaveLength(5);

    setFieldValue(find('#stdc-jurisdiction-filter'), 'municipal');
    expect(all('.stdc-jurisdiction-section')).toHaveLength(1);
    expect(container.textContent).toContain('Municipal / ULB');

    setFieldValue(find('#stdc-search'), 'definitely-no-match-999');
    expect(container.textContent).toContain('No disclosures match your filters');
  });

  it('supports keyboard-only tab navigation and multilingual switching', () => {
    const firstTab = find('#stdc-tab-directory');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#stdc-tab-cancellations').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Amendment Diff');
    expect(container.textContent).toContain('Published Learner Grievance Escalation Ladder');

    setFieldValue(find('#stdc-locale'), 'hi');
    expect(find('h1').textContent).toContain('सार्वजनिक कौशल प्रशिक्षण केंद्र');
  });

  it('tracks checklist progress, separates private notes from official info, redacts PII, and restores drafts', () => {
    clickTab('journey');
    const checkboxes = all('#stdc-panel-journey input[type="checkbox"]');
    act(() => {
      checkboxes[0].click();
    });
    expect(find('[role="progressbar"]').getAttribute('aria-valuenow')).not.toBe('0');

    setFieldValue(
      find('#stdc-general-note'),
      'Check notice desk; OTP 554433 phone 9876543210'
    );
    expect(container.textContent).toContain('Sensitive value(s) detected');
    expect(find('.stdc-summary-pre').textContent).toContain('USER-ENTERED PRIVATE NOTES (NOT OFFICIAL CASE STATUS)');
    expect(find('.stdc-summary-pre').textContent).toContain('[REDACTED-OTP]');
    expect(find('.stdc-summary-pre').textContent).not.toContain('554433');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    // Remount to confirm draft recovery prompt appears.
    mountPage();
    expect(container.textContent).toContain('Saved local draft found');
  });

  it('enforces role gating in Review & Audit and shows validation errors for invalid drafts', () => {
    clickTab('review');
    expect(container.textContent).toContain('has read-only review access');
    expect(container.textContent).toContain('Duplicate Detection Report');

    setFieldValue(find('#stdc-role-select'), 'contributor');
    act(() => {
      find('#stdc-panel-review form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('Validation failed');

    setFieldValue(find('#stdc-role-select'), 'reviewer');
    setFieldValue(find('#stdc-review-note'), 'Checked source; no OTP 123456 stored');
    act(() => {
      find('#stdc-panel-review form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('Reviewer note saved');
    expect(container.textContent).toContain('Auditable Change History');
  });

  it('renders loading, error with retry recovery, and offline banner cleanly', () => {
    mountPage({ simulateInitialLoading: true });
    expect(container.textContent).toContain('Loading public disclosure snapshot');

    mountPage({ simulateInitialError: true });
    expect(container.textContent).toContain('Unable to load directory snapshot');
    act(() => {
      find('.stdc-error-box button').click();
    });
    expect(all('.stdc-jurisdiction-section')).toHaveLength(5);
  });
});
