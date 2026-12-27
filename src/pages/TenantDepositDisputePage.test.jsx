// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import TenantDepositDisputePage from './TenantDepositDisputePage';
import { TenantDepositDisputeStore } from '../services/tenantDepositDisputeService';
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

function renderWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new TenantDepositDisputeStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<TenantDepositDisputePage store={store} storage={storage} initialState="Tamil Nadu" initialDistrict="Chennai" initialReferenceDate="2026-12-23" {...props} />);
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

describe('TenantDepositDisputePage integration (#3807)', () => {
  it('registers routes in App.jsx and ROUTE_PATTERNS, distinguishes guidance from legal advice, and classifies disputes', () => {
    expect(ROUTE_PATTERNS).toContain('/tenant-deposit-dispute');
    expect(ROUTE_PATTERNS).toContain('/deposit-dispute-ledger');
    expect(ROUTE_PATTERNS).toContain('/rent-authority-routes');

    const appSource = readFileSync(resolve(globalThis.process.cwd(), 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('/tenant-deposit-dispute');
    expect(appSource).toContain('TenantDepositDisputePage');

    renderWorkspace();

    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(host.textContent).toContain('Informational Guidance Only:');
    expect(host.textContent).toContain('does NOT submit complaints');
    expect(host.textContent).toContain('does NOT provide legal advice');
    expect(host.textContent).toContain('Privacy Guardrail:');

    const resultBox = host.querySelector('[data-testid="dispute-classification-result"]');
    expect(resultBox.textContent).toContain('Forum needs confirmation');

    // Toggle essential-service shutoff -> urgent restoration route
    const checkboxes = host.querySelectorAll('.tddp-triage-item input[type="checkbox"]');
    act(() => {
      checkboxes[0].click();
    });
    expect(resultBox.textContent).toContain('Essential Service Cut-Off / Lock-Out Safeguard');
  });

  it('displays state variations, missing data warnings, stale links, changed rules, and conflicting rules without inferring metrics', () => {
    renderWorkspace({ initialState: 'Karnataka', initialDistrict: 'Bengaluru Urban' });

    act(() => {
      host.querySelector('#tddp-tab-routes_rules').click();
    });

    expect(host.querySelector('[data-testid="central-rules-list"]').textContent).toContain('CENTRAL');
    expect(host.querySelector('[data-testid="state-rules-list"]').textContent).toContain(
      'Karnataka Rent Act, 1999'
    );
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain('STALE_LINK');
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain(
      'UNAVAILABLE'
    );
    expect(host.querySelector('[data-testid="legal-aid-route-card"]').textContent).toContain('15100');

    // Switch to Pune, Maharashtra -> conflicting circulars flagged & metrics suppressed
    const stateSelect = host.querySelector('select[aria-label="State or Union Territory"]');
    const districtInput = host.querySelector('input[aria-label="District"]');
    act(() => {
      setInputValue(stateSelect, 'Maharashtra');
      setInputValue(districtInput, 'Pune');
    });
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain(
      'CONFLICTING'
    );
    expect(host.querySelector('[data-testid="human-verification-banner"]')).not.toBeNull();

    // Switch to Uttar Pradesh -> changed/superseded 1972 Rent Act alert visible
    act(() => {
      setInputValue(stateSelect, 'Uttar Pradesh');
      setInputValue(districtInput, 'Lucknow');
    });
    expect(host.textContent).toContain('Changed / Superseded Rule Notice:');

    // Switch to Assam (no verified state fixture) -> MISSING_STATE_RULE & HUMAN_VERIFICATION_REQUIRED
    act(() => {
      setInputValue(stateSelect, 'Assam');
      setInputValue(districtInput, '');
    });
    expect(host.textContent).toContain('MISSING_STATE_RULE');
    expect(host.querySelector('[data-testid="rent-authority-route-card"]').textContent).toContain(
      'HUMAN_VERIFICATION_REQUIRED'
    );
  });

  it('supports multilingual switching, low-bandwidth mode, offline badge, error recovery, and keyboard tab navigation', () => {
    renderWorkspace({ initialOnline: false, initialError: 'Simulated offline verification warning' });

    expect(host.textContent).toContain('Offline Mode');
    expect(host.textContent).toContain('Simulated offline verification warning');

    const dismissBtn = Array.from(host.querySelectorAll('.tddp-alert--error button')).find((b) =>
      b.textContent.includes('Dismiss')
    );
    act(() => {
      dismissBtn.click();
    });
    expect(host.querySelector('.tddp-alert--error')).toBeNull();

    const langSelect = host.querySelector('select[aria-label="Language"]');
    act(() => {
      setInputValue(langSelect, 'hi');
    });
    expect(host.querySelector('main').getAttribute('lang')).toBe('hi');
    expect(host.querySelector('h1').textContent).toContain('किरायेदार जमानत विवाद');

    const lowBwToggle = host.querySelectorAll('.tddp-toolbar input[type="checkbox"]')[1];
    act(() => {
      lowBwToggle.click();
    });
    expect(host.querySelector('.tddp-page').classList.contains('tddp-low-bandwidth')).toBe(true);

    const firstTab = host.querySelector('#tddp-tab-journey');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#tddp-tab-routes_rules').getAttribute('aria-selected')).toBe('true');
  });

  it('logs private evidence ledger items, blocks sensitive PII, builds printable summary, and resolves review queue items', () => {
    renderWorkspace();

    // Tab 3: Checklist & Private Evidence Ledger
    act(() => {
      host.querySelector('#tddp-tab-evidence_checklist').click();
    });
    const consentBtn = host.querySelector('.tddp-consent-box button');
    act(() => {
      consentBtn.click();
    });

    // Attempt to enter Aadhaar in evidence note -> rejected
    const evTitleInput = host.querySelector('input[aria-label="Evidence Title"]');
    const evDateInput = host.querySelector('input[aria-label="Evidence Event Date"]');
    const evNoteInput = host.querySelector('textarea[aria-label="Evidence Private Note"]');
    const evForm = evTitleInput.closest('form');
    act(() => {
      setInputValue(evTitleInput, 'Handover log');
      setInputValue(evDateInput, '2026-11-30');
      setInputValue(evNoteInput, 'Landlord Aadhaar is 1234 5678 9012');
    });
    act(() => {
      evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('.tddp-alert--error').textContent).toContain('Sensitive data');

    // Clean evidence entry -> saved locally
    act(() => {
      setInputValue(evNoteInput, 'Electricity meter read 4120 kWh at handover.');
    });
    act(() => {
      evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="evidence-ledger-list"]').textContent).toContain(
      'Handover log'
    );

    // Tab 4: Application Ref & Chronology Milestone
    act(() => {
      host.querySelector('#tddp-tab-chronology').click();
    });
    const refInput = host.querySelector('input[placeholder*="TN-RA"]');
    const authInput = host.querySelector('input[placeholder*="Chennai Rent Authority"]');
    const refForm = refInput.closest('form');
    act(() => {
      setInputValue(refInput, 'TN-RA-2026-441');
      setInputValue(authInput, 'Chennai Rent Authority');
    });
    act(() => {
      refForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const msTitleInput = host.querySelector('input[placeholder*="Written Deposit Demand"]');
    const msDateInput = msTitleInput.closest('form').querySelector('input[type="date"]');
    const msForm = msTitleInput.closest('form');
    act(() => {
      setInputValue(msTitleInput, 'Demand notice dispatched');
      setInputValue(msDateInput, '2026-12-03');
    });
    act(() => {
      msForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="event-chronology-list"]').textContent).toContain(
      'Demand notice dispatched'
    );

    // Tab 5: Printable Summary -> reflects evidence & chronology, keeps private note excluded by default
    act(() => {
      host.querySelector('#tddp-tab-summary').click();
    });
    const summaryEl = host.querySelector('[data-testid="printable-case-summary"]');
    expect(summaryEl.textContent).toContain('Handover log');
    expect(summaryEl.textContent).toContain('Demand notice dispatched');
    expect(summaryEl.textContent).not.toContain('4120 kWh');

    // Tab 6: Glossary & Human Review Queue
    act(() => {
      host.querySelector('#tddp-tab-glossary_review').click();
    });
    expect(host.textContent).toContain('Normal Wear and Tear vs. Tenant Damage');

    const rationaleInput = host.querySelector(
      'input[placeholder*="Confirmed updated official Rent Authority URL"]'
    );
    act(() => {
      setInputValue(rationaleInput, 'Confirmed updated official circular and date.');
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

  it('exposes discoverable links in Services, Navbar, and RouteMetadata and supports loading, retry, progress, duplicate check, and audit history (#6131)', () => {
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
    expect(servicesSource).toContain('/tenant-deposit-dispute');
    expect(navbarSource).toContain('/tenant-deposit-dispute');
    expect(metadataSource).toContain('tenant-deposit-dispute');

    // Loading state
    renderWorkspace({ initialLoading: true });
    expect(host.querySelector('[data-testid="tddp-loading-state"]')).not.toBeNull();
    act(() => root.unmount());
    host.remove();

    // Retry & normal workspace checks
    let retried = false;
    renderWorkspace({
      initialError: 'Temporary check failure',
      onRetry: () => {
        retried = true;
      },
    });
    const retryBtn = Array.from(host.querySelectorAll('.tddp-alert--error button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => retryBtn.click());
    expect(retried).toBe(true);
    expect(host.querySelector('.tddp-alert--error')).toBeNull();

    // Jurisdiction breakdown & amendment history
    act(() => host.querySelector('#tddp-tab-routes_rules').click());
    expect(host.querySelector('[data-testid="jurisdiction-breakdown"]').textContent).toContain(
      'Municipal:'
    );
    expect(host.querySelector('[data-testid="central-rules-list"]').textContent).toContain(
      'Source Version & Amendment History'
    );

    // Checklist progressbar & duplicate evidence detection
    act(() => host.querySelector('#tddp-tab-evidence_checklist').click());
    expect(host.querySelector('[role="progressbar"]')).not.toBeNull();

    const evTitleInput = host.querySelector('input[aria-label="Evidence Title"]');
    const evDateInput = host.querySelector('input[aria-label="Evidence Event Date"]');
    const evForm = evTitleInput.closest('form');
    act(() => {
      setInputValue(evTitleInput, 'Move-out photos');
      setInputValue(evDateInput, '2026-12-01');
    });
    act(() => evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    act(() => {
      setInputValue(evTitleInput, 'Move-out photos');
      setInputValue(evDateInput, '2026-12-01');
    });
    act(() => evForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(host.querySelector('[data-testid="duplicate-evidence-warning"]')).not.toBeNull();

    // Auditable change history & reviewer notes in Tab 6
    act(() => host.querySelector('#tddp-tab-glossary_review').click());
    const auditEl = host.querySelector('[data-testid="audit-history-rev-3807-1"]');
    expect(auditEl).not.toBeNull();
    expect(auditEl.textContent).toContain('FLAGGED_CONFLICT');
  });
});
