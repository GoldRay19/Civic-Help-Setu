// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import InternationalServicesAccessPage from './InternationalServicesAccessPage';
import { InternationalServicesReviewStore } from '../services/internationalServicesAccessService';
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

function renderAccessPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new InternationalServicesReviewStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<InternationalServicesAccessPage store={store} storage={storage} {...props} />);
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

describe('InternationalServicesAccessPage E2E, Accessibility & Low-Bandwidth Tests (#3963)', () => {
  it('registers routes in App.jsx and ROUTE_PATTERNS and renders informational & privacy guardrails', () => {
    expect(ROUTE_PATTERNS).toContain('/international-services');
    expect(ROUTE_PATTERNS).toContain('/international-services-access');
    expect(ROUTE_PATTERNS).toContain('/overseas-services-guide');

    const appSource = readFileSync(resolve(globalThis.process.cwd(), 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('/international-services');
    expect(appSource).toContain('/international-services-access');
    expect(appSource).toContain('/overseas-services-guide');

    renderAccessPage();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelector('main')).not.toBeNull();
    expect(host.textContent).toContain('Informational Guidance Only:');
    expect(host.textContent).toContain('does NOT issue passports, visas');
    expect(host.textContent).toContain('Zero-Credential & Data Minimisation Policy:');

    // Strict 3-layer separation visible
    expect(host.querySelector('[data-testid="layer-indian"]').textContent).toContain('eMigrate');
    expect(host.querySelector('[data-testid="layer-destination"]').textContent).toContain('UAE');
    expect(host.querySelector('[data-testid="layer-third-party"]').textContent).toContain('Optional');
  });

  it('supports multilingual journeys (hi/bn/ta reviewed, te machine-translated flagged, fr unsupported fallback)', () => {
    renderAccessPage();
    const langSelect = host.querySelector('#isa-language-select');

    // Hindi reviewed + transliteration
    act(() => {
      setControlValue(langSelect, 'hi');
    });
    expect(host.querySelector('h1').textContent).toContain('अंतरराष्ट्रीय सेवा');
    expect(host.textContent).toContain('eMigrate par ECR sthiti');
    expect(host.textContent).toContain('मानव-समीक्षित अनुवाद');

    // Bengali and Tamil reviewed translations + transliteration
    act(() => {
      setControlValue(langSelect, 'bn');
    });
    expect(host.querySelector('h1').textContent).toContain('আন্তর্জাতিক পরিষেবা');
    expect(host.textContent).toContain('eMigrate portale ECR abostha');

    act(() => {
      setControlValue(langSelect, 'ta');
    });
    expect(host.querySelector('h1').textContent).toContain('சர்வதேச சேவைகள்');
    expect(host.textContent).toContain('eMigrate thalathil ECR nilai');

    // Country routing across GB, DE, SG
    const countrySelect = host.querySelector('#isa-country-select');
    act(() => {
      setControlValue(langSelect, 'en');
      setControlValue(countrySelect, 'GB');
    });
    expect(host.querySelector('[data-testid="layer-destination"]').textContent).toContain('UKVI');

    act(() => {
      setControlValue(countrySelect, 'DE');
    });
    expect(host.querySelector('[data-testid="layer-destination"]').textContent).toContain('Germany');

    act(() => {
      setControlValue(countrySelect, 'SG');
    });
    expect(host.querySelector('[data-testid="layer-destination"]').textContent).toContain('Singapore');

    // Telugu machine-translated-needs-review
    act(() => {
      setControlValue(langSelect, 'te');
    });
    expect(host.querySelector('[data-testid="workflow-warning-MACHINE_TRANSLATED_NEEDS_REVIEW"]')).not.toBeNull();
    expect(host.textContent).toContain('మెషిన్ అనువాదం — మానవ సమీక్ష అవసరం');
    expect(host.textContent).toContain('Canonical English Source:');

    // Unsupported French -> safe English fallback with disclosure
    act(() => {
      setControlValue(langSelect, 'fr');
    });
    expect(host.querySelector('[data-testid="workflow-warning-UNSUPPORTED_LANGUAGE"]')).not.toBeNull();
    expect(host.querySelector('h1').textContent).toContain('International Services Multilingual');
  });

  it('handles conflicting, stale, unsupported-country, empty, offline, low-bandwidth, and error states safely', () => {
    renderAccessPage({
      initialOnline: false,
      initialLowBandwidth: true,
      initialError: 'Simulated transient network error',
    });

    expect(host.querySelector('[data-testid="offline-banner"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="error-banner"]')).not.toBeNull();
    expect(host.querySelector('.isa-page').classList.contains('isa-low-bandwidth')).toBe(true);
    expect(host.textContent).toContain('Estimated Payload:');

    // Audio summary graceful fallback when speechSynthesis is unavailable
    const audioBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Play Audio Summary')
    );
    act(() => {
      audioBtn.click();
    });
    expect(host.textContent).toContain('speech synthesis is unavailable');

    // Switch to SA -> Conflicting + Stale warnings visible
    const countrySelect = host.querySelector('#isa-country-select');
    act(() => {
      setControlValue(countrySelect, 'SA');
    });
    expect(host.querySelector('[data-testid="workflow-warning-CONFLICTING_SOURCES"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="workflow-warning-STALE_CONTENT"]')).not.toBeNull();

    // Switch to XX -> Unsupported country state, zero fabricated destination rules
    act(() => {
      setControlValue(countrySelect, 'XX');
    });
    expect(host.querySelector('[data-testid="workflow-warning-UNSUPPORTED_COUNTRY"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="destination-unknown-state"]')).not.toBeNull();

    // Filter with unmatched query -> EMPTY state and recovery
    const searchInput = host.querySelector('#isa-search-input');
    act(() => {
      setControlValue(searchInput, 'no-such-term-xyz');
    });
    expect(host.querySelector('[data-testid="empty-state-panel"]')).not.toBeNull();

    const clearBtn = host.querySelector('[data-testid="empty-state-panel"] button');
    act(() => {
      clearBtn.click();
    });
    expect(host.querySelector('[data-testid="empty-state-panel"]')).toBeNull();
  });

  it('supports keyboard tab navigation, glossary/safety warnings, local PII blocking, consent/revocation, print/export, and human review', () => {
    renderAccessPage();

    // Keyboard ArrowRight from guidance -> checklist tab, End -> review tab, Home -> guidance, ArrowRight -> checklist
    const guidanceTab = host.querySelector('#isa-tab-guidance');
    act(() => {
      guidanceTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#isa-tab-review').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host
        .querySelector('#isa-tab-review')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#isa-tab-guidance').getAttribute('aria-selected')).toBe('true');

    act(() => {
      guidanceTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#isa-tab-checklist').getAttribute('aria-selected')).toBe('true');

    // Print & export hooks
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const printBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print Checklist')
    );
    const exportMdBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Export Markdown')
    );
    act(() => {
      printBtn.click();
      exportMdBtn.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(createUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrlSpy).toHaveBeenCalledTimes(1);

    // Enable consent from checklist notice
    const enableConsentBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Enable Consent-Gated Offline Saving')
    );
    act(() => {
      enableConsentBtn.click();
    });

    // Reject OTP/Aadhaar note locally
    const noteArea = host.querySelector('#isa-note-textarea');
    const noteForm = noteArea.closest('form');
    act(() => {
      setControlValue(noteArea, 'My OTP is 654321');
    });
    act(() => {
      noteForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[role="alert"]').textContent).toContain('Blocked sensitive data');

    // Save clean note and check printable preview
    act(() => {
      setControlValue(noteArea, 'Verify State HRD seal first');
    });
    act(() => {
      noteForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Verify State HRD seal first');
    expect(host.querySelector('[data-testid="printable-checklist-preview"]').textContent).toContain(
      'Excluded from Export:'
    );

    // Navigate to Glossary & Safety Warnings tab
    act(() => {
      host.querySelector('#isa-tab-glossary').click();
    });
    expect(host.querySelector('[data-testid="safety-warnings-section"]').textContent).toContain(
      'Never Surrender Your Original Passport'
    );
    expect(host.querySelector('[data-testid="glossary-section"]').textContent).toContain(
      'Apostille vs Embassy Attestation'
    );

    // Navigate to Privacy & Sharing tab -> opt in sharing, create grant, revoke grant, purge all
    act(() => {
      host.querySelector('#isa-tab-privacy').click();
    });
    const shareCheckbox = host.querySelector('#isa-panel-privacy input[type="checkbox"]');
    act(() => {
      shareCheckbox.click();
    });
    const updateConsentBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Update Consent')
    );
    act(() => {
      updateConsentBtn.click();
    });

    const shareForm = host.querySelector('#isa-share-label').closest('form');
    act(() => {
      shareForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="share-grants-list"]').textContent).toContain(
      'Family helper checklist'
    );

    const revokeGrantBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Revoke Access Now')
    );
    act(() => {
      revokeGrantBtn.click();
    });
    expect(host.querySelector('[data-testid="share-grants-list"]').textContent).toContain('REVOKED');

    const purgeBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Revoke Consent & Purge All Stored Data')
    );
    act(() => {
      purgeBtn.click();
    });
    expect(host.querySelector('[data-testid="consent-controls-panel"]').textContent).toContain(
      'REVOKED'
    );

    // Navigate to Review tab -> approve machine-translated item
    act(() => {
      host.querySelector('#isa-tab-review').click();
    });
    const reviewerNoteInput = host.querySelector('#isa-reviewer-note');
    act(() => {
      setControlValue(reviewerNoteInput, 'Verified Telugu wording and canonical legal terms.');
    });
    const approveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Approve & Mark Reviewed')
    );
    act(() => {
      approveBtn.click();
    });
    expect(host.querySelector('[data-testid="review-queue-list"]').textContent).toContain('APPROVED');
  });
});
