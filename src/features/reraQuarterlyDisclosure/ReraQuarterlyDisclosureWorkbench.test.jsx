// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/rera-quarterly-disclosure-workbench.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);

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

function click(el) {
  act(() => {
    el.click();
  });
}

function pressKey(el, key) {
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
}

async function mountWorkbench(props = {}) {
  const { default: Workbench } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Workbench asOfDate="2026-10-20" {...props} />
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

describe('ReraQuarterlyDisclosureWorkbench interactive workflows (#6129)', () => {
  it('supports keyboard tab navigation across ArrowRight/End/Home/ArrowLeft', async () => {
    await mountWorkbench();
    const overviewTab = find('#rqd-tab-overview');
    overviewTab.focus();
    pressKey(overviewTab, 'ArrowRight');
    expect(find('#rqd-tab-compare').getAttribute('aria-selected')).toBe('true');

    pressKey(find('#rqd-tab-compare'), 'End');
    expect(find('#rqd-tab-audit').getAttribute('aria-selected')).toBe('true');

    pressKey(find('#rqd-tab-audit'), 'Home');
    expect(find('#rqd-tab-overview').getAttribute('aria-selected')).toBe('true');
  });

  it('compares reporting periods and displays flagged regressions and amendment history', async () => {
    await mountWorkbench();
    click(find('#rqd-tab-compare'));
    expect(container.textContent).toContain('Physical Progress Regression');
    expect(container.textContent).toContain('Declared Completion Date Extended');
    expect(container.textContent).toContain('Newly Missing');
    expect(container.textContent).toContain('Source Versions & Amendment History');
  });

  it('switches language preview (Hindi) and plain-language toggle cleanly', async () => {
    await mountWorkbench();
    setValue(find('#rqd-lang-select'), 'hi');
    expect(container.textContent).toContain('तिमाही तुलना');

    const plainBtn = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Plain Language'));
    click(plainBtn);
    expect(plainBtn.getAttribute('aria-pressed')).toBe('false');
  });

  it('handles buyer query journey, PII redaction, draft recovery, and clear draft', async () => {
    await mountWorkbench();
    click(find('#rqd-tab-journey'));

    const firstCheckbox = container.querySelector('input[type="checkbox"]');
    click(firstCheckbox);
    expect(find('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('20');

    setValue(find('#rqd-gap-summary'), 'Form 3 missing; contact 9876543210');
    expect(container.textContent).toContain('Sensitive data detected');
    expect(container.textContent).toContain('NOT Official Status');

    setValue(find('#rqd-note-input'), 'Checked portal with buyer@example.test');
    click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Add User Note'));
    expect(container.textContent).toContain('User-Entered');
    expect(container.textContent).not.toContain('buyer@example.test');

    // Verify redacted persistence & recovery on remount
    const rawSaved = localStorage.getItem(STORAGE_KEY);
    expect(rawSaved).not.toContain('9876543210');
    expect(rawSaved).not.toContain('buyer@example.test');

    act(() => root.unmount());
    await mountWorkbench();
    expect(container.textContent).toContain('Previous draft recovered from this browser');

    click(find('#rqd-tab-journey'));
    click([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Clear Local Draft')));
    expect(find('#rqd-gap-summary').value).toBe('');
  });

  it('validates record submission and blocks invalid or duplicate entries', async () => {
    await mountWorkbench();
    click(find('#rqd-tab-submit'));

    // Empty invalid submit
    click([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Validate & Add Locally')));
    expect(container.textContent).toContain('Validation blocked submission');

    // Fill exact duplicate of disc-mh-demo-001-q1-v2
    setValue(find('#rqd-form-title'), 'SYNTHETIC Demo Residency — Phase A');
    setValue(find('#rqd-form-ref'), 'P51800099901');
    setValue(find('#rqd-form-quarter'), '2026-Q1');
    setValue(find('#rqd-form-version'), '2');
    setValue(find('#rqd-form-pubdate'), '2026-04-28');
    click([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Validate & Add Locally')));
    expect(container.textContent).toContain('Duplicate blocked');

    // Valid new quarter record
    setValue(find('#rqd-form-quarter'), '2026-Q3');
    setValue(find('#rqd-form-version'), '1');
    setValue(find('#rqd-form-pubdate'), '2026-10-18');
    setValue(find('#rqd-form-verdate'), '2026-10-19');
    click([...container.querySelectorAll('button')].find((b) => b.textContent.includes('Validate & Add Locally')));
    expect(container.textContent).toContain('Record added locally');
  });

  it('enforces citizen vs reviewer permissions and records SHA-256 audit entries', async () => {
    await mountWorkbench();
    click(find('#rqd-tab-audit'));
    expect(container.textContent).toContain('SHA-256 Chain Intact');

    // Citizen blocked
    click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Update Verification Status'));
    expect(container.textContent).toContain('Citizens cannot modify verification status');

    // Switch to reviewer -> allowed
    setValue(find('#rqd-role-select'), 'reviewer');
    setValue(find('#rqd-review-note'), 'Confirmed discrepancy on portal.');
    click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Update Verification Status'));
    expect(container.textContent).toContain('Verification status changed');
    expect(container.textContent).toContain('SHA-256 Chain Intact');
  });

  it('supports error state recovery via Retry button', async () => {
    await mountWorkbench({ initialStatus: 'error' });
    expect(container.textContent).toContain('Unable to load disclosure feed');
    click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Retry'));
    expect(container.textContent).toContain('Official Authority Portal');
  });
});
