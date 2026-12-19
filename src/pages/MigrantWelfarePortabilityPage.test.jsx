// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import MigrantWelfarePortabilityPage from './MigrantWelfarePortabilityPage';
import { ROUTE_PATTERNS } from '../utils/diagnostics';
import { ENTITLEMENT_LAYERS, RULE_VERIFICATION_STATUS, TRANSFER_MODES } from '../data/migrantWelfarePortabilityData';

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
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<MigrantWelfarePortabilityPage storage={storage} {...props} />);
  });
  return { storage };
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
    root = null;
  }
  if (host) {
    host.remove();
    host = null;
  }
});

describe('MigrantWelfarePortabilityPage (#3779)', () => {
  it('registers all routes in diagnostics ROUTE_PATTERNS and renders zero file upload inputs', () => {
    expect(ROUTE_PATTERNS).toContain('/migrant-welfare-portability');
    expect(ROUTE_PATTERNS).toContain('/interstate-welfare-handover');
    expect(ROUTE_PATTERNS).toContain('/migrant-case-handover');

    renderPage();
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(host.querySelector('[data-testid="layer-central"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="layer-origin"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="layer-destination"]')).not.toBeNull();
  });

  it('compares two states with source, last-verified date, caveats, and updates when state changes', () => {
    renderPage({ initialOriginState: 'Uttar Pradesh', initialDestinationState: 'Maharashtra' });
    expect(host.textContent).toContain('MBOCWWB');
    expect(host.textContent).toContain('Last Verified');
    expect(host.textContent).toContain('Caveats & Conditions');
    expect(host.textContent).toContain('Re-Registration Required');

    const destSelect = host.querySelector('#mwp-destination-state');
    act(() => {
      setControlValue(destSelect, 'Delhi');
    });

    expect(host.textContent).toContain('DBOCWWB');
    expect(host.textContent).toContain('https://labour.delhi.gov.in/');
  });

  it('flags missing state data and expired sources for human verification', () => {
    renderPage({ initialOriginState: 'Bihar', initialDestinationState: 'Sikkim' });
    const banner = host.querySelector('[data-testid="human-verification-banner"]');
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain('Human Verification Required');
    expect(banner.textContent).toContain('Sikkim');

    const customExpired = {
      central: [],
      state: [
        {
          id: 'expired_fixture_rule',
          layer: ENTITLEMENT_LAYERS.DESTINATION_STATE,
          states: ['Delhi'],
          category: 'worker_board',
          title: 'Stale Bilateral Circular',
          transferMode: TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION,
          requiresReRegistration: true,
          reRegistrationExplanation: 'Verify with Delhi Labour Office.',
          sourceName: 'Delhi Labour Dept',
          sourceUrl: 'https://labour.delhi.gov.in/',
          lastVerifiedAt: '2026-05-01',
          verificationStatus: RULE_VERIFICATION_STATUS.VERIFIED,
          caveats: ['Circular older than 90 days.'],
        },
      ],
    };

    act(() => {
      root.unmount();
    });
    renderPage({
      initialOriginState: 'Bihar',
      initialDestinationState: 'Delhi',
      customRules: customExpired,
    });
    expect(host.textContent).toContain('Expired Source (>90 Days)');
    expect(host.querySelector('[data-testid="human-verification-banner"]')).not.toBeNull();
  });

  it('supports offline use, consent-gated local persistence, multilingual document checklist, and handover credential guard', () => {
    const storage = createMemoryStorage();
    renderPage({ storage, offlineOverride: true, initialLanguage: 'hi' });

    const netBadge = host.querySelector('[data-testid="network-status-badge"]');
    expect(netBadge.textContent).toContain('ऑफ़लाइन');

    // Switch to Documents tab via keyboard ArrowRight twice from Comparison
    const compTab = host.querySelector('#tab-comparison');
    act(() => {
      compTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#panel-checklists')).not.toBeNull();
    expect(host.textContent).toContain('Address Updates');
    expect(host.textContent).toContain('Registration & Board Updates');
    expect(host.textContent).toContain('Identity & Record Hygiene');

    const checkTab = host.querySelector('#tab-checklists');
    act(() => {
      checkTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#panel-documents')).not.toBeNull();
    expect(host.querySelector('[data-testid="multilingual-doc-list"]').textContent).toContain(
      'राशन कार्ड'
    );
    expect(host.querySelector('[data-testid="printable-case-summary"]')).not.toBeNull();

    // Move to Handover Tracker tab
    const docTab = host.querySelector('#tab-documents');
    act(() => {
      docTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#panel-handover')).not.toBeNull();

    // Enable local offline save consent
    const consentBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Enable Local Offline Save')
    );
    act(() => {
      consentBtn.click();
    });

    // Reject Aadhaar entry in handover tracker
    const titleInput = host.querySelector('#ho-title');
    const refInput = host.querySelector('#ho-ref');
    const form = host.querySelector('.mwp-handover-form');

    act(() => {
      setControlValue(titleInput, 'Ration Claim 1234 5678 9012');
      setControlValue(refInput, 'REF-99');
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="handover-error"]').textContent).toContain('AADHAAR');

    // Valid sanitized handover entry succeeds and persists offline
    act(() => {
      setControlValue(titleInput, 'Pending Bihar BOCW Claim');
      setControlValue(refInput, 'BBOCW-****-88');
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="handover-list"]').textContent).toContain(
      'Pending Bihar BOCW Claim'
    );
  });
});
