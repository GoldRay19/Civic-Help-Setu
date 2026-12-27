// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PedestrianCrossingSignalFaultHub from './PedestrianCrossingSignalFaultHub.jsx';
import { SAMPLE_SIGNAL_FAULT_NOTICES } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
  };
}

function setInputValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function setSelectValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function renderHub(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <PedestrianCrossingSignalFaultHub storage={createMemoryStorage()} {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('PedestrianCrossingSignalFaultHub integration (#6110)', () => {
  it('renders disclaimer, cross-links to existing workspaces, approved/superseded/conflicting/stale/unavailable states', () => {
    const el = renderHub();

    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('Not a government authority');
    expect(el.innerHTML).toContain('href="/signal-outage-reports"');
    expect(el.innerHTML).toContain('href="/pedestrian-barrier-map"');
    expect(el.textContent).toContain('South Plaza Signalised Crossing');

    // Select amended notice PCS-2026-202
    const amendedBtn = Array.from(el.querySelectorAll('.pcsf-notice-item')).find((b) =>
      b.textContent.includes('PCS-2026-202'),
    );
    act(() => amendedBtn.click());
    expect(amendedBtn.getAttribute('aria-pressed')).toBe('true');
    expect(el.textContent).toContain('East Covered Walkway Signalised Crossing');
    expect(el.textContent).toContain('Superseded — do not use');

    // Select conflicting notice PCS-2026-301
    const conflictBtn = Array.from(el.querySelectorAll('.pcsf-notice-item')).find((b) =>
      b.textContent.includes('PCS-2026-301'),
    );
    act(() => conflictBtn.click());
    expect(el.textContent).toContain('Conflicting notices flagged for review');

    // Select unavailable + incomplete + stale notice PCS-2026-501
    const unavailableBtn = Array.from(el.querySelectorAll('.pcsf-notice-item')).find((b) =>
      b.textContent.includes('PCS-2026-501'),
    );
    act(() => unavailableBtn.click());
    expect(el.textContent).toContain('Official source unavailable');
    expect(el.textContent).toContain('Incomplete record metadata');
    expect(el.textContent).toContain('Stale verification warning');
  });

  it('supports keyboard tab navigation across all 5 tabs and separates jurisdiction rules', () => {
    const el = renderHub();
    const noticesTab = el.querySelector('#pcsf-tab-notices');
    act(() => {
      noticesTab.focus();
      noticesTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const rulesTab = el.querySelector('#pcsf-tab-rules');
    expect(rulesTab.getAttribute('aria-selected')).toBe('true');
    expect(el.textContent).toContain('National Rules & Responsibilities');
    expect(el.textContent).toContain('State Rules & Responsibilities');
    expect(el.textContent).toContain('District Rules & Responsibilities');
    expect(el.textContent).toContain('Municipal Rules & Responsibilities');
    expect(el.textContent).toContain('Agency-specific Rules & Responsibilities');
    expect(el.textContent).toContain('https://112.gov.in/');
  });

  it('completes guided citizen journey with progress indicator, duplicate detection, PII redaction, draft save, and print summary', () => {
    const store = createMemoryStorage();
    const el = renderHub({ storage: store });
    const guideTab = el.querySelector('#pcsf-tab-guide');
    act(() => guideTab.click());

    expect(el.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('25');

    // Step 1
    setInputValue(el.querySelector('#pcsf-draft-crossing'), 'Metro Station East Junction Pedestrian Crossing');
    setInputValue(el.querySelector('#pcsf-draft-landmark'), 'East Gate Plaza');

    const nextBtn = () =>
      Array.from(el.querySelectorAll('button')).find((b) => b.textContent.includes('Next step'));
    act(() => nextBtn().click());

    // Step 2
    expect(el.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('50');
    setSelectValue(el.querySelector('#pcsf-draft-fault'), 'audible_signal_silent');
    setInputValue(el.querySelector('#pcsf-draft-direction'), 'East arm north-south');
    const firstChecklist = el.querySelector('.pcsf-checklist-item input[type="checkbox"]');
    act(() => firstChecklist.click());
    act(() => nextBtn().click());

    // Step 3: duplicate warning + sensitive data warning
    expect(el.textContent).toContain('Possible matching record(s) found');
    expect(el.textContent).toContain('PCS-2026-101');
    setInputValue(el.querySelector('#pcsf-draft-notes'), 'Silent tone. OTP 991122 phone 9876543210');
    expect(el.textContent).toContain('Sensitive data detected — will be redacted');
    act(() => nextBtn().click());

    // Step 4: save local draft & verify print + redaction
    const saveBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save local draft'),
    );
    act(() => saveBtn.click());
    expect(el.textContent).toContain('Local draft saved');
    expect(el.textContent).toContain('NOT an official submission');
    expect(el.textContent).not.toContain('991122');
    expect(el.textContent).not.toContain('9876543210');

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const printBtn = Array.from(el.querySelectorAll('#pcsf-panel-guide button')).find((b) =>
      b.textContent.includes('Print summary'),
    );
    act(() => printBtn.click());
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('recovers a previously saved draft and supports role-gated reviewer notes with audit history', () => {
    const preloaded = createMemoryStorage({
      chs_pcsf_draft_v1: JSON.stringify({
        id: 'DRAFT-LOCAL',
        crossingName: 'Market Square Crossing',
        landmark: 'Clocktower',
        jurisdictionLevel: 'municipal',
        faultType: 'countdown_blank',
        observedDate: '2026-12-26',
        direction: 'South arm',
        notes: 'Recovered note',
        checkedEvidenceIds: [],
        currentStep: 0,
      }),
    });
    const el = renderHub({ storage: preloaded });

    act(() => el.querySelector('#pcsf-tab-guide').click());
    expect(el.textContent).toContain('Draft recovered from this browser');
    expect(el.querySelector('#pcsf-draft-crossing').value).toBe('Market Square Crossing');

    // Audit tab: resident cannot submit; reviewer can
    act(() => el.querySelector('#pcsf-tab-audit').click());
    const submitBtn = el.querySelector('#pcsf-panel-audit button[type="submit"]');
    expect(submitBtn.disabled).toBe(true);

    setSelectValue(el.querySelector('#pcsf-role'), 'reviewer');
    expect(submitBtn.disabled).toBe(false);

    setInputValue(
      el.querySelector('#pcsf-review-note'),
      'Verify stale link; omit phone 9876543210',
    );
    act(() => {
      el.querySelector('#pcsf-panel-audit form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    expect(el.textContent).toContain('automatically redacted before saving');
    expect(el.textContent).toContain('User-entered — not official');
    expect(el.textContent).not.toContain('9876543210');
  });

  it('handles offline, empty filter recovery, retry after error, and language switching', async () => {
    let attempts = 0;
    const loadNoticesFn = vi.fn(async ({ simulateFailure }) => {
      attempts += 1;
      if (simulateFailure) throw new Error('Feed unreachable');
      return SAMPLE_SIGNAL_FAULT_NOTICES;
    });

    const el = renderHub({ initialOffline: true, loadNoticesFn });
    expect(el.textContent).toContain('Offline mode');

    // Empty filter recovery
    setInputValue(el.querySelector('#pcsf-search'), 'no-such-crossing-999');
    expect(el.textContent).toContain('No crossing notices match these filters');
    const resetBtn = Array.from(el.querySelectorAll('.pcsf-state-box button')).find((b) =>
      b.textContent.includes('Reset filters'),
    );
    act(() => resetBtn.click());
    expect(el.querySelectorAll('.pcsf-notice-item').length).toBe(SAMPLE_SIGNAL_FAULT_NOTICES.length);

    // Language switch to Hindi and Marathi
    setSelectValue(el.querySelector('#pcsf-language'), 'hi');
    expect(el.querySelector('h1').textContent).toContain('पैदल क्रॉसिंग सिग्नल खराबी');
    setSelectValue(el.querySelector('#pcsf-language'), 'mr');
    expect(el.querySelector('h1').textContent).toContain('पादचारी क्रॉसिंग सिग्नल बिघाड');

    // Error and retry
    const simBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Simulate source failure'),
    );
    await act(async () => simBtn.click());
    expect(el.textContent).toContain('Feed unreachable');

    const retryBtn = Array.from(el.querySelectorAll('.pcsf-state-box button')).find((b) =>
      b.textContent.includes('Retry loading notices'),
    );
    await act(async () => retryBtn.click());
    expect(attempts).toBe(2);
    expect(el.querySelectorAll('.pcsf-notice-item').length).toBe(SAMPLE_SIGNAL_FAULT_NOTICES.length);
  });
});
