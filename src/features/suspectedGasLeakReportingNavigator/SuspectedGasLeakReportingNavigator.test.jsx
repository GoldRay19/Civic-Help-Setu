// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import SuspectedGasLeakReportingNavigator from './SuspectedGasLeakReportingNavigator.jsx';
import { STORAGE_KEY } from './schema.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function setNativeValue(element, value) {
  const proto = Object.getPrototypeOf(element);
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function renderNavigator(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <SuspectedGasLeakReportingNavigator referenceDate="2026-12-30" {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe('SuspectedGasLeakReportingNavigator UI workflows', () => {
  it('renders emergency contacts, single h1, scope notice, and non-technical disclaimer', () => {
    renderNavigator();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('a[href="tel:112"]')).toBeTruthy();
    expect(host.querySelector('a[href="tel:1906"]')).toBeTruthy();
    expect(host.textContent).toContain('does not provide technical repair');
    expect(host.textContent).toContain('Stale-data warning');
  });

  it('separates routine billing mode from emergencies and shows non-dialable outdated warnings', () => {
    renderNavigator();

    const situationSelect = host.querySelector('#sgl-situation');
    act(() => {
      setNativeValue(situationSelect, 'routine_billing_or_meter');
    });
    expect(host.textContent).toContain('do NOT use emergency leak lines');
    expect(host.querySelector('[data-channel-id="src-nch-1915"]')).toBeTruthy();
    expect(host.querySelector('[data-channel-id="src-erss-112"]')).toBeNull();

    // Switch back to emergency + Gujarat Gas + show outdated warnings
    act(() => {
      setNativeValue(situationSelect, 'active_smell_or_sound');
      setNativeValue(host.querySelector('#sgl-gas-type'), 'png_cgd');
      setNativeValue(host.querySelector('#sgl-jurisdiction'), 'gujarat_ggl');
    });

    const outdatedCard = host.querySelector('[data-channel-id="src-outdated-ggl-thirdparty"]');
    expect(outdatedCard).toBeTruthy();
    expect(outdatedCard.textContent).toContain('1800-233-3000');
    expect(outdatedCard.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('supports keyboard tab navigation, empty state recovery, loading state, and error boundary', () => {
    renderNavigator();

    // Empty state via unmatched filter
    const search = host.querySelector('#sgl-search');
    act(() => {
      setNativeValue(search, 'zzzz-no-match-999');
    });
    expect(host.textContent).toContain('No matching utility records found');
    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset lookup filters')
    );
    act(() => resetBtn.click());
    expect(host.querySelector('[data-channel-id="src-erss-112"]')).toBeTruthy();

    // Keyboard tab navigation (ArrowRight -> followup, End -> sources, Home -> lookup)
    const firstTab = host.querySelector('#sgl-tab-lookup');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#sgl-tab-followup').getAttribute('aria-selected')).toBe('true');

    // Follow-up reference masking (never saved to localStorage)
    act(() => {
      setNativeValue(host.querySelector('#sgl-followup-ref'), 'CMP-2026-98421');
    });
    expect(host.textContent).toContain('****8421');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Jump to Offline Card tab and trigger print
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    act(() => {
      host.querySelector('#sgl-tab-offline').click();
    });
    const printBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print emergency card')
    );
    act(() => printBtn.click());
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Personal data included: NONE.');

    // Jump to Sources tab via End key and submit redacted correction draft
    act(() => {
      host.querySelector('#sgl-tab-offline').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#sgl-tab-sources').getAttribute('aria-selected')).toBe('true');
    act(() => {
      setNativeValue(host.querySelector('#sgl-corr-url'), 'http://insecure.example.com');
      setNativeValue(host.querySelector('#sgl-corr-desc'), 'Phone 9876543210 was wrong on listing.');
      host.querySelector('#sgl-corr-desc').form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Only credential-free HTTPS URLs');

    act(() => {
      setNativeValue(host.querySelector('#sgl-corr-url'), 'https://www.pngrb.gov.in/');
      host.querySelector('#sgl-corr-desc').form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Redacted draft ready');
    const draftPre = host.querySelector('.sgl-draft-output pre');
    expect(draftPre).toBeTruthy();
    expect(draftPre.textContent).toContain('[REDACTED_PHONE]');
    expect(draftPre.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('Official source unavailable');

    // Clean unmount before testing loading and error states
    act(() => root.unmount());
    host.remove();

    renderNavigator({ initialLoading: true });
    expect(host.textContent).toContain('Loading official gas safety catalog');

    act(() => root.unmount());
    host.remove();

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderNavigator({ forceError: true });
    expect(host.textContent).toContain('Unable to display Gas Leak Navigator');
    expect(host.querySelector('a[href="tel:112"]')).toBeTruthy();
    expect(host.querySelector('a[href="tel:1906"]')).toBeTruthy();
    errSpy.mockRestore();
  });

  it('switches interface language to Hindi and toggles plain-language mode and opt-in storage', () => {
    renderNavigator();

    const hiBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('हिन्दी')
    );
    act(() => hiBtn.click());
    expect(host.querySelector('h1').textContent).toContain('संदिग्ध गैस रिसाव');
    expect(host.textContent).toContain('केवल इंटरफ़ेस लेबल हिन्दी में हैं');

    const plainBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('सरल भाषा मोड: बंद')
    );
    act(() => plainBtn.click());
    expect(plainBtn.getAttribute('aria-pressed')).toBe('true');

    const enableSave = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('चयन स्थानीय रूप से सहेजें')
    );
    act(() => enableSave.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    const disableSave = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('बंद करें और सहेजा डेटा हटाएँ')
    );
    act(() => disableSave.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
