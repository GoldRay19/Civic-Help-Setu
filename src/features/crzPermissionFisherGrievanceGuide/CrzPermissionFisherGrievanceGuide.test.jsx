// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import CrzPermissionFisherGrievanceGuide from './CrzPermissionFisherGrievanceGuide.jsx';
import { STORAGE_KEY, clearAllGuideData } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function renderGuide(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <CrzPermissionFisherGrievanceGuide {...props} />
      </MemoryRouter>
    );
  });
}

function setInputValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function setSelectValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('CrzPermissionFisherGrievanceGuide UI, accessibility & states', () => {
  beforeEach(() => {
    clearAllGuideData();
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('renders non-government boundary, emergency redirect, 4-tier routing, and point-of-use official links', async () => {
    await renderGuide();
    const text = host.textContent;
    expect(text).toContain('CRZ Permission & Fisher Community Grievance Guide');
    expect(text).toContain('Information & Navigation Aid Only — Not a Government Service');
    expect(text).toContain('112');
    expect(text).toContain('Four-Tier Authority Routing');
    expect(text).toContain('MCZMA');
    expect(text).toContain('Last Verified:');
    expect(host.querySelector('a[href="https://mczma.gov.in/"]')).not.toBeNull();
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, Home, End)', async () => {
    await renderGuide();
    const guideTab = host.querySelector('#crzfg-tab-guide');
    expect(guideTab.getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      guideTab.focus();
      guideTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#crzfg-tab-documents').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host.querySelector('#crzfg-tab-documents').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true })
      );
    });
    expect(host.querySelector('#crzfg-tab-correction').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host.querySelector('#crzfg-tab-correction').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true })
      );
    });
    expect(host.querySelector('#crzfg-tab-guide').getAttribute('aria-selected')).toBe('true');
  });

  it('updates jurisdiction guidance for unlisted Island UT and emergency urgency', async () => {
    await renderGuide();
    await act(async () => {
      setSelectValue(host.querySelector('#crzfg-state'), 'unlisted');
      setSelectValue(host.querySelector('#crzfg-urgency'), 'immediate_safety_emergency');
    });
    expect(host.textContent).toContain('IPZ/ICRZ');
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    expect(host.textContent).toContain('Do NOT rely on a permission guide');
  });

  it('renders loading, offline, error/retry, and empty states cleanly', async () => {
    await renderGuide({ initialLoading: true });
    expect(host.textContent).toContain('Loading coastal guidance catalog');
    act(() => root.unmount());
    host.remove();

    await renderGuide({ initialOffline: true });
    expect(host.querySelector('[data-testid="offline-banner"]')).not.toBeNull();
    act(() => root.unmount());
    host.remove();

    await renderGuide({ initialError: 'Simulated read failure' });
    expect(host.textContent).toContain('Guidance catalog unavailable');
    const retryBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Retry'));
    await act(async () => {
      retryBtn.click();
    });
    expect(host.textContent).toContain('Four-Tier Authority Routing');
    act(() => root.unmount());
    host.remove();

    await renderGuide({ initialTab: 'sources' });
    expect(host.textContent).toContain('illustrative_demo');
    await act(async () => {
      setInputValue(host.querySelector('#crzfg-source-search'), 'zzz-no-match-999');
    });
    expect(host.textContent).toContain('No matching official sources');
  });

  it('enforces validation and saves only redacted notes & masked references locally', async () => {
    await renderGuide({ initialTab: 'tracker' });
    const form = host.querySelector('form');

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Confirm that you understand notes stay local');

    await act(async () => {
      setInputValue(host.querySelector('#crzfg-case-ref'), 'ACK-2026-6543');
      setInputValue(host.querySelector('#crzfg-case-note'), 'Call 9876543210 about Survey No. 12/B');
      host.querySelector('#crzfg-privacy-ack').click();
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(host.textContent).toContain('6543');
    expect(host.textContent).not.toContain('ACK-2026-6543');
    expect(host.textContent).not.toContain('9876543210');
    const stored = window.localStorage.getItem(STORAGE_KEY) || '';
    expect(stored).not.toContain('9876543210');
    expect(stored).not.toContain('ACK-2026');
  });

  it('toggles Hindi labels and validates correction reports', async () => {
    await renderGuide({ initialTab: 'correction' });
    const hiBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('हिन्दी'));
    await act(async () => {
      hiBtn.click();
    });
    expect(host.textContent).toContain('सीआरजेड अनुमति एवं मछुआरा समुदाय शिकायत मार्गदर्शिका');

    const form = host.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Choose the source or authority entry');
  });
});
