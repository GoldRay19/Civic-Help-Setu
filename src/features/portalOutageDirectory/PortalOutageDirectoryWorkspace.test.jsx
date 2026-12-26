// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import PortalOutageDirectoryWorkspace from './PortalOutageDirectoryWorkspace';
import { SEED_OUTAGE_RECORDS } from './catalog';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = {
  user: null,
  logout: vi.fn(),
};

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => mockAuthState,
  AuthProvider: ({ children }) => children,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

const EVAL_NOW = '2026-12-26T06:00:00.000Z';

let root = null;
let container = null;

function setNativeValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function mountWorkspace(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <NetworkProvider>
          <LanguageProvider>
            <PortalOutageDirectoryWorkspace
              evaluationNow={EVAL_NOW}
              customStorage={props.customStorage || makeMemoryStorage()}
              {...props}
            />
          </LanguageProvider>
        </NetworkProvider>
      </MemoryRouter>
    );
  });
}

const findButtonByText = (text) =>
  [...container.querySelectorAll('button')].find((b) => b.textContent.includes(text));

describe('PortalOutageDirectoryWorkspace', () => {
  beforeEach(() => {
    mockAuthState.user = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (container) container.remove();
    root = null;
    container = null;
  });

  it('renders accessible headings, disclaimers, jurisdiction separation, and SSR-safe markup', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NetworkProvider>
          <LanguageProvider>
            <PortalOutageDirectoryWorkspace evaluationNow={EVAL_NOW} customStorage={makeMemoryStorage()} />
          </LanguageProvider>
        </NetworkProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Official Portal Outage Notice &amp; Alternate Service Channel Directory');
    expect(html).toContain('Reference Directory — Not Live Monitoring');
    expect(html).toContain('Guidance, not an official decision.');
    expect(html).toContain('Illustrative Reference Sample');
    expect(html).toContain('Skip to directory content');
    expect(html).toContain('role="tablist"');
  });

  it('filters by jurisdiction level and shows empty state with reset action', () => {
    mountWorkspace();

    act(() => {
      findButtonByText('Municipal / Local Body').click();
    });
    expect(container.textContent).toContain('Municipal Corporation of Delhi');
    expect(container.textContent).not.toContain('Parivahan Transport Services Portal');

    setNativeValue(container.querySelector('#pod-search-input'), 'zzzz-no-such-portal');
    expect(container.textContent).toContain('No matching notices found');

    act(() => {
      findButtonByText('Reset filters').click();
    });
    expect(container.textContent).toContain('Parivahan Transport Services Portal');
  });

  it('supports keyboard arrow navigation between tabs and saves redacted user-entered notes', () => {
    const storage = makeMemoryStorage();
    mountWorkspace({ customStorage: storage });

    const dirTab = container.querySelector('#pod-tab-directory');
    dirTab.focus();
    act(() => {
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });

    const journeyTab = container.querySelector('#pod-tab-journey');
    expect(journeyTab.getAttribute('aria-selected')).toBe('true');

    // Progress updates when a step checkbox is toggled
    const stepCheckbox = container.querySelector('#pod-panel-journey .pod-checklist input[type="checkbox"]');
    act(() => {
      stepCheckbox.click();
    });
    expect(container.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('20');

    // User-entered note is redaction-safe and explicitly labelled as not official status
    setNativeValue(
      container.querySelector('#pod-personal-note'),
      'Saw maintenance screen. Contact test@example.org OTP 112233.'
    );
    act(() => {
      container.querySelector('#pod-panel-journey form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    expect(container.textContent).toContain('redacted automatically');
    expect(container.textContent).not.toContain('test@example.org');
    expect(container.textContent).not.toContain('112233');
    expect(container.textContent).toContain('User-entered note — NOT official case status');
  });

  it('restricts publishing and audit log access to authorized reviewers and validates inputs', () => {
    mountWorkspace({ initialRecords: SEED_OUTAGE_RECORDS });

    act(() => {
      container.querySelector('#pod-tab-review').click();
    });
    const publishBtn = findButtonByText('Reviewer role required to publish');
    expect(publishBtn).toBeTruthy();
    expect(publishBtn.disabled).toBe(true);
    expect(container.textContent).toContain('Restricted: sign in as an authorized reviewer');

    // Validation preview still works without admin privileges
    act(() => {
      findButtonByText('Run validation & duplicate check').click();
    });
    expect(container.textContent).toContain('Validation failed');

    // Unmount and remount as admin to confirm publish button enables
    act(() => root.unmount());
    container.remove();
    mockAuthState.user = { id: 'admin-1', username: 'reviewer', role: 'admin' };
    mountWorkspace({ initialRecords: SEED_OUTAGE_RECORDS });
    act(() => {
      container.querySelector('#pod-tab-review').click();
    });
    expect(findButtonByText('Publish to directory').disabled).toBe(false);
  });

  it('renders error and retry states safely', () => {
    mountWorkspace({ initialError: 'Unable to reach local archive.' });
    expect(container.querySelector('[role="alert"]').textContent).toContain('Unable to reach local archive.');

    act(() => {
      findButtonByText('Retry').click();
    });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });
});
