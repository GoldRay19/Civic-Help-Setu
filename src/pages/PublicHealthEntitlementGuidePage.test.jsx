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
import PublicHealthEntitlementGuidePage from './PublicHealthEntitlementGuidePage';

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

const renderPage = async (props = {}, initialRoute = '/public-health-insurance-guide') => {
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
                <PublicHealthEntitlementGuidePage referenceDate="2026-12-19" {...props} />
              </LanguageProvider>
            </NetworkProvider>
          </AccessibilityProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
  });
};

describe('PublicHealthEntitlementGuidePage', () => {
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

  it('renders semantic landmarks, skip links, certification-vs-insurance matrix, and existing guide integrations', async () => {
    await renderPage();
    expect(container.querySelector('main')).not.toBeNull();
    expect(container.querySelectorAll('.ph-entitlement-skip-link').length).toBeGreaterThanOrEqual(5);
    expect(container.querySelectorAll('th[scope="col"]').length).toBe(4);
    expect(container.textContent).toContain('does NOT automatically qualify you');
    expect(container.querySelector('a[href="/niramaya-guide"]')).not.toBeNull();
    expect(container.querySelector('a[href="/services/ayushman-bharat-card"]')).not.toBeNull();
    expect(container.querySelector('a[href="/udid-journey-navigator"]')).not.toBeNull();
    expect(container.querySelector('a[href="/early-intervention-directory"]')).not.toBeNull();
  });

  it('supports plain-language, scalable-text, high-contrast, and screen-reader read-aloud controls', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak: speakMock, cancel: cancelMock });
    vi.stubGlobal('SpeechSynthesisUtterance', function MockUtterance(text) {
      this.text = text;
    });

    await renderPage();

    const plainBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Plain Language:')
    );
    const scaleBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Text Size:')
    );
    const contrastBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('High Contrast:')
    );
    const speakBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Read Summary Aloud')
    );

    await act(async () => {
      plainBtn.click();
      scaleBtn.click();
      contrastBtn.click();
      speakBtn.click();
    });

    expect(plainBtn.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.getAttribute('data-font-scale')).toBe('large');
    expect(document.documentElement.getAttribute('data-high-contrast')).toBe('true');
    expect(contrastBtn.getAttribute('aria-pressed')).toBe('true');
    expect(speakMock).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });

  it('validates pathway checker form and enforces non-automatic insurance qualification', async () => {
    await renderPage();
    const form = container.querySelector('#entitlement-checker form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#entitlement-checker .ph-entitlement-alert[role="alert"]')?.textContent).toContain(
      'Select a disability category'
    );

    await setFieldValue(container.querySelector('#checker-cert-status'), 'udid_40_plus');
    await setFieldValue(container.querySelector('#checker-disability-group'), 'other_rpwd_21');
    await setFieldValue(container.querySelector('#checker-household-context'), 'none_of_above');
    await setFieldValue(container.querySelector('#checker-state'), 'Assam');

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const result = container.querySelector('#entitlement-checker .ph-entitlement-result-box[role="status"]');
    expect(result?.textContent).toContain('Disability certification alone does NOT grant AB-PMJAY eligibility');
    expect(result?.textContent).toContain('Niramaya covers only Autism, Cerebral Palsy');
    expect(result?.textContent).toContain('currently unverified in this guide');
  });

  it('filters by jurisdiction, displays stale/expired/paused/unavailable/unverified states, and handles empty recovery', async () => {
    await renderPage({ referenceDate: '2028-01-01' });
    expect(container.textContent).toContain('Needs re-verification (stale)');
    expect(container.textContent).toContain('Expired');
    expect(container.textContent).toContain('Paused');
    expect(container.textContent).toContain('Unavailable');
    expect(container.textContent).toContain('Unverified / Awaiting verification');

    const stateSelect = container.querySelector('#filter-state');
    await setFieldValue(stateSelect, 'West Bengal');
    expect(container.textContent).toContain('Swasthya Sathi');
    expect(container.textContent).not.toContain('CMCHIS');

    await setFieldValue(stateSelect, 'Goa');
    expect(container.textContent).toContain('Unverified / Unavailable state implementation record (Goa)');

    const searchInput = container.querySelector('#filter-query');
    await setFieldValue(searchInput, 'zzzznonexistent999');
    expect(container.textContent).toContain('No matching rules or state implementation records found');

    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset all filters')
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(container.textContent).toContain('Swasthya Sathi');
  });

  it('renders loading, offline, service-unavailable retry, and language fallback states', async () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'hi');
    const failingLoader = vi.fn().mockRejectedValue(new Error('Network down'));

    await renderPage({
      loadingOverride: true,
      offlineOverride: true,
      loadEntitlementSnapshot: failingLoader,
    });

    expect(container.textContent).toContain('Loading public health insurance rules');
    expect(container.textContent).toContain('Offline mode:');
    expect(container.textContent).toContain('Live verification sync unavailable:');
    expect(container.textContent).toContain('Language fallback active (hi)');
  });

  it('enforces privacy boundaries in search, share URL, checklist, and local notes delete/export', async () => {
    await renderPage();

    const searchInput = container.querySelector('#filter-query');
    await setFieldValue(searchInput, '9876543210');
    expect(container.querySelector('#entitlement-rules .ph-entitlement-alert[role="alert"]')?.textContent).toContain(
      'Do not enter Aadhaar, UDID numbers'
    );

    const checkBox = container.querySelector('#entitlement-check-separate_udid_and_insurance');
    await act(async () => {
      checkBox.click();
    });
    expect(container.textContent).toContain('1 of 5 ready');

    const textarea = container.querySelector('#entitlement-private-note');
    await setFieldValue(textarea, 'UDID DL0123456789012345');
    const notesForm = container.querySelector('#entitlement-notes form');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('#entitlement-notes .ph-entitlement-alert[role="alert"]')?.textContent).toContain(
      'Do not store Aadhaar, UDID numbers'
    );

    await setFieldValue(textarea, 'Verified SECC list with Ayushman Mitra.');
    await act(async () => {
      notesForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Private preparation notes saved locally');

    const shareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Share safe link')
    );
    await act(async () => {
      shareBtn.click();
    });
    expect(container.textContent).toContain('Excluded private/sensitive fields');

    const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Export JSON')
    );
    await act(async () => {
      exportBtn.click();
    });
    expect(container.querySelector('#entitlement-export-preview')?.value).toContain(
      'Verified SECC list with Ayushman Mitra.'
    );

    const deleteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Delete all local data')
    );
    await act(async () => {
      deleteBtn.click();
    });
    expect(container.textContent).toContain('Deleted all local health entitlement notes');
    expect(container.textContent).toContain('0 of 5 ready');
  });
});
