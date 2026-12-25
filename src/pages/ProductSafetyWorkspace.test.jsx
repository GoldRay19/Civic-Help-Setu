// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import ProductSafetyWorkspace from './ProductSafetyWorkspace';
import { makeSpoofedHtmlAsPng } from '../data/__fixtures__/productSafetyFixtures';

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
      <MemoryRouter initialEntries={['/product-safety-workspace']}>
        <LanguageProvider>
          <ProductSafetyWorkspace storage={createMockStorage()} {...props} />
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

describe('ProductSafetyWorkspace UI & Accessibility (#4902)', () => {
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

  it('renders semantic landmarks, skip link, non-diagnostic boundary, and no-auto-submit notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <ProductSafetyWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Skip to product safety workspace');
    expect(html).toContain('<main id="chs-ps-main"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('No Diagnosis &amp; No Automatic Submission');
    expect(html).toContain('Authority-Sourced Safe-Handling Guidance Only');
    expect(html).toContain('Bureau of Indian Standards (BIS)');
  });

  it('updates regulator routing dynamically and withholds unverified safe-handling guidance', async () => {
    mountWorkspace();

    const categorySelect = host.querySelector('#ps-category');
    const issueSelect = host.querySelector('#ps-issue');

    await act(async () => {
      setControlValue(categorySelect, 'household_chemicals_pesticides');
      setControlValue(issueSelect, 'chemical_contamination_fumes');
    });

    const routingResult = host.querySelector('[data-testid="chs-ps-routing-result"]');
    expect(routingResult.textContent).toContain('CIBRC');

    // Unverified chemical source must be withheld rather than displaying unsourced tips
    const safeHandling = host.querySelector('[data-testid="chs-ps-safe-handling"]');
    expect(safeHandling.textContent).toContain('unavailable or awaiting verification');
  });

  it('supports loading, offline, partial, failure-retry, keyboard tablist, and 3-way record separation', async () => {
    let resolveLoad;
    const loader = () =>
      new Promise((resolve) => {
        resolveLoad = resolve;
      });

    mountWorkspace({ loadInitialData: loader, initialOffline: true });
    expect(host.querySelector('[data-testid="chs-ps-loading"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="chs-ps-offline-banner"]')).not.toBeNull();

    await act(async () => {
      resolveLoad({ partial: true, partialMessage: 'State chemical cell awaiting verification.' });
    });
    expect(host.querySelector('[data-testid="chs-ps-partial-banner"]')).not.toBeNull();

    // Keyboard navigate to Tab 3 (Recalls vs Complaints vs Incidents)
    const tab1 = host.querySelector('#tab-routing');
    await act(async () => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#tab-evidence').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host.querySelector('#tab-records').click();
    });
    expect(host.querySelector('[data-testid="chs-ps-section-recalls"]').textContent).toContain('Official Recall Notice');
    expect(host.querySelector('[data-testid="chs-ps-section-complaints"]').textContent).toContain('Consumer Complaint Channel');
    expect(host.querySelector('[data-testid="chs-ps-section-incidents"]').textContent).toContain('Unverified User Incident Report');

    // Test retry on failed initial load
    act(() => root.unmount());
    host.remove();

    let attempts = 0;
    mountWorkspace({
      loadInitialData: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('Network error');
        return { partial: false };
      },
    });
    await act(async () => {});
    expect(host.querySelector('[data-testid="chs-ps-error-banner"]')).not.toBeNull();
    await act(async () => {
      host.querySelector('[data-testid="chs-ps-error-banner"] button').click();
    });
    expect(host.querySelector('[data-testid="chs-ps-error-banner"]')).toBeNull();
  });

  it('blocks PII in local intake, gates file uploads & exports behind explicit confirmation, and hides moderation from citizens', async () => {
    mockAuthState.user = { id: 'u1', role: 'citizen' };
    mountWorkspace();

    await act(async () => {
      host.querySelector('#tab-records').click();
    });
    expect(host.querySelector('[data-testid="chs-ps-moderation-queue"]')).toBeNull();

    await act(async () => {
      host.querySelector('#tab-evidence').click();
    });

    // File input must be disabled until privacy disclosure checkbox is checked
    const fileInput = host.querySelector('#ps-file-input');
    expect(fileInput.disabled).toBe(true);

    const defectInput = host.querySelector('#ps-defect');
    await act(async () => {
      setControlValue(defectInput, 'Overheated near cord. Call 9876543210 for replacement.');
    });
    expect(host.querySelector('[data-testid="chs-ps-pii-alert"]')).not.toBeNull();

    // Check Tab 4 redacted export and review gate
    await act(async () => {
      host.querySelector('#tab-export').click();
    });
    const preview = host.querySelector('[data-testid="chs-ps-redacted-preview"]');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).toContain('[REDACTED_PHONE]');

    const copyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy Redacted Summary')
    );
    expect(copyBtn.disabled).toBe(true);
    expect(makeSpoofedHtmlAsPng().length).toBeGreaterThan(0);
  });
});
