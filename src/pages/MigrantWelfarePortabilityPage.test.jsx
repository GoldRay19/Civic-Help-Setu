// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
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
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  vi.restoreAllMocks();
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

  it('keeps district scope unverified and supports private, unsubmitted source-review drafts', () => {
    const { storage } = renderPage();
    act(() => {
      setControlValue(host.querySelector('#mwp-origin-district'), 'Prayagraj');
      setControlValue(host.querySelector('#mwp-destination-district'), 'Pune');
    });
    expect(host.querySelector('#mwp-district-hint').textContent).toContain('not verified');
    act(() => host.querySelector('#tab-documents').click());
    expect(host.querySelector('[data-testid="printable-case-summary"]').textContent).toContain(
      'Prayagraj'
    );
    expect(host.querySelector('[data-testid="printable-case-summary"]').textContent).toContain('Pune');
    act(() => setControlValue(host.querySelector('#mwp-origin-state'), 'Bihar'));
    expect(host.querySelector('#mwp-origin-district').value).toBe('');
    act(() => setControlValue(host.querySelector('#mwp-origin-state'), 'Uttar Pradesh'));
    act(() => setControlValue(host.querySelector('#mwp-origin-district'), 'Prayagraj'));

    const firstTab = host.querySelector('#tab-comparison');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#tab-source_review').getAttribute('aria-selected')).toBe('true');

    // Drafts can be prepared in memory, but are persisted only after the existing consent action.
    const note = host.querySelector('#mwp-review-note');
    act(() => setControlValue(note, 'Recheck the effective date on this official source.'));
    act(() => host.querySelector('#panel-source_review button[type="submit"]').click());
    const queue = host.querySelector('[data-testid="source-review-queue"]');
    expect(queue.textContent).toContain('LOCAL DRAFT — NOT SUBMITTED');
    expect(queue.textContent).toContain('Prayagraj');
    expect(storage.getItem('chs_migrant_welfare_portability_v1')).toBeNull();

    act(() => host.querySelector('#tab-handover').click());
    const consent = Array.from(host.querySelectorAll('button')).find((button) =>
      button.textContent.includes('Enable Local Offline Save')
    );
    act(() => consent.click());
    const saved = JSON.parse(storage.getItem('chs_migrant_welfare_portability_v1'));
    expect(saved.actors.guest.workspaceState.sourceReviewDrafts).toHaveLength(1);
    expect(saved.actors.guest.workspaceState.destinationDistrict).toBe('Pune');

    act(() => host.querySelector('#tab-source_review').click());
    act(() => queue.querySelector('.mwp-danger-btn').click());
    expect(host.querySelector('[data-testid="source-review-queue"]').textContent).toContain(
      'No source review drafts added.'
    );
  });

  it('blocks sensitive text in source-review drafts', () => {
    renderPage();
    act(() => host.querySelector('#tab-source_review').click());
    act(() => setControlValue(host.querySelector('#mwp-review-note'), 'Phone 9876543210'));
    act(() => host.querySelector('#panel-source_review button[type="submit"]').click());
    expect(host.querySelector('[data-testid="source-review-error"]').textContent).toContain(
      'Sensitive personal or credential data'
    );
    expect(host.querySelector('[data-testid="source-review-queue"]').textContent).toContain(
      'No source review drafts added.'
    );
  });

  it('submits a source draft only after an explicit action and retains the pending status', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'server-review', status: 'pending_review' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    renderPage({ offlineOverride: false, initialOriginState: 'Bihar' });
    act(() => host.querySelector('#tab-source_review').click());
    act(() => setControlValue(host.querySelector('#mwp-review-note'), 'Please recheck the published effective date.'));
    act(() => host.querySelector('#panel-source_review form button[type="submit"]').click());
    expect(fetchMock).not.toHaveBeenCalled();

    const submit = host.querySelector('[data-testid="source-review-queue"] .mwp-primary-btn');
    await act(async () => submit.click());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/migrant-portability-source-reviews');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      ruleId: 'central_onorc_ration',
      issueType: 'stale_source',
      originState: 'Bihar',
      destinationState: 'Maharashtra',
    });
    expect(host.querySelector('[data-testid="source-review-queue"]').textContent).toContain('PENDING HUMAN REVIEW');
    expect(host.querySelector('[data-testid="source-review-queue"] .mwp-primary-btn')).toBeNull();
  });

  it('keeps a source draft locally when offline submission is requested', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderPage({ offlineOverride: true });
    act(() => host.querySelector('#tab-source_review').click());
    act(() => host.querySelector('#panel-source_review form button[type="submit"]').click());
    const submit = host.querySelector('[data-testid="source-review-queue"] .mwp-primary-btn');
    await act(async () => submit.click());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(host.querySelector('[data-testid="source-review-error"]').textContent).toContain('Connect to the internet');
    expect(host.querySelector('[data-testid="source-review-queue"]').textContent).toContain('LOCAL DRAFT — NOT SUBMITTED');
  });
});
