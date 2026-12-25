// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import WaterbodySafetyDirectoryWorkspace from './WaterbodySafetyDirectoryWorkspace';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = vi.hoisted(() => ({
  user: null,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
  useOptionalAuth: () => mockAuthState,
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

function mountWorkspace() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <LanguageProvider>
          <WaterbodySafetyDirectoryWorkspace />
        </LanguageProvider>
      </MemoryRouter>
    );
  });
}

describe('WaterbodySafetyDirectoryWorkspace UI & Accessibility (#4903)', () => {
  beforeEach(() => {
    mockAuthState.user = null;
    vi.stubGlobal('localStorage', createMockStorage());
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }))
    );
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
  });

  it('renders SSR HTML with main landmark, heading, activity check, and sensitive-location protection', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <WaterbodySafetyDirectoryWorkspace />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(html).toContain('Public Waterbody Recreation Safety Notice');
    expect(html).toContain('Check Activity-Specific Restrictions');
    expect(html).toContain('Sensitive Ecological / Restricted Zone Protection');
    expect(html).toContain('Managing Authorities');
    expect(html).toContain('Verified Emergency Contacts');
  });

  it('displays immediate danger emergency alert with 112 and rescue control links when Tehri site is selected', () => {
    mountWorkspace();
    const tehriBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Tehri Reservoir')
    );
    expect(tehriBtn).toBeTruthy();

    act(() => {
      tehriBtn.click();
    });

    const alertEl = host.querySelector('[role="alert"]');
    expect(alertEl).toBeTruthy();
    expect(alertEl.textContent).toContain('IMMEDIATE DANGER ALERT');
    expect(alertEl.textContent).toContain('Call 112');
    expect(alertEl.textContent).toContain('Call 01376-234793');
  });

  it('flags stale notices on Bhopal Upper Lake and displays superseded history on Sukhna Lake', () => {
    mountWorkspace();

    const bhopalBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Bhojtal (Upper Lake)')
    );
    act(() => bhopalBtn.click());
    expect(host.textContent).toContain('STALE / UNCONFIRMED');
    expect(host.textContent).toContain('Stale notice flagged');

    const activitySelect = host.querySelector('select[aria-label="Check activity restriction"]');
    act(() => {
      activitySelect.value = 'fishing_recreation';
      activitySelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Stale Notice Flagged — Not Silently Treated as Current');

    const sukhnaBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Sukhna Lakefront')
    );
    act(() => sukhnaBtn.click());

    const noticesTab = host.querySelector('#tab-notices');
    act(() => noticesTab.click());
    expect(host.textContent).toContain('Official Notice Feed & Preserved History');
    expect(host.textContent).toContain('SUPERSEDED by ntc-sukhna-2026-10-reopen');
    expect(host.textContent).toContain('Issuer:');
    expect(host.textContent).toContain('Effective Period:');
    expect(host.textContent).toContain('Source:');
  });

  it('separates non-official community observations and rejects sensitive coordinates', () => {
    mountWorkspace();
    const obsTab = host.querySelector('#tab-observations');
    act(() => obsTab.click());

    expect(host.textContent).toContain('NON-OFFICIAL COMMUNITY OBSERVATION');
    const zoneInput = host.querySelector('input[placeholder*="Main Pier West Steps"]');
    const noteArea = host.querySelector('textarea[placeholder*="Describe signage"]');
    const submitBtn = Array.from(host.querySelectorAll('button[type="submit"]')).find((b) =>
      b.textContent.includes('Submit Observation')
    );

    act(() => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(zoneInput, 'Nesting shoal 30.7421, 76.8188');
      zoneInput.dispatchEvent(new Event('input', { bubbles: true }));
      const taSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
      taSetter.call(noteArea, 'Observed dead fish near exact coordinates 30.7421, 76.8188');
      noteArea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    act(() => {
      submitBtn.click();
    });

    const alertEl = host.querySelector('[role="alert"]');
    expect(alertEl).toBeTruthy();
    expect(alertEl.textContent).toContain('Exact GPS coordinates');
  });
});
