// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AccessibilityProvider } from '../context/AccessibilityContext';
import { LanguageProvider } from '../context/LanguageContext';
import { NetworkProvider } from '../context/NetworkContext';
import { ThemeProvider } from '../context/ThemeContext';
import { LANGUAGE_KEY } from '../utils/languagePreference';
import DisabilityTaxDeductionPage from './DisabilityTaxDeductionPage';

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

const renderPage = async (props = {}, initialRoute = '/disability-tax-deduction') => {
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
                <DisabilityTaxDeductionPage referenceDate="2026-12-19" {...props} />
              </LanguageProvider>
            </NetworkProvider>
          </AccessibilityProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  });
};

describe('DisabilityTaxDeductionPage (#3740)', () => {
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

  it('renders landmarks, skip links, deduction vs cash distinction, worked examples, and accessibility controls', async () => {
    await renderPage();
    expect(container.querySelector('main')).not.toBeNull();
    expect(container.querySelectorAll('.dtax-skip-link').length).toBeGreaterThanOrEqual(6);
    expect(container.querySelectorAll('th[scope="col"]').length).toBe(3);
    expect(container.textContent).toContain('NOT a cash grant or direct bank payout');
    expect(container.textContent).toContain('Illustrative Examples with Caveats');
    expect(container.querySelector('a[href="/caregiver-benefits"]')).not.toBeNull();
    expect(container.querySelector('a[href="/udid-journey-navigator"]')).not.toBeNull();

    // Test high-contrast and scalable-text controls
    const textBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Text Size:')
    );
    const contrastBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('High Contrast')
    );
    await act(async () => {
      textBtn.click();
      contrastBtn.click();
    });
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
    expect(document.documentElement.getAttribute('data-high-contrast')).toBe('true');
  });

  it('supports keyboard arrow navigation across Tax-Year tabs', async () => {
    await renderPage();
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Sections 154 & 127');

    await act(async () => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('AY 2023-24');
  });

  it('validates preparedness form and surfaces regime, certificate, and cash-distinction caveats', async () => {
    await renderPage();
    const form = container.querySelector('#dtax-preparedness form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#dtax-preparedness .dtax-alert[role="alert"]')?.textContent).toContain(
      'Select whether the deduction is for yourself'
    );

    await setFieldValue(container.querySelector('#dtax-claim-role'), 'dependant_80dd');
    await setFieldValue(container.querySelector('#dtax-severity'), 'severe_80_plus');
    await setFieldValue(container.querySelector('#dtax-cert-status'), 'form_10ia_valid');
    await setFieldValue(container.querySelector('#dtax-regime'), 'old_regime');
    await setFieldValue(container.querySelector('#dtax-income-band'), 'below_tax_threshold');

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    const result = container.querySelector('#dtax-preparedness .dtax-result-box[role="status"]');
    expect(result?.textContent).toContain('Section 80DD');
    expect(result?.textContent).toContain('₹1,25,000');
    expect(result?.textContent).toContain('₹0 cash refund');
  });

  it('filters by jurisdiction and flags stale or unverified records transparently', async () => {
    await renderPage({ referenceDate: '2028-01-01' });
    expect(container.textContent).toContain('Needs re-verification');

    const stateSelect = container.querySelector('#dtax-filter-state');
    await setFieldValue(stateSelect, 'Ladakh');
    expect(container.textContent).toContain('Dedicated Regional Aaykar Sampark Kendra Schedule Unavailable');

    await setFieldValue(stateSelect, 'Assam');
    expect(container.textContent).toContain('Awaiting verification');
  });

  it('handles loading, empty, offline, and service-unavailable states with retry recovery', async () => {
    await renderPage({
      loadingOverride: true,
      offlineOverride: true,
      serviceUnavailableOverride: true,
    });
    expect(container.textContent).toContain('Loading tax deduction guidance');
    expect(container.textContent).toContain('Offline mode:');
    expect(container.textContent).toContain('Live portal verification check unavailable');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry portal check')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(container.textContent).not.toContain('Live portal verification check unavailable');

    const searchInput = container.querySelector('#dtax-filter-query');
    await setFieldValue(searchInput, 'zzzznonexistentterm');
    expect(container.textContent).toContain('No matching disability tax rules found');

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset all filters')
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(container.textContent).toContain('Section 80U');
  });

  it('renders language fallback notice for non-English locales', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'ta');
    await renderPage();
    expect(container.textContent).toContain('Language fallback active (ta)');
    expect(container.textContent).toContain('English only, not translated');
  });

  it('enforces consent-gated local storage, PII blocking in search & notes, and export/delete controls', async () => {
    await renderPage();

    // PII blocked in search
    const searchInput = container.querySelector('#dtax-filter-query');
    await setFieldValue(searchInput, 'ABCDE1234F');
    expect(container.querySelector('#dtax-rules .dtax-alert[role="alert"]')?.textContent).toContain(
      'Do not enter PAN'
    );

    // Notes blocked without consent
    const notesForm = container.querySelector('#dtax-notes form');
    await setFieldValue(container.querySelector('#dtax-private-note'), 'Valid prep note.');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#dtax-notes .dtax-alert[role="alert"]')?.textContent).toContain(
      'storage consent checkbox'
    );

    // Grant consent and check PII blocking
    const consentCheckbox = container.querySelector('#dtax-storage-consent');
    await act(async () => {
      consentCheckbox.click();
    });
    await setFieldValue(container.querySelector('#dtax-private-note'), 'PAN ABCDE1234F');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#dtax-notes .dtax-alert[role="alert"]')?.textContent).toContain(
      'Do not store PAN'
    );

    // Save non-PII note and toggle checklist
    await setFieldValue(container.querySelector('#dtax-private-note'), 'Check Form 10-IA date before July.');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Private tax preparation notes saved locally');

    await act(async () => {
      container.querySelector('#dtax-check-tax_year_and_act').click();
    });
    expect(container.textContent).toContain('1 of 8 ready');

    // Delete all local notes
    const deleteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Delete all local notes')
    );
    await act(async () => {
      deleteBtn.click();
    });
    expect(container.textContent).toContain('Deleted all local tax preparation notes');
  });
});
