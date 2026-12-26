// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LPGDeliverySubsidyGuide from './LPGDeliverySubsidyGuide.jsx';
import { DRAFT_STORAGE_KEY } from './storage.js';
import { SOURCE_RECORDS } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function renderGuide(props = {}) {
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <LPGDeliverySubsidyGuide asOfDate="2026-12-26" {...props} />
      </MemoryRouter>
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

function findButtonByText(text) {
  return [...container.querySelectorAll('button')].find((btn) =>
    btn.textContent.toLowerCase().includes(text.toLowerCase())
  );
}

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('LPGDeliverySubsidyGuide integration', () => {
  it('shows gas-leak emergency guidance (1906 / 112), independent disclaimer, and link to existing transfer guide', () => {
    renderGuide();

    const alert = container.querySelector('[role="alert"]');
    expect(alert.textContent).toContain('1906');
    expect(alert.textContent).toContain('112');
    expect(alert.textContent).toContain('Suspected gas leak');

    expect(container.textContent).toContain('Independent civic-information guide');
    const transferLink = container.querySelector('a[href="/lpg-connection-transfer-surrender"]');
    expect(transferLink).toBeTruthy();
  });

  it('switches troubleshooting categories via accessible buttons and updates checklist progress', () => {
    renderGuide();

    const subsidyBtn = findButtonByText('Subsidy status');
    act(() => subsidyBtn.click());

    expect(subsidyBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Subsidy Status Troubleshooting');

    const firstCheckbox = container.querySelector('#lpg-journey-section input[type="checkbox"]');
    act(() => firstCheckbox.click());

    const progressbar = container.querySelector('[role="progressbar"]');
    expect(Number(progressbar.getAttribute('aria-valuenow'))).toBe(20);
  });

  it('redacts sensitive values in user-entered chronology notes and labels them as NOT official status', () => {
    renderGuide();

    const noteInput = container.querySelector('#lpg-note-text');
    setValue(noteInput, 'Counter asked for Aadhaar 2345 6789 0123 and OTP 998877');

    const submitBtn = findButtonByText('Add user-entered note');
    act(() => submitBtn.click());

    expect(container.textContent).toContain('sensitive item(s) automatically redacted');
    expect(container.textContent).not.toContain('2345 6789 0123');
    expect(container.textContent).not.toContain('998877');
    expect(container.textContent).toContain('User-entered note — NOT official status');
    expect(window.localStorage.getItem(DRAFT_STORAGE_KEY)).not.toContain('998877');
  });

  it('separates jurisdiction groups and flags conflicting, superseded, and unavailable records', () => {
    renderGuide();

    expect(container.textContent).toContain('Conflicting sources');
    expect(container.textContent).toContain('Superseded / historical');
    expect(container.textContent).toContain('Source unavailable / not read');

    const jurisdictionSelect = container.querySelector('#lpg-filter-jurisdiction');
    setValue(jurisdictionSelect, 'state');

    expect(container.textContent).toContain('State / UT Stamp Fees');
    expect(container.querySelectorAll('.lpg-record')).toHaveLength(1);
  });

  it('enforces reviewer role permissions before updating public records', () => {
    renderGuide();

    setValue(container.querySelector('#lpg-review-note'), 'Checked official circular');
    act(() => findButtonByText('Record review decision').click());
    expect(container.textContent).toContain('Only reviewers or maintainers');

    setValue(container.querySelector('#lpg-role-select'), 'reviewer');
    act(() => findButtonByText('Record review decision').click());
    expect(container.textContent).toContain('to verified (v2)');
  });

  it('renders loading, empty, error, and retry states cleanly', async () => {
    const onLoadRecords = vi.fn().mockResolvedValueOnce(SOURCE_RECORDS);
    renderGuide({ initialLoadState: 'loading' });
    expect(container.textContent).toContain('Loading LPG source records');

    act(() => root.unmount());
    renderGuide({ initialLoadState: 'error', onLoadRecords });
    expect(container.textContent).toContain('Unable to load LPG source records');

    await act(async () => {
      findButtonByText('Retry').click();
      await Promise.resolve();
    });
    expect(onLoadRecords).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('PMUY FAQ Q34');
  });

  it('filters glossary terms, supports empty filter reset, and invokes print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderGuide();

    setValue(container.querySelector('#lpg-glossary-search'), 'NPCI');
    expect(container.querySelectorAll('.lpg-glossary-item')).toHaveLength(1);
    expect(container.textContent).toContain('NPCI Mapper');

    setValue(container.querySelector('#lpg-filter-query'), 'zzzznomatch999');
    expect(container.textContent).toContain('No matching source records');
    act(() => findButtonByText('Reset source filters').click());
    expect(container.querySelectorAll('.lpg-record').length).toBeGreaterThan(5);

    act(() => findButtonByText('Print summary').click());
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('recovers a previously saved redacted local draft on mount', () => {
    window.localStorage.setItem(
      DRAFT_STORAGE_KEY,
      JSON.stringify({
        category: 'subsidy',
        agency: 'iocl',
        completedStepIds: ['sub-1'],
        checkedEvidenceIds: [],
        chronology: [{ id: 'n1', date: '2026-12-20', note: 'Bank check done' }],
      })
    );

    renderGuide();

    expect(container.textContent).toContain('Recovered your saved local draft');
    expect(container.textContent).toContain('Bank check done');
    expect(container.querySelector('#lpg-agency-select').value).toBe('iocl');
  });

  it('shows offline notice when browser reports offline status', () => {
    renderGuide();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(container.textContent).toContain('You appear to be offline');

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(container.textContent).not.toContain('You appear to be offline');
  });
});
