// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CremationBurialStandardsMonitor from './CremationBurialStandardsMonitor.jsx';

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

function submitForm(buttonText) {
  const btn = all('button[type="submit"]').find((b) => b.textContent.includes(buttonText));
  if (!btn) throw new Error(`Submit button not found: ${buttonText}`);
  act(() => {
    btn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('CremationBurialStandardsMonitor UI (#5455)', () => {
  it('renders loading, error with retry, and empty filtered states accessibly', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor loading persist={false} />
        </MemoryRouter>,
      );
    });
    expect(find('[role="status"]').textContent).toContain('Loading service standards disclosures');

    const onRetry = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor
            error="Network unavailable"
            onRetry={onRetry}
            persist={false}
          />
        </MemoryRouter>,
      );
    });
    expect(find('[role="alert"]').textContent).toContain('Network unavailable');
    act(() => {
      all('button').find((b) => b.textContent.includes('Retry loading')).click();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor persist={false} />
        </MemoryRouter>,
      );
    });
    setValue(find('#cbsm-search'), 'xyznonexistentquery999');
    expect(find('.cbsm-empty').textContent).toContain('No matching disclosure profiles');
    act(() => {
      all('button').find((b) => b.textContent.includes('Clear all filters')).click();
    });
    expect(all('.cbsm-record-btn').length).toBeGreaterThanOrEqual(4);
  });

  it('supports keyboard tab navigation and keeps a single h1 heading', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor persist={false} />
        </MemoryRouter>,
      );
    });
    expect(all('h1').length).toBe(1);

    const officialTab = find('#cbsm-tab-official');
    act(() => {
      officialTab.focus();
      officialTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#cbsm-tab-workflow').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#cbsm-tab-workflow').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(find('#cbsm-tab-notes').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#cbsm-tab-notes').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(find('#cbsm-tab-official').getAttribute('aria-selected')).toBe('true');
  });

  it('separates official disclosure from unverified observations and correction reports, and blocks PII', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor persist={false} />
        </MemoryRouter>,
      );
    });

    const originalSourceText = find('#cbsm-panel-official').textContent;
    expect(originalSourceText).toContain('portal.mcgm.gov.in');

    // Open correction flow via header button
    act(() => {
      all('button').find((b) => b.textContent.includes('Report correction')).click();
    });
    expect(find('#cbsm-tab-observations').getAttribute('aria-selected')).toBe('true');

    // Reject PII in observation
    setValue(find('#cbsm-obs-summary'), 'Observed issue call 9876543210 for update');
    submitForm('Save unverified observation');
    expect(find('[role="alert"]').textContent).toContain('Sensitive details detected');

    // Submit valid observation
    setValue(find('#cbsm-obs-summary'), 'On-site fee notice board was obscured by temporary banner.');
    submitForm('Save unverified observation');
    expect(container.textContent).toContain('Unverified Observation — NOT an official finding');

    // Submit correction report
    setValue(
      find('#cbsm-report-desc'),
      'Portal notice link appears outdated and needs re-verification against the current municipal circular.',
    );
    submitForm('Submit correction report');
    expect(container.textContent).toContain('Pending Review — Unverified Report');

    // Official disclosure tab remains unchanged
    expect(find('#cbsm-panel-official').textContent).toBe(originalSourceText);
  });

  it('handles workflow stage transitions, private notes, checklist toggles, and freshness filters', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter>
          <CremationBurialStandardsMonitor persist={false} />
        </MemoryRouter>,
      );
    });

    // Filter to conflict-flagged profiles
    setValue(find('#cbsm-flag-filter'), 'conflict');
    expect(all('.cbsm-record-btn').length).toBe(1);
    expect(container.textContent).toContain('Conflicting data flagged');

    // Reset and record a workflow transition
    act(() => {
      all('button').find((b) => b.textContent.includes('Reset filters')).click();
    });
    act(() => {
      find('#cbsm-tab-workflow').click();
    });
    setValue(find('#cbsm-transition-note'), 'Queued for scheduled municipal portal re-verification.');
    submitForm('Record stage transition');
    expect(container.textContent).toContain('Queued for scheduled municipal portal re-verification.');

    // Switch to private notes & checklist
    act(() => {
      find('#cbsm-tab-notes').click();
    });
    setValue(find('#cbsm-note-input'), 'Bring printed copy of official portal link for reference.');
    submitForm('Save private note');
    expect(container.textContent).toContain('Private — Local Only');

    const checkboxes = all('#cbsm-panel-notes fieldset input[type="checkbox"]');
    act(() => {
      checkboxes[0].click();
    });
    expect(container.textContent).toContain('Completed 1 of');

    act(() => {
      all('button').find((b) => b.textContent.includes('Delete note')).click();
    });
    expect(container.textContent).toContain('No private notes saved for this profile.');
  });
});
