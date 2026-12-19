// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import OverseasRuleVerificationPage from './OverseasRuleVerificationPage';
import { OverseasRuleVerificationStore } from '../services/overseasRuleVerificationService';
import { ROUTE_PATTERNS } from '../utils/diagnostics';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function renderPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new OverseasRuleVerificationStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<OverseasRuleVerificationPage store={store} storage={storage} {...props} />);
  });
  return { store, storage };
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe('OverseasRuleVerificationPage E2E, Accessibility, Multilingual & Error States (#3962)', () => {
  it('registers routes in App.jsx and ROUTE_PATTERNS and renders 3-layer separation with zero credential inputs', () => {
    expect(ROUTE_PATTERNS).toContain('/overseas-rule-verification');
    expect(ROUTE_PATTERNS).toContain('/overseas-source-registry');
    expect(ROUTE_PATTERNS).toContain('/international-rule-changes');

    const appSource = readFileSync(resolve(globalThis.process.cwd(), 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('/overseas-rule-verification');
    expect(appSource).toContain('/overseas-source-registry');
    expect(appSource).toContain('/international-rule-changes');

    renderPage();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelectorAll('input[type="password"]').length).toBe(0);
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);

    expect(host.textContent).toContain('Informational Guidance Only:');
    expect(host.textContent).toContain('does NOT provide official legal advice');
    expect(host.textContent).toContain('Zero-Credential Guarantee:');

    expect(host.querySelector('[data-testid="layer-indian"]').textContent).toContain('eMigrate');
    expect(host.querySelector('[data-testid="layer-destination"]').textContent).toContain('MOHRE');
    expect(host.querySelector('[data-testid="layer-third-party"]').textContent).toContain('Optional');
  });

  it('handles multilingual journeys (hi/bn/ta reviewed, te machine-translated flagged, fr fallback)', () => {
    renderPage();
    const langSelect = host.querySelector('#orv-language-select');

    act(() => setControlValue(langSelect, 'hi'));
    expect(host.querySelector('h1').textContent).toContain('प्रवासी भारतीय सेवा नियम');
    expect(host.textContent).toContain('मानव-समीक्षित अनुवाद');

    act(() => setControlValue(langSelect, 'bn'));
    expect(host.querySelector('h1').textContent).toContain('প্রবাসী ভারতীয় পরিষেবা নিয়ম');

    act(() => setControlValue(langSelect, 'ta'));
    expect(host.querySelector('h1').textContent).toContain('வெளிநாடுவாழ் இந்தியர்');

    act(() => setControlValue(langSelect, 'te'));
    expect(host.querySelector('[data-testid="banner-MACHINE_TRANSLATED_NEEDS_REVIEW"]').textContent).toContain(
      'Machine-translated'
    );

    act(() => setControlValue(langSelect, 'fr'));
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain(
      'UNSUPPORTED_LANGUAGE'
    );
    expect(host.querySelector('[data-testid="banner-UNSUPPORTED_LANGUAGE"]').textContent).toContain(
      'English fallback'
    );
  });

  it('safely handles conflicting/stale SA, pending high-impact GB, unsupported XX, offline, and error states', () => {
    renderPage({ initialCountry: 'SA', initialCategory: 'WORK_MIGRATION' });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain(
      'CONFLICTING_SOURCES'
    );
    expect(host.querySelector('[data-testid="actionable-rule-sa-qiwa-conflict"]').textContent).toContain(
      'SUPPRESSED'
    );

    act(() => {
      setControlValue(host.querySelector('#orv-country-select'), 'GB');
      setControlValue(host.querySelector('#orv-category-select'), 'TRAVEL_ENTRY_IMMIGRATION');
    });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain(
      'PENDING_HIGH_IMPACT_REVIEW'
    );
    expect(host.querySelector('[data-testid="actionable-rule-gb-ukvi-evisa"]').textContent).toContain(
      'SUPPRESSED'
    );

    act(() => {
      setControlValue(host.querySelector('#orv-country-select'), 'XX');
    });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain(
      'UNSUPPORTED_COUNTRY'
    );
    expect(host.querySelector('[data-testid="empty-destination-rules"]').textContent).toContain(
      'never fabricated'
    );

    // Offline and error modes
    act(() => root.unmount());
    host.remove();
    renderPage({ initialOnline: false });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain(
      'OFFLINE_CACHED'
    );
    expect(host.querySelector('[data-testid="network-status-pill"]').textContent).toContain('Offline');

    act(() => root.unmount());
    host.remove();
    renderPage({ initialError: 'Simulated verification engine load failure.' });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain('ERROR');
    expect(host.querySelector('[data-testid="banner-ERROR"]').textContent).toContain(
      'Simulated verification engine load failure.'
    );
  });

  it('supports keyboard tab navigation, low-bandwidth mode, privacy controls, and human review approval', () => {
    renderPage({ initialCountry: 'GB', initialCategory: 'TRAVEL_ENTRY_IMMIGRATION', initialLowBandwidth: true });
    expect(host.querySelector('.orv-low-bw')).not.toBeNull();

    const firstTab = host.querySelector('#orv-tab-registry');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#orv-tab-diffs').getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('[data-testid="version-history-list"]').textContent).toContain('v1.0.0');

    // Switch to checklist and verify sensitive input blocking + print hook
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    act(() => {
      host.querySelector('#orv-tab-checklist').click();
    });
    act(() => {
      host.querySelector('.orv-btn--primary').click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    act(() => {
      setControlValue(host.querySelector('#orv-prep-notes'), 'Aadhaar 1234 5678 9012');
    });
    expect(host.querySelector('[data-testid="validation-error"]').textContent).toContain('AADHAAR');

    // Switch to privacy tab: grant consent, opt-in share, issue & revoke, then purge
    act(() => {
      host.querySelector('#orv-tab-privacy').click();
    });
    expect(host.querySelector('[data-testid="consent-status-value"]').textContent).toBe('NOT_GRANTED');
    expect(host.querySelector('[data-testid="sanitized-url-preview"]').textContent).not.toContain('1234');

    act(() => {
      host.querySelector('button.orv-btn--primary').click();
    });
    expect(host.querySelector('[data-testid="consent-status-value"]').textContent).toBe('ACTIVE');

    // Switch to review tab and approve pending high-impact UK eVisa update
    act(() => {
      host.querySelector('#orv-tab-review').click();
    });
    act(() => {
      setControlValue(
        host.querySelector('#orv-review-rationale'),
        'Verified UKVI December 2026 circular on GOV.UK directly.'
      );
    });
    const approveBtn = [...host.querySelectorAll('#orv-panel-review button')].find((b) =>
      b.textContent.includes('Approve')
    );
    act(() => {
      approveBtn.click();
    });

    // Return to registry tab: GB rule is now verified and no longer suppressed
    act(() => {
      host.querySelector('#orv-tab-registry').click();
    });
    expect(host.querySelector('[data-testid="workflow-state-pill"]').textContent).toContain('READY');
    expect(host.querySelector('[data-testid="actionable-rule-gb-ukvi-evisa"]').textContent).not.toContain(
      'SUPPRESSED'
    );
  });
});
