// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import FisherfolkSupportNavigatorPage from './FisherfolkSupportNavigatorPage.jsx';
import { FisherfolkSupportNavigatorStore } from '../services/fisherfolkSupportNavigatorService.js';
import {
  FISHERFOLK_NAVIGATOR_STORAGE_KEY,
  saveFisherfolkWorkspaceState,
  setFisherfolkStorageConsent,
} from '../services/fisherfolkSupportNavigatorStorage.js';
import { ROUTE_PATTERNS, routeOf } from '../utils/diagnostics.js';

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

function renderWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new FisherfolkSupportNavigatorStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(
      <FisherfolkSupportNavigatorPage
        store={store}
        storage={storage}
        initialState="Tamil Nadu"
        initialDistrict="Chennai"
        initialReferenceDate="2026-12-28"
        {...props}
      />
    );
  });
  return { store, storage };
}

function setInputValue(el, value) {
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
});

describe('FisherfolkSupportNavigatorPage integration (#3806)', () => {
  it('wires routes in App.jsx, ROUTE_PATTERNS, Services, Navbar, and RouteMetadata and distinguishes guidance from official submission or legal advice', () => {
    expect(ROUTE_PATTERNS).toContain('/fisherfolk-closure-relief');
    expect(ROUTE_PATTERNS).toContain('/marine-accident-support');
    expect(ROUTE_PATTERNS).toContain('/fisher-registration-navigator');
    expect(routeOf('/fisherfolk-closure-relief')).toBe('/fisherfolk-closure-relief');
    expect(routeOf('/marine-accident-support')).toBe('/marine-accident-support');
    expect(routeOf('/fisher-registration-navigator')).toBe('/fisher-registration-navigator');

    const appSource = readFileSync(resolve(globalThis.process.cwd(), 'src/App.jsx'), 'utf8');
    const servicesSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/pages/Services.jsx'),
      'utf8'
    );
    const navbarSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/components/Navbar.jsx'),
      'utf8'
    );
    const metadataSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/components/RouteMetadata.jsx'),
      'utf8'
    );

    expect(appSource).toContain('/fisherfolk-closure-relief');
    expect(appSource).toContain('FisherfolkSupportNavigatorPage');
    expect(servicesSource).toContain('/fisherfolk-closure-relief');
    expect(navbarSource).toContain('/fisherfolk-closure-relief');
    expect(metadataSource).toContain('fisherfolk-closure-relief');

    renderWorkspace();

    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(host.textContent).toContain('Informational Guidance Only:');
    expect(host.textContent).toContain('does NOT submit applications');
    expect(host.textContent).toContain('does NOT provide legal advice');
    expect(host.textContent).toContain('Sea & Medical Emergency:');
    expect(host.textContent).toContain('1554');
    expect(host.textContent).toContain('Privacy Guardrail:');

    const resultBox = host.querySelector('[data-testid="case-classification-result"]');
    expect(resultBox.textContent).toContain('Seasonal Fishing Closure Notice & Livelihood Relief Pathway');

    // Toggle immediate sea danger -> urgent Maritime SAR route
    const checkboxes = host.querySelectorAll('.fsnp-triage-item input[type="checkbox"]');
    act(() => {
      checkboxes[0].click();
    });
    expect(resultBox.textContent).toContain('Immediate Maritime Search & Rescue');
  });

  it('displays state variations, missing data warnings, stale links, changed rules, unavailable PDFs, and conflicting rules without inferring metrics', () => {
    renderWorkspace({ initialState: 'Karnataka', initialDistrict: 'Dakshina Kannada' });

    act(() => {
      host.querySelector('#fsnp-tab-routes_rules').click();
    });

    expect(host.querySelector('[data-testid="central-rules-list"]').textContent).toContain('CENTRAL');
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain('STALE_LINK');
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain('UNAVAILABLE');
    expect(host.querySelector('[data-testid="emergency-weather-card"]').textContent).toContain('1554');
    expect(host.querySelector('[data-testid="jurisdiction-breakdown"]').textContent).toContain('National:');

    // Switch to Ratnagiri, Maharashtra -> conflicting circulars flagged & metrics suppressed
    const stateSelect = host.querySelector('select[aria-label="State or Union Territory"]');
    const districtInput = host.querySelector('input[aria-label="District"]');
    act(() => {
      setInputValue(stateSelect, 'Maharashtra');
      setInputValue(districtInput, 'Ratnagiri');
    });
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain('CONFLICTING');
    expect(host.querySelector('[data-testid="human-verification-banner"]')).not.toBeNull();

    // Switch to Kerala -> changed/superseded 2025 order notice & unavailable 2026 PDF notice
    act(() => {
      setInputValue(stateSelect, 'Kerala');
      setInputValue(districtInput, 'Ernakulam');
    });
    expect(host.textContent).toContain('Changed / Superseded Rule Notice:');
    expect(host.textContent).toContain('Unavailable Official Source / PDF:');

    // Switch to Andhra Pradesh (no verified state fixture) -> MISSING_STATE_RULE & HUMAN_VERIFICATION_REQUIRED
    act(() => {
      setInputValue(stateSelect, 'Andhra Pradesh');
      setInputValue(districtInput, '');
    });
    expect(host.textContent).toContain('MISSING_STATE_RULE');
    expect(host.querySelector('[data-testid="authority-route-card"]').textContent).toContain(
      'HUMAN_VERIFICATION_REQUIRED'
    );
  });

  it('supports multilingual switching, low-bandwidth mode, offline badge, loading/error/retry, and keyboard tab navigation', () => {
    renderWorkspace({ initialLoading: true });
    expect(host.querySelector('[data-testid="fsnp-loading-state"]')).not.toBeNull();
    act(() => root.unmount());
    host.remove();

    let retried = false;
    renderWorkspace({
      initialOnline: false,
      initialError: 'Simulated offline verification warning',
      onRetry: () => {
        retried = true;
      },
    });

    expect(host.textContent).toContain('Offline Mode');
    expect(host.textContent).toContain('Simulated offline verification warning');

    const retryBtn = Array.from(host.querySelectorAll('.fsnp-alert--error button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => {
      retryBtn.click();
    });
    expect(retried).toBe(true);
    expect(host.querySelector('.fsnp-alert--error')).toBeNull();

    const langSelect = host.querySelector('select[aria-label="Language"]');
    act(() => {
      setInputValue(langSelect, 'hi');
    });
    expect(host.querySelector('main').getAttribute('lang')).toBe('hi');
    expect(host.querySelector('h1').textContent).toContain('मछुआरा मौसमी बंदी राहत');

    const lowBwToggle = host.querySelectorAll('.fsnp-toolbar input[type="checkbox"]')[1];
    act(() => {
      lowBwToggle.click();
    });
    expect(host.querySelector('.fsnp-page').classList.contains('fsnp-low-bandwidth')).toBe(true);

    const firstTab = host.querySelector('#fsnp-tab-journey');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#fsnp-tab-routes_rules').getAttribute('aria-selected')).toBe('true');
  });

  it('logs private evidence, blocks sensitive PII/vessel IDs/GPS, builds printable summary, and resolves review queue items', () => {
    renderWorkspace();

    // Tab 3: Checklist & Private Evidence Ledger
    act(() => {
      host.querySelector('#fsnp-tab-evidence_checklist').click();
    });
    expect(host.querySelector('[role="progressbar"]')).not.toBeNull();

    const consentBtn = host.querySelector('.fsnp-consent-box button');
    act(() => {
      consentBtn.click();
    });

    // Attempt to enter Aadhaar / vessel ID in evidence note -> rejected
    const evTitleInput = host.querySelector('input[aria-label="Evidence Title"]');
    const evDateInput = host.querySelector('input[aria-label="Evidence Event Date"]');
    const evNoteInput = host.querySelector('textarea[aria-label="Evidence Private Note"]');
    const evForm = evTitleInput.closest('form');
    act(() => {
      setInputValue(evTitleInput, 'Fishing ban order receipt');
      setInputValue(evDateInput, '2026-06-12');
      setInputValue(evNoteInput, 'Boat IND-KL-01-MM-1234 and Aadhaar 1234 5678 9012');
    });
    act(() => {
      evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('.fsnp-alert--error').textContent).toContain('Sensitive data');

    // Clean evidence entry -> saved locally, and duplicate submission triggers warning
    act(() => {
      setInputValue(evNoteInput, 'Submitted copy at Chennai Assistant Director desk.');
    });
    act(() => {
      evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="evidence-ledger-list"]').textContent).toContain(
      'Fishing ban order receipt'
    );

    act(() => {
      setInputValue(evTitleInput, 'Fishing ban order receipt');
      setInputValue(evDateInput, '2026-06-12');
    });
    act(() => {
      evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="duplicate-evidence-warning"]')).not.toBeNull();

    // Tab 4: Application Ref & Chronology Milestone
    act(() => {
      host.querySelector('#fsnp-tab-chronology').click();
    });
    const refInput = host.querySelector('input[placeholder*="TN-FISH"]');
    const authInput = host.querySelector('input[placeholder*="Assistant Director of Fisheries"]');
    const refForm = refInput.closest('form');
    act(() => {
      setInputValue(refInput, 'TN-FISH-2026-441');
      setInputValue(authInput, 'Assistant Director of Fisheries, Chennai');
    });
    act(() => {
      refForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const msTitleInput = host.querySelector('input[placeholder*="Closure Notice Logged"]');
    const msDateInput = msTitleInput.closest('form').querySelector('input[type="date"]');
    const msForm = msTitleInput.closest('form');
    act(() => {
      setInputValue(msTitleInput, 'Appeal submitted for lean-season relief');
      setInputValue(msDateInput, '2026-07-10');
    });
    act(() => {
      msForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="event-chronology-list"]').textContent).toContain(
      'Appeal submitted for lean-season relief'
    );

    // Tab 5: Printable Summary -> reflects evidence & chronology, keeps private note excluded by default
    act(() => {
      host.querySelector('#fsnp-tab-summary').click();
    });
    const summaryEl = host.querySelector('[data-testid="printable-case-summary"]');
    expect(summaryEl.textContent).toContain('Fishing ban order receipt');
    expect(summaryEl.textContent).toContain('Appeal submitted for lean-season relief');
    expect(summaryEl.textContent).not.toContain('Chennai Assistant Director desk.');

    // Tab 6: Glossary & Human Review Queue
    act(() => {
      host.querySelector('#fsnp-tab-glossary_review').click();
    });
    expect(host.textContent).toContain('Territorial Waters (0–12 Nautical Miles)');

    const auditEl = host.querySelector('[data-testid="audit-history-rev-3806-1"]');
    expect(auditEl).not.toBeNull();
    expect(auditEl.textContent).toContain('FLAGGED_CONFLICT');

    const rationaleInput = host.querySelector(
      'input[placeholder*="Confirmed updated official Fisheries"]'
    );
    act(() => {
      setInputValue(rationaleInput, 'Confirmed official Ratnagiri fisheries circular and dates.');
    });
    const acceptBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Accept & Mark Verified')
    );
    act(() => {
      acceptBtn.click();
    });
    expect(host.querySelector('[data-testid="review-queue-list"]').textContent).toContain(
      'RESOLVED_ACCEPTED'
    );
  });

  it('supports SSR markup, Bengali/Tamil locales, plain-language mode, flag-to-review, draft recovery, corrupted draft clearing, and consent purge', () => {
    const ssrHtml = renderToStaticMarkup(
      <FisherfolkSupportNavigatorPage
        store={new FisherfolkSupportNavigatorStore()}
        storage={createMemoryStorage()}
        initialState="Odisha"
        initialDistrict="Puri"
        initialReferenceDate="2026-12-28"
      />
    );
    expect(ssrHtml).toContain('Fisherfolk Seasonal Closure Relief');
    expect(ssrHtml).toContain('1554');

    // Recover saved draft on mount
    const storage = createMemoryStorage();
    setFisherfolkStorageConsent(true, storage, 'guest');
    saveFisherfolkWorkspaceState(
      {
        evidenceLedger: [
          {
            id: 'ev-saved',
            category: 'CLOSURE_NOTICE_COPY',
            title: 'Saved Odisha Closure Circular Ref',
            eventDate: '2026-06-01',
            status: 'COLLECTED',
            referenceCode: 'OD-2026-01',
            privateNote: '',
            visibility: 'LOCAL_PRIVATE',
          },
        ],
      },
      { storage, actorId: 'guest' }
    );
    renderWorkspace({ storage });
    expect(host.querySelector('[data-testid="draft-recovery-banner"]')).not.toBeNull();

    // Switch to bn and ta and toggle Plain-Language Mode
    const langSelect = host.querySelector('select[aria-label="Language"]');
    act(() => setInputValue(langSelect, 'bn'));
    expect(host.querySelector('main').getAttribute('lang')).toBe('bn');
    expect(host.querySelector('h1').textContent).toContain('মৎস্যজীবী');

    act(() => setInputValue(langSelect, 'ta'));
    expect(host.querySelector('main').getAttribute('lang')).toBe('ta');
    expect(host.querySelector('h1').textContent).toContain('மீனவர்');

    const plainToggle = host.querySelectorAll('.fsnp-toolbar input[type="checkbox"]')[0];
    act(() => plainToggle.click());

    // Flag a rule from Tab 2 -> jumps to Tab 6 with prefilled summary
    act(() => host.querySelector('#fsnp-tab-routes_rules').click());
    const flagBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Flag for Human Review')
    );
    act(() => flagBtn.click());
    expect(host.querySelector('#fsnp-tab-glossary_review').getAttribute('aria-selected')).toBe(
      'true'
    );

    // Withdraw consent & purge saved data
    act(() => host.querySelector('#fsnp-tab-evidence_checklist').click());
    expect(host.querySelector('[data-testid="evidence-ledger-list"]').textContent).toContain(
      'Saved Odisha Closure Circular Ref'
    );
    const revokeBtn = host.querySelector('.fsnp-consent-box button');
    act(() => revokeBtn.click());
    expect(host.querySelector('[data-testid="evidence-ledger-list"]').textContent).toContain(
      'No private evidence entries logged yet.'
    );

    act(() => root.unmount());
    host.remove();

    // Corrupted draft state -> clear button removes corrupt key
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(FISHERFOLK_NAVIGATOR_STORAGE_KEY, '{corrupt-json');
    renderWorkspace({ storage: corruptStorage });
    const corruptBanner = host.querySelector('[data-testid="draft-corrupted-banner"]');
    expect(corruptBanner).not.toBeNull();
    const clearBtn = Array.from(corruptBanner.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear Saved Draft')
    );
    act(() => clearBtn.click());
    expect(host.querySelector('[data-testid="draft-corrupted-banner"]')).toBeNull();
  });
});
