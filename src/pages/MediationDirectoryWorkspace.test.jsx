// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import MediationDirectoryWorkspace from './MediationDirectoryWorkspace';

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
      <MemoryRouter initialEntries={['/mediation-directory']}>
        <LanguageProvider>
          <MediationDirectoryWorkspace storage={createMockStorage()} {...props} />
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

describe('MediationDirectoryWorkspace UI & Accessibility (#4905)', () => {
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

  it('renders semantic landmarks, skip link, provider suitability notice, and registration-free exports', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <MediationDirectoryWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Skip to mediation directory workspace');
    expect(html).toContain('<main id="chs-med-main"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Provider Determines Suitability');
    expect(html).toContain('Export Checklist (.md)');
    expect(html).toContain('Export Guide (.json)');
  });

  it('handles loading, offline, partial, failure/retry, and empty directory filters', async () => {
    let resolveFetch;
    const pendingLoader = () =>
      new Promise((resolve) => {
        resolveFetch = resolve;
      });

    mountWorkspace({ loadInitialData: pendingLoader, initialOffline: true });
    expect(host.querySelector('[data-testid="chs-med-loading"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="chs-med-offline-banner"]')).not.toBeNull();

    await act(async () => {
      resolveFetch({ partial: true, partialMessage: 'Regional roster pending confirmation.' });
    });
    expect(host.querySelector('[data-testid="chs-med-partial-banner"]')).not.toBeNull();

    act(() => root.unmount());
    host.remove();

    let attempts = 0;
    const retryLoader = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('Network timeout');
      return { partial: false };
    };
    mountWorkspace({ loadInitialData: retryLoader });
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector('[data-testid="chs-med-failure-banner"]')).not.toBeNull();
    const retryBtn = host.querySelector('[data-testid="chs-med-failure-banner"] button');
    await act(async () => {
      retryBtn.click();
    });
    expect(host.querySelector('[data-testid="chs-med-failure-banner"]')).toBeNull();

    const searchInput = host.querySelector('#med-search-query');
    act(() => setControlValue(searchInput, 'zzz_nonexistent_centre_999'));
    expect(host.querySelector('[data-testid="chs-med-empty-directory"]')).not.toBeNull();
  });

  it('routes urgent safety flags away from routine mediation and shows emergency helplines', () => {
    mountWorkspace();
    const triageTab = host.querySelector('#tab-triage');
    act(() => {
      triageTab.click();
    });

    expect(host.querySelector('[data-testid="chs-med-informational-triage"]')).not.toBeNull();
    const dvCheckbox = host.querySelector('#safety-domestic_violence_coercive_control');
    act(() => {
      dvCheckbox.click();
    });

    const urgentPanel = host.querySelector('[data-testid="chs-med-urgent-safety"]');
    expect(urgentPanel).not.toBeNull();
    expect(urgentPanel.textContent).toContain('181');
    expect(urgentPanel.textContent).toContain('112');
    expect(urgentPanel.textContent).toContain('15100');
    expect(host.querySelector('[data-testid="chs-med-informational-triage"]')).toBeNull();
  });

  it('supports keyboard tab navigation, checklist persistence with consent, and public corrections', () => {
    mountWorkspace();
    const tab1 = host.querySelector('#tab-directory');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#tab-triage').getAttribute('aria-selected')).toBe('true');

    const tab3 = host.querySelector('#tab-checklist');
    act(() => {
      tab3.click();
    });
    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Locally')
    );
    act(() => saveBtn.click());
    expect(host.querySelector('[data-testid="chs-med-draft-feedback"]').textContent).toContain(
      'Grant browser-local consent first'
    );

    const consentCheckbox = host.querySelector('#med-local-consent');
    act(() => consentCheckbox.click());
    act(() => saveBtn.click());
    expect(host.querySelector('[data-testid="chs-med-draft-feedback"]').textContent).toContain(
      'saved on this device only'
    );

    const tab4 = host.querySelector('#tab-governance');
    act(() => tab4.click());
    const corrInput = host.querySelector('#corr-issue');
    act(() =>
      setControlValue(corrInput, 'Ground-floor ADR desk updated timings confirmed on SLSA portal.')
    );
    const submitCorrBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Submit Correction for Review')
    );
    act(() => submitCorrBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(host.querySelector('[data-testid="chs-med-correction-status"]').textContent).toContain(
      'awaiting verification'
    );
    expect(host.querySelector('[data-testid="chs-med-reviewer-panel"]')).toBeNull();
  });

  it('reveals reviewer moderation panel only for admin/reviewer roles', () => {
    mockAuthState.user = { id: 'adm-1', role: 'admin', username: 'AdminReviewer' };
    mountWorkspace();
    const tab4 = host.querySelector('#tab-governance');
    act(() => tab4.click());
    expect(host.querySelector('[data-testid="chs-med-reviewer-panel"]')).not.toBeNull();
  });
});
