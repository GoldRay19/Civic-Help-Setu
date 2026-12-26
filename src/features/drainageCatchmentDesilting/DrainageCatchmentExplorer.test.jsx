// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import DrainageCatchmentExplorer from './DrainageCatchmentExplorer.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function renderExplorer(props = {}) {
  if (root) act(() => root.unmount());
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <DrainageCatchmentExplorer storageKey="test-suite" {...props} />
      </MemoryRouter>,
    );
  });
}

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

describe('DrainageCatchmentExplorer UI & accessibility (#5450)', () => {
  it('supports loading, error with retry, and unavailable-source states', () => {
    renderExplorer({ initialLoadState: 'loading' });
    expect(container.textContent).toContain('Loading drainage catchment workspace');

    renderExplorer({ initialLoadState: 'error', initialError: 'Failed to read source feed.' });
    expect(container.textContent).toContain('Failed to read source feed.');
    act(() => {
      find('.dcd-state-box--error button').click();
    });
    expect(find('#dcd-tab-overview')).not.toBeNull();

    renderExplorer({ sourceUnavailable: true });
    expect(container.textContent).toContain('Official Source Temporarily Unavailable');
  });

  it('supports keyboard tab navigation and jurisdiction / superseded version switching', () => {
    renderExplorer();

    const firstTab = find('#dcd-tab-overview');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#dcd-tab-records').getAttribute('aria-selected')).toBe('true');

    const versionSelect = find('#dcd-version-select');
    setValue(versionSelect, 'v1.0');
    expect(container.textContent).toContain('superseded guidance version');

    const jurisdictionSelect = find('#dcd-jurisdiction-select');
    setValue(jurisdictionSelect, 'bengaluru-bbmp');
    expect(container.textContent).toContain('Rajakaluves');
  });

  it('filters records, shows provenance flags, and renders empty state when nothing matches', () => {
    renderExplorer();
    act(() => {
      find('#dcd-tab-records').click();
    });

    setValue(find('#dcd-provenance-filter'), 'conflicting');
    expect(all('.dcd-record-card--official')).toHaveLength(2);
    expect(container.textContent).toContain('Flag: conflicting');

    setValue(find('#dcd-search-input'), 'no-such-catchment-999');
    expect(container.textContent).toContain('No matching official records');

    act(() => {
      find('.dcd-state-box button').click();
    });
    expect(all('.dcd-record-card--official').length).toBeGreaterThan(5);
  });

  it('keeps resident observations and private notes separate and redacts sensitive inputs', () => {
    renderExplorer();
    act(() => {
      find('#dcd-tab-observations').click();
    });

    setValue(find('#dcd-obs-ward'), 'Ward 7');
    setValue(
      find('#dcd-obs-summary'),
      'Silt near grating. Contact 9876543210; otp=123456. Seems like fraud.',
    );
    act(() => {
      find('#dcd-obs-summary')
        .closest('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Sensitive information detected and redacted');
    expect(container.textContent).toContain('neutral factual questions');
    expect(container.textContent).not.toContain('9876543210');
    expect(container.textContent).not.toContain('123456');

    setValue(find('#dcd-note-title'), 'Personal follow-up');
    setValue(find('#dcd-note-body'), 'Keep private note local only.');
    act(() => {
      find('#dcd-note-body')
        .closest('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Personal follow-up');
  });

  it('tracks checklist completion and keeps export redacted with private notes excluded by default', () => {
    renderExplorer();
    act(() => {
      find('#dcd-tab-checklist').click();
    });

    const firstCheckbox = find('.dcd-checklist-item input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(container.textContent).toContain('Accountability & Enquiry Readiness Checklist (1/8)');

    act(() => {
      find('#dcd-tab-export').click();
    });
    setValue(find('#dcd-enquiry-question'), 'Confirm schedule for Ward A. Aadhaar 1234 5678 9012');
    const preview = find('#dcd-export-preview');
    expect(preview.value).toContain('Redacted (default)');
    expect(preview.value).not.toContain('1234 5678 9012');
    expect(preview.value).not.toContain('Follow-up reminder (sample private note)');
  });
});
