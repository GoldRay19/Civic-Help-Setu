// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { LanguageProvider } from '../context/LanguageContext';
import { NetworkProvider } from '../context/NetworkContext';
import { ThemeProvider } from '../context/ThemeContext';
import { LANGUAGE_KEY } from '../utils/languagePreference';
import PwdDisasterSupportPage from './PwdDisasterSupportPage';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

const setFieldValue = async (el, value) => {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
};

const renderPage = async (props = {}, initialRoute = '/pwd-disaster-support') => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <ThemeProvider>
          <AccessibilityProvider>
            <NetworkProvider>
              <LanguageProvider>
                <main>
                  <PwdDisasterSupportPage referenceDate="2026-12-19" {...props} />
                </main>
              </LanguageProvider>
            </NetworkProvider>
          </AccessibilityProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  });
};

describe('PwdDisasterSupportPage (#3744)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-high-contrast');
    document.documentElement.removeAttribute('data-font-scale');
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root.unmount();
      });
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
    }
    container = null;
    root = null;
  });

  it('renders skip links, disclaimer, accessible table headers, and integrated links', async () => {
    await renderPage();
    expect(container.querySelectorAll('.pwd-skip-link').length).toBeGreaterThanOrEqual(5);
    expect(container.textContent).toContain('never collects home addresses, GPS locations, or medical diagnoses');
    expect(container.querySelectorAll('th[scope="col"]').length).toBe(5);
    expect(container.querySelector('a[href="/disaster-relief-board"]')).not.toBeNull();
    expect(container.querySelector('a[href="/udid-journey-navigator"]')).not.toBeNull();
    expect(container.querySelector('a[href="/relief-readiness"]')).not.toBeNull();
  });

  it('supports high contrast, scalable text, plain language, and keyboard tab navigation', async () => {
    await renderPage();

    const plainBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Plain Language:')
    );
    const contrastBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('High Contrast:')
    );
    const textScaleSelect = container.querySelector('#pwd-text-scale');

    await act(async () => {
      plainBtn.click();
      contrastBtn.click();
    });
    await setFieldValue(textScaleSelect, 'xlarge');

    expect(plainBtn.getAttribute('aria-pressed')).toBe('true');
    expect(contrastBtn.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.getAttribute('data-high-contrast')).toBe('true');
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('xlarge');

    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    expect(tabs.length).toBe(5);
    await act(async () => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);
  });

  it('validates assistance guide form and surfaces lost-document and ADIP warnings', async () => {
    await renderPage();
    const stateSelect = container.querySelector('#pwd-guide-state');
    const lostSelect = container.querySelector('#pwd-guide-lost-docs');
    const deviceSelect = container.querySelector('#pwd-guide-device');
    const form = container.querySelector('#pwd-guide-form form');

    await setFieldValue(stateSelect, '');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#pwd-guide-form .pwd-alert[role="alert"]')?.textContent).toContain(
      'Select a State or Union Territory'
    );

    await setFieldValue(stateSelect, 'Kerala');
    await setFieldValue(lostSelect, 'yes');
    await setFieldValue(deviceSelect, 'yes');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const resultBox = container.querySelector('#pwd-guide-form .pwd-result-box[role="status"]');
    expect(resultBox?.textContent).toContain('UNVERIFIED');
    expect(resultBox?.textContent).toContain('2026-03-31');
    expect(resultBox?.textContent).toContain('swavlambancard.gov.in');
  });

  it('supports loading, offline, service-unavailable retry, empty recovery, and language fallback', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'hi');
    await renderPage({
      loadingOverride: true,
      offlineOverride: true,
      serviceUnavailableOverride: true,
    });

    expect(container.textContent).toContain('Language fallback active (hi)');
    expect(container.textContent).toContain('Loading disaster relief and assistive-device records');
    expect(container.textContent).toContain('Offline mode:');
    expect(container.textContent).toContain('Live portal sync unavailable:');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry sync')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(container.textContent).not.toContain('Live portal sync unavailable:');

    const queryInput = container.querySelector('#pwd-filter-query');
    await setFieldValue(queryInput, 'zzzznonexistentterm');
    expect(container.textContent).toContain('No matching PwD disaster rules found');

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset all filters')
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(container.textContent).toContain('आरपीडब्ल्यूडी');
    expect(container.textContent).toContain('Delhi DDMA Accessible Evacuation');
  });

  it('enforces privacy checks and supports checklist ticks, alert preferences, export, and delete', async () => {
    await renderPage();

    const firstCheck = container.querySelector('#pwd-check-prep_waterproof_docs');
    await act(async () => {
      firstCheck.click();
    });
    expect(container.textContent).toContain('1 of 6 ready');

    const spokenToggle = container.querySelector('#pwd-alert-spoken_readout');
    const reducedSensoryToggle = container.querySelector('#pwd-alert-reduced_sensory');
    await act(async () => {
      spokenToggle.click();
      reducedSensoryToggle.click();
    });
    const preview = container.querySelector('.pwd-alert-preview');
    expect(preview?.textContent).toContain('Screen-reader / speech synthesis button');
    expect(preview?.getAttribute('data-alert-high-contrast')).toBe('true');
    expect(preview?.getAttribute('data-reduced-sensory')).toBe('true');
    expect(container.querySelector('.pwd-disaster-page')?.getAttribute('data-reduced-sensory')).toBe('true');

    const textarea = container.querySelector('#pwd-private-note');
    const notesForm = container.querySelector('#pwd-checklist-section form');
    await setFieldValue(textarea, 'House No 12, Sector 4, 226001');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#pwd-checklist-section .pwd-alert[role="alert"]')?.textContent).toContain(
      'Blocked for privacy'
    );

    await setFieldValue(textarea, 'Spare wheelchair cushion in waterproof zip bag.');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('saved locally in this browser');

    const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Export JSON')
    );
    await act(async () => {
      exportBtn.click();
    });
    expect(container.querySelector('pre[aria-label="Exported local JSON preview"]')?.textContent).toContain(
      'Spare wheelchair cushion'
    );

    const deleteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Delete all local data')
    );
    await act(async () => {
      deleteBtn.click();
    });
    expect(container.textContent).toContain('Deleted all saved PwD disaster preparedness data');
  });

  it('recovers from async snapshot failure on Retry sync and filters invalid URL params', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Portal timeout'))
      .mockResolvedValueOnce({});

    await renderPage(
      { loadProvisionsSnapshot: loader },
      '/pwd-disaster-support?state=Delhi&category=bogus&q=9876543210'
    );

    expect(container.querySelector('#pwd-filter-state')?.value).toBe('Delhi');
    expect(container.querySelector('#pwd-filter-query')?.value).toBe('');
    expect(container.textContent).toContain('Live portal sync unavailable:');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry sync')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(loader).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain('Live portal sync unavailable:');
  });
});
