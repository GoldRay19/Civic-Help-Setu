// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { LanguageContext } from '../context/LanguageContext';
import ConsumerFacilitationDirectoryWorkspace from './ConsumerFacilitationDirectoryWorkspace';
import {
  SYNTHETIC_ACTORS,
  SYNTHETIC_PII_SENTINELS,
} from '../data/__fixtures__/consumerFacilitationFixtures';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = vi.hoisted(() => ({ user: null }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findByText(container, selector, pattern) {
  return Array.from(container.querySelectorAll(selector)).find((el) =>
    pattern.test(el.textContent || '')
  );
}

describe('ConsumerFacilitationDirectoryWorkspace', () => {
  let container;
  let root;

  function mount(props = {}) {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const storage = props.storage || makeMemoryStorage();
    act(() => {
      root.render(
        <LanguageContext.Provider value={{ language: 'en', t: (_k, fallback) => fallback || _k }}>
          <ConsumerFacilitationDirectoryWorkspace storage={storage} {...props} />
        </LanguageContext.Provider>
      );
    });
    return { container, storage };
  }

  function unmount() {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    if (container && container.parentNode) {
      container.parentNode.removeChild(container);
      container = null;
    }
  }

  beforeEach(() => {
    mockAuthState.user = null;
  });

  afterEach(() => {
    unmount();
  });

  it('renders independent-platform notice, filters directory, and handles empty state', () => {
    mount();
    expect(container.textContent).toMatch(/NOT a government authority/i);
    expect(container.textContent).toMatch(/e-Jagriti Online Consumer Filing & Facilitation Portal/i);

    const flagSelect = container.querySelector('#cfd-flag');
    act(() => setInputValue(flagSelect, 'unavailable'));
    expect(container.textContent).toMatch(/Municipal Consumer Help Desk/i);

    const searchInput = container.querySelector('#cfd-search');
    act(() => setInputValue(searchInput, 'zzzz-no-such-centre'));
    expect(container.textContent).toMatch(/No directory entries match your current filters/i);

    const clearBtn = findByText(container, 'button', /Clear all filters/i);
    act(() => clearBtn.click());
    expect(container.textContent).toMatch(/National Consumer Helpline/i);
  });

  it('supports keyboard-only navigation across ARIA tabs and renders offline banner', () => {
    mount({ initialOffline: true });
    expect(container.textContent).toMatch(/Offline mode:/i);

    const dirTab = container.querySelector('#chs-cfd-tab-directory');
    const rulesTab = container.querySelector('#chs-cfd-tab-rules');
    const sourcesTab = container.querySelector('#chs-cfd-tab-sources');

    dirTab.focus();
    act(() => {
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(rulesTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      rulesTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      sourcesTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(dirTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles loading, error, and retry states cleanly', async () => {
    let calls = 0;
    const loader = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('Simulated network outage');
      return {};
    });

    await act(async () => {
      mount({ loadInitialData: loader });
    });
    expect(container.textContent).toMatch(/Simulated network outage/i);

    const retryBtn = findByText(container, 'button', /Retry loading/i);
    await act(async () => {
      retryBtn.click();
    });
    expect(container.querySelector('#chs-cfd-tab-directory')).toBeTruthy();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('separates user-entered chronology from official status, blocks PII, and persists draft with consent', () => {
    const storage = makeMemoryStorage();
    mount({ storage });

    act(() => container.querySelector('#chs-cfd-tab-journey').click());

    const consentCheckbox = findByText(
      container,
      'label',
      /Enable consent-gated draft saving/i
    ).querySelector('input[type="checkbox"]');
    act(() => consentCheckbox.click());

    // Reject PII inside timeline note
    act(() => {
      setInputValue(container.querySelector('#cfd-ev-date'), '2026-12-12');
      setInputValue(container.querySelector('#cfd-ev-summary'), SYNTHETIC_PII_SENTINELS.phoneText);
    });
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.querySelector('[role="alert"]').textContent).toMatch(/Remove personal data/i);

    // Add valid note
    act(() => {
      setInputValue(
        container.querySelector('#cfd-ev-summary'),
        'Visited seller counter and asked for repair date.'
      );
    });
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toMatch(/User-entered note · NOT official status/i);

    // Unmount and remount to confirm draft recovery
    unmount();
    mount({ storage });
    expect(container.textContent).toMatch(/Saved draft recovered:/i);
  });

  it('gates reviewer moderation and audit history behind reviewer/admin role', () => {
    mockAuthState.user = SYNTHETIC_ACTORS.citizen;
    mount();
    act(() => container.querySelector('#chs-cfd-tab-sources').click());
    expect(container.textContent).toMatch(/Reviewer\/admin permissions are required/i);
    unmount();

    mockAuthState.user = SYNTHETIC_ACTORS.reviewer;
    mount();
    act(() => container.querySelector('#chs-cfd-tab-sources').click());
    const decisionBtn = findByText(container, 'button', /Record decision/i);
    expect(decisionBtn).toBeTruthy();

    act(() => {
      setInputValue(container.querySelector('#cfd-rev-target'), 'src-ejagriti-portal');
      setInputValue(
        container.querySelector('#cfd-rev-note'),
        'Verified active e-Jagriti HTTPS portal link.'
      );
    });
    act(() => {
      decisionBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toMatch(/Auditable Change History \(1\)/i);
  });
});
