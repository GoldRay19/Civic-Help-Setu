// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/internship-stipend-evidence-tracker.js';
import { STORAGE_KEY } from './storage';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const qs = (sel) => container.querySelector(sel);
const qsa = (sel) => [...container.querySelectorAll(sel)];

function setInputValue(el, value) {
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

function clickBtn(label) {
  const btn = qsa('button').find((b) => b.textContent.includes(label));
  if (!btn) throw new Error(`Button containing "${label}" not found`);
  act(() => {
    btn.click();
  });
  return btn;
}

async function mountPage() {
  const { default: Page } = await route[0].load();
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Page />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  localStorage.clear();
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

describe('InternshipStipendTracker integration & accessibility (#6095)', () => {
  it('supports keyboard tab navigation, jurisdiction separation, and stale/conflicting flags', async () => {
    await mountPage();

    expect(qsa('h1')).toHaveLength(1);
    expect(container.textContent).toContain('not a government authority');

    // Keyboard-only ArrowRight traversal across tabs
    const tab0 = qs('#ist-tab-0');
    tab0.focus();
    act(() => {
      tab0.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(qs('#ist-tab-1').getAttribute('aria-selected')).toBe('true');

    // Select Maharashtra + Registered Apprenticeship and jump to Step 5
    act(() => {
      qs('#ist-tab-0').click();
    });
    setInputValue(qs('#ist-jurisdiction'), 'MH');
    setInputValue(qs('#ist-track'), 'registered_apprenticeship');

    act(() => {
      qs('#ist-tab-4').click();
    });

    const text = container.textContent;
    expect(text).toContain('State-boundary sources — Maharashtra');
    expect(text).toContain('RDSDE Maharashtra');
    expect(text).toContain('Status: stale'); // NATS record past 90-day window
    expect(text).toContain('Status: conflicting'); // NAPS + MH RDSDE conflict flags
    expect(text).not.toContain('RDSDE Karnataka');
  });

  it('runs the full citizen workflow with validation, duplicate detection, and status integrity', async () => {
    await mountPage();

    // Step 2: Validation error on blank org label, then valid save
    act(() => {
      qs('#ist-tab-1').click();
    });
    clickBtn('Validate & save terms');
    expect(container.textContent).toContain('Enter a non-sensitive host/organisation label.');

    setInputValue(qs('#ist-org'), 'Civic Demo Organisation');
    setInputValue(qs('#ist-amount'), '5000');
    clickBtn('Validate & save terms');
    expect(container.textContent).toContain('Internship terms saved locally');

    // Step 3: Add stipend milestone & catch duplicate
    act(() => {
      qs('#ist-tab-2').click();
    });
    expect(container.textContent).toContain('No stipend milestones recorded yet');

    setInputValue(qs('#ist-ms-period'), 'Month 1 — Oct 2026');
    setInputValue(qs('#ist-ms-date'), '2026-11-05');
    setInputValue(qs('#ist-ms-expected'), '5000');
    setInputValue(qs('#ist-ms-received'), '1000');
    clickBtn('Add stipend milestone');
    expect(container.textContent).toContain('User-entered: delayed');
    expect(container.textContent).toContain('₹4000');

    // Re-enter duplicate milestone
    setInputValue(qs('#ist-ms-period'), 'Month 1 — Oct 2026');
    setInputValue(qs('#ist-ms-date'), '2026-11-05');
    setInputValue(qs('#ist-ms-expected'), '5000');
    clickBtn('Add stipend milestone');
    expect(container.textContent).toContain('Possible duplicate detected');

    // Step 4: Block PII in evidence entry, then log clean entry
    act(() => {
      qs('#ist-tab-3').click();
    });
    setInputValue(qs('#ist-ev-date'), '2026-11-10');
    setInputValue(qs('#ist-ev-summary'), 'Shared OTP: 123456 with coordinator');
    clickBtn('Add evidence entry');
    expect(container.textContent).toContain('Remove sensitive data');

    setInputValue(qs('#ist-ev-summary'), 'Sent neutral written follow-up asking for payment date.');
    clickBtn('Add evidence entry');
    expect(container.textContent).toContain('User-entered — not official status');
    expect(container.textContent).toContain('Combined chronology (2)');
  });

  it('enforces reviewer permission gate and preserves amendment history on revision', async () => {
    await mountPage();
    act(() => {
      qs('#ist-tab-4').click();
    });

    // Citizen view disables verification status dropdown and hides Revise buttons
    expect(qs('#ist-src-status').disabled).toBe(true);
    expect(qsa('button').some((b) => b.textContent.includes('Review / revise record'))).toBe(false);

    // Switch to Reviewer mode and edit a record
    setInputValue(qs('#ist-role'), 'reviewer');
    expect(qs('#ist-src-status').disabled).toBe(false);
    clickBtn('Review / revise record');
    setInputValue(qs('#ist-src-note'), 'Routine December verification note.');
    clickBtn('Save versioned revision');

    expect(container.textContent).toContain('previous version preserved in amendment history');
    expect(container.textContent).toContain('Audit history (1)');
  });

  it('recovers saved drafts, handles corrupted storage, toggles Hindi, and shows offline notice', async () => {
    // Seed a valid local draft
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        jurisdiction: 'KA',
        engagementTrack: 'academic_internship',
        terms: { organisationLabel: 'Recovered Lab' },
        milestones: [],
        evidence: [],
        checklist: {},
      }),
    );
    await mountPage();
    expect(container.textContent).toContain('Recovered your previously saved local draft');

    // Switch language to Hindi
    setInputValue(qs('#ist-language'), 'hi');
    expect(container.textContent).toContain('छात्र इंटर्नशिप वजीफा विलंब एवं शिकायत साक्ष्य ट्रैकर');

    // Simulate going offline
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(container.textContent).toContain('Offline mode:');

    // Unmount and test corrupted storage recovery
    act(() => {
      root.unmount();
    });
    root = null;
    localStorage.setItem(STORAGE_KEY, '{invalid-json');
    await mountPage();
    expect(container.textContent).toContain('could not be parsed');
  });
});
