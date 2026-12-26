// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/hostel-allocation-waitlist-appeal-explorer.js';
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
    find(`#tab-${id}`).click();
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

describe('HostelAllocationExplorer UI (#5510)', () => {
  it('displays non-prediction guard, metadata, and filters across hostel types', () => {
    expect(find('h1').textContent).toMatch(/Hostel Allocation, Waitlist Movement/i);
    expect(find('[role="note"]').textContent).toMatch(/never estimates another applicant's rank/i);
    expect(container.textContent).toContain('2026-12-20T10:30:00Z');
    expect(container.textContent).toContain('Live Vacancy Information');

    setFieldValue(find('#hae-type-filter'), 'tribal_welfare');
    const cards = all('#panel-directory article.hae-card');
    expect(cards).toHaveLength(1);
    expect(cards[0].textContent).toContain('Tribal Development Post-Matric');
  });

  it('supports keyboard tab navigation and inspects seats, waitlist gaps, revisions, and rollover', () => {
    const dirTab = find('#tab-directory');
    act(() => {
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#tab-compare').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Waitlist Publication Gaps & Unavailable Official Data');
    expect(container.textContent).toContain('Revised Merit Lists & Corrigendum Diff');
    expect(container.textContent).toContain('Academic-Year Rollover & Changed Eligibility Rules');
  });

  it('tracks private milestones locally and redacts sensitive applicant PII', () => {
    clickTab('milestones');
    setFieldValue(find('#ms-label'), 'My Hostel Renewal');
    setFieldValue(find('#ms-doc-note'), 'Income and caste verified offline');
    setFieldValue(
      find('#ms-note'),
      'Warden desk note; Applicant: Meera Patel phone 9876543210 Aadhaar 1111 2222 3333'
    );

    act(() => {
      find('#panel-milestones form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    expect(container.textContent).toContain('[REDACTED-PHONE]');
    expect(container.textContent).toContain('[REDACTED-AADHAAR]');
    expect(container.textContent).toContain('[REDACTED-IDENTITY]');
    expect(container.textContent).not.toContain('9876543210');

    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).not.toContain('9876543210');
    expect(saved).not.toContain('1111 2222 3333');
  });

  it('builds a scrubbed clarification memo, toggles low-bandwidth mode, and clears local data', () => {
    clickTab('clarify');
    setFieldValue(
      find('#clarify-question'),
      'When is Round 2 waitlist notice scheduled? Email: test@example.com'
    );
    expect(find('.hae-memo-pre').textContent).toContain('[REDACTED-EMAIL]');
    expect(find('.hae-memo-pre').textContent).not.toContain('test@example.com');

    const bwBtn = find('.hae-bw-toggle');
    act(() => {
      bwBtn.click();
    });
    expect(bwBtn.getAttribute('aria-pressed')).toBe('true');
    expect(find('main').className).toContain('hae-root--low-bw');

    clickTab('privacy');
    act(() => {
      find('#panel-privacy .hae-btn--danger').click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
