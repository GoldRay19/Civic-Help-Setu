// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PublicTransportDisruptionHub from './PublicTransportDisruptionHub.jsx';
import { clearHubState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function renderHub(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <PublicTransportDisruptionHub {...props} />
      </MemoryRouter>,
    );
  });
  return host;
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PublicTransportDisruptionHub UI', () => {
  beforeEach(() => {
    clearHubState();
    window.localStorage.clear();
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('renders non-determination banner, toggles EN/HI, and supports keyboard tab navigation', () => {
    renderHub();
    expect(host.textContent).toContain('Informational Guidance Only — No Official Determinations');

    const langBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('हिन्दी'),
    );
    expect(langBtn).toBeTruthy();
    act(() => langBtn.click());
    expect(host.textContent).toContain('सार्वजनिक परिवहन आपातकालीन निरंतरता और यात्री अधिकार केंद्र');

    const tabs = host.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(6);
    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Official-Format / Demo Advisories');
    expect(host.textContent).toContain('User-Submitted / Unverified Reports');
  });

  it('shows emergency source fallback and an explicit no verified live-notice state', () => {
    renderHub({ initialTab: 'emergency' });
    expect(host.textContent).toContain('No current verified emergency transport notices');
    expect(host.textContent).toContain('no live service or vehicle position is inferred');
    expect(host.textContent).toContain('Last verified: 2026-12-28');
    expect(host.textContent).toContain('Official source unavailable for this operator in the catalog.');
    expect(host.querySelector('#ptd-emergency-operator')).toBeTruthy();
    expect(host.querySelector('#ptd-emergency-area')).toBeTruthy();
  });

  it('renders a source-linked official emergency notice with publication and verification times', () => {
    renderHub({
      initialTab: 'emergency',
      emergencyNotices: [{
        id: 'notice-dmrc-ui-1',
        authorityId: 'dmrc-delhi',
        sourceId: 'src-dmrc',
        serviceArea: 'Delhi NCT',
        operatorName: 'Delhi Metro Rail Corporation',
        mode: 'metro_rail',
        noticeType: 'accessibility_advisory',
        routeSummary: 'Check the official page for the current accessible interchange advisory.',
        pickupPoint: '',
        accessibilitySummary: 'Accessible entry status must be checked with DMRC.',
        status: 'active',
        publishedAt: '2026-12-29T10:00:00.000Z',
        lastVerifiedAt: '2026-12-29T11:00:00.000Z',
        effectiveFrom: '2026-12-29T10:00:00.000Z',
        effectiveUntil: '',
        supersedesId: '',
        dataOrigin: 'official_notice',
        verificationStatus: 'verified',
      }],
    });
    expect(host.textContent).toContain('Verified official notice');
    expect(host.textContent).toContain('Published');
    expect(host.textContent).toContain('Last checked');
    expect(host.textContent).toContain('Delhi NCT');
    expect(host.querySelector('a[href="https://new.delhimetrorail.com/"]')).toBeTruthy();
  });

  it('separates advisories vs reports and shows empty state for unmatched filter', () => {
    renderHub({ initialTab: 'records' });
    expect(host.textContent).toContain('illustrative_demo');
    expect(host.textContent).toContain('user_submitted_unverified');

    const search = host.querySelector('#ptd-search-records');
    act(() => setInputValue(search, 'zzznomatch999'));
    expect(host.textContent).toContain('No matching advisories');
    expect(host.textContent).toContain('No matching passenger reports');
  });

  it('blocks raw long reference numbers, redacts PII, and persists local unverified reports', () => {
    renderHub({ initialTab: 'log' });
    const corridor = host.querySelector('#ptd-rpt-corridor');
    const ref = host.querySelector('#ptd-rpt-ref');
    const summary = host.querySelector('#ptd-rpt-summary');
    const form = host.querySelector('form');

    act(() => {
      setInputValue(corridor, 'West Gate Bus Stop');
      setInputValue(ref, '123456789012');
      setInputValue(summary, 'Bus bypassed stop; contact citizen@example.com');
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Raw long numbers');

    act(() => {
      setInputValue(ref, 'WB-12-XX44');
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Saved locally as user_submitted_unverified');
    expect(host.textContent).toContain('Auto-redacted items: 1');
  });

  it('records a conflict review transition and maintains an intact SHA-256 audit chain', () => {
    renderHub({ initialTab: 'conflicts' });
    const note = host.querySelector('#ptd-review-note');
    const form = host.querySelector('form');

    act(() => setInputValue(note, 'Verified with notice board; ping 9876543210'));
    act(() => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(host.textContent).toContain('Recorded review transition');
    expect(host.textContent).toContain('intact');
    expect(host.textContent).toContain('[REDACTED_PHONE]');
  });

  it('renders loading, offline, and recoverable error states cleanly', () => {
    renderHub({ initialLoadState: 'loading', simulateOffline: true });
    expect(host.textContent).toContain('Loading transport disruption hub');
    expect(host.textContent).toContain('Offline / cached guidance mode');
    act(() => root.unmount());
    host.remove();

    renderHub({ simulateLoadError: true });
    expect(host.textContent).toContain('Could not load hub workspace');
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry Loading Hub'),
    );
    act(() => retryBtn.click());
    expect(host.textContent).toContain('Explainable Authority Routing');
  });

  it('shows official source dates, leaves-site notices, and clears local data', () => {
    renderHub({ initialTab: 'sources' });
    expect(host.textContent).toContain('2023-06-05');
    expect(host.textContent).toContain('Not stated on landing page');
    expect(host.textContent).toContain('(leaves Civic Help Setu)');

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear All Local Data'),
    );
    act(() => clearBtn.click());
    expect(host.textContent).toContain('Local passenger reports, checklist items, and audit history cleared.');
  });
});
