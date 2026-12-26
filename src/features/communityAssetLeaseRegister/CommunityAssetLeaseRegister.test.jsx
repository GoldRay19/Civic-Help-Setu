// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import route from '../../learn/routes/community-asset-lease-register.js';
import { clearRegisterState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];
const findButtonByText = (pattern) =>
  all('button').find((btn) => pattern.test(btn.textContent || ''));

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

function submitFormOf(el) {
  const form = el.closest('form');
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function clickTab(tabId) {
  act(() => {
    find(`#calr-tab-${tabId}`).click();
  });
}

beforeEach(async () => {
  clearRegisterState('default');
  if (typeof localStorage !== 'undefined') localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Register } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('CommunityAssetLeaseRegister UI (#5459)', () => {
  it('supports loading, error with retry, unavailable-source, and empty-filter states', () => {
    act(() => findButtonByText(/Preview Loading/i).click());
    expect(container.textContent).toContain('Loading Register Records');

    act(() => findButtonByText(/Preview Error/i).click());
    expect(container.textContent).toContain('Unable to Load Register Data');
    act(() => findButtonByText(/Retry Loading Register/i).click());
    expect(container.textContent).toContain('Register Entries (5)');

    act(() => findButtonByText(/Preview Unavailable Source/i).click());
    expect(container.textContent).toContain('Authoritative Source Feed Temporarily Unavailable');
    act(() => findButtonByText(/Return to Available Records/i).click());

    const searchInput = find('#calr-search');
    setValue(searchInput, 'nonexistent-query-zzz');
    expect(container.textContent).toContain('No Matching Register Records');

    act(() => findButtonByText(/Reset Search & Filters/i).click());
    expect(container.textContent).toContain('Register Entries (5)');
  });

  it('shows stale-source and unavailable-source warnings inside record details', () => {
    act(() => findButtonByText(/Neighbourhood Municipal Market Block/i).click());
    expect(container.textContent).toContain('Stale source warning:');

    act(() => findButtonByText(/Cultural Pavilion Archive Record/i).click());
    expect(container.textContent).toContain('Official source feed is currently unavailable');
  });

  it('supports keyboard ArrowRight navigation across tabs and checklist printing', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const firstTab = find('#calr-tab-official');
    firstTab.focus();
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });

    const checklistTab = find('#calr-tab-checklist');
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    const firstCheckbox = find('.calr-checklist input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(container.textContent).toContain('1/4');

    act(() => findButtonByText(/Print Checklist/i).click());
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('redacts sensitive data across enquiries, observations, private notes, and correction flags', () => {
    clickTab('enquiry');
    const questions = find('#calr-enquiry-questions');
    setValue(questions, 'Share circular; email me at private@example.com or 9876543210');
    submitFormOf(questions);
    const draft = find('.calr-draft-preview');
    expect(draft.textContent).not.toContain('private@example.com');
    expect(draft.textContent).not.toContain('9876543210');

    clickTab('layers');
    const obsInput = find('#calr-obs-summary');
    setValue(obsInput, 'Gate board showed older notice date; Aadhaar 1234 5678 9012');
    submitFormOf(obsInput);
    expect(container.textContent).toContain('Gate board showed older notice date');
    expect(container.textContent).not.toContain('1234 5678 9012');

    const noteInput = find('#calr-private-note');
    setValue(noteInput, 'Personal reminder otp=445566 check Friday');
    submitFormOf(noteInput);
    expect(container.textContent).not.toContain('445566');

    clickTab('correction');
    const corrUrl = find('#calr-corr-url');
    const corrDetails = find('#calr-corr-details');
    setValue(corrUrl, 'https://unofficial.example.org/');
    setValue(corrDetails, 'Circular link changed.');
    submitFormOf(corrDetails);
    expect(container.textContent).toContain('must be HTTPS on an official .gov.in or .nic.in domain');

    setValue(corrUrl, 'https://portal.mcgm.gov.in/');
    submitFormOf(corrDetails);
    expect(container.textContent).toContain('awaiting_verification');
  });
});
