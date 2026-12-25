// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import CemeteryNavigatorWorkspace from './CemeteryNavigatorWorkspace';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = vi.hoisted(() => ({
  user: null,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
  AuthProvider: ({ children }) => children,
}));

let host;
let root;

function createMockStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

function mountWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/cemetery-navigator']}>
        <LanguageProvider>
          <CemeteryNavigatorWorkspace storage={createMockStorage()} {...props} />
        </LanguageProvider>
      </MemoryRouter>
    );
  });
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

describe('CemeteryNavigatorWorkspace UI & Accessibility (#4901)', () => {
  beforeEach(() => {
    mockAuthState.user = null;
    vi.stubGlobal('localStorage', createMockStorage());
  });

  afterEach(() => {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    vi.unstubAllGlobals();
  });

  it('renders semantic landmarks, boundary disclaimers, upload-free controls, and zero file inputs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <CemeteryNavigatorWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Skip to cemetery evidence navigator');
    expect(html).toContain('<main id="chs-cem-main"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('does not claim land or plot ownership');
    expect(html).toContain('No File Uploads Required');
    expect(html).toContain('Export Checklist (.md)');
    expect(html).toContain('Export Evidence Index (.json)');
    expect(html).not.toContain('type="file"');
  });

  it('renders loading, offline, partial, failure with retry, and empty rule states', async () => {
    let resolveFetch;
    const pendingLoader = () =>
      new Promise((resolve) => {
        resolveFetch = resolve;
      });

    mountWorkspace({ loadInitialData: pendingLoader, initialOffline: true });
    expect(host.querySelector('[data-testid="chs-cem-loading"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="chs-cem-offline-banner"]')).not.toBeNull();

    await act(async () => {
      resolveFetch({ partial: true, partialMessage: 'Peri-urban ward confirmation pending.' });
    });
    expect(host.querySelector('[data-testid="chs-cem-partial-banner"]')).not.toBeNull();

    act(() => root.unmount());
    host.remove();
    let shouldFail = true;
    mountWorkspace({
      loadInitialData: () =>
        shouldFail ? Promise.reject(new Error('Network error')) : Promise.resolve({}),
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(host.querySelector('[data-testid="chs-cem-failure-banner"]')).not.toBeNull();

    // Retry recovers to ready
    shouldFail = false;
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    await act(async () => {
      retryBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(host.querySelector('[data-testid="chs-cem-failure-banner"]')).toBeNull();

    // Empty filter state
    const searchInput = host.querySelector('#cem-filter-query');
    act(() => setControlValue(searchInput, 'zzz-nonexistent-rule-999'));
    expect(host.querySelector('[data-testid="chs-cem-empty-rules"]')).not.toBeNull();
  });

  it('routes unknown jurisdictions to official confirmation and supports keyboard tabs, separated tracks, PII guard, milestones, and review gate', () => {
    mountWorkspace();

    // Selecting Goa triggers official confirmation routing
    const jurSelect = host.querySelector('#cem-jurisdiction');
    act(() => setControlValue(jurSelect, 'Goa'));
    expect(host.querySelector('[data-testid="chs-cem-official-confirmation-box"]')).not.toBeNull();

    // Keyboard tab navigation (ArrowRight -> Workflows tab)
    const tab1 = host.querySelector('#tab-authorities');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const tab2 = host.querySelector('#tab-workflows');
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    // Switch issue track to Fee Dispute
    const feeBtn = host.querySelector('[data-testid="chs-cem-track-fee_dispute"]');
    act(() => feeBtn.click());
    expect(feeBtn.getAttribute('aria-pressed')).toBe('true');

    // Entering deceased name triggers PII alert
    const zoneInput = host.querySelector('#cem-zone-label');
    act(() => setControlValue(zoneInput, 'Plot of Deceased Name: Ramesh Kumar'));
    expect(host.querySelector('[data-testid="chs-cem-pii-alert"]')).not.toBeNull();
    act(() => setControlValue(zoneInput, 'Ward 14 North Municipal Cemetery'));
    expect(host.querySelector('[data-testid="chs-cem-pii-alert"]')).toBeNull();

    // Switch to Tab 3 (Handoffs & Milestones) and log a milestone
    act(() => host.querySelector('#tab-handoffs').click());
    act(() => setControlValue(host.querySelector('#ms-to'), 'MCD Estate Office'));
    act(() => setControlValue(host.querySelector('#ms-summary'), 'Transferred to check khasra boundary.'));
    act(() => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="chs-cem-milestone-list"]')?.textContent).toContain('MCD Estate Office');

    // Switch to Tab 4 and verify summary review gate + citizen moderation hidden
    act(() => host.querySelector('#tab-summary').click());
    expect(host.querySelector('[data-testid="chs-cem-moderation-panel"]')).toBeNull();
    const copyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy Reviewed Summary')
    );
    expect(copyBtn.disabled).toBe(true);

    const confirmBox = host.querySelector('[data-testid="chs-cem-review-confirm"]');
    act(() => confirmBox.click());
    expect(copyBtn.disabled).toBe(false);

    // Admin sees moderation panel
    act(() => root.unmount());
    host.remove();
    mockAuthState.user = { id: 'admin1', role: 'admin', username: 'Admin' };
    mountWorkspace();
    act(() => host.querySelector('#tab-summary').click());
    expect(host.querySelector('[data-testid="chs-cem-moderation-panel"]')).not.toBeNull();
  });
});
