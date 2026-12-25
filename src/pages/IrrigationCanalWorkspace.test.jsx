// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { LanguageProvider } from '../context/LanguageContext';
import IrrigationCanalWorkspace from './IrrigationCanalWorkspace';
import {
  makeMinimalJpegWithExifGps,
  makeSpoofedHtmlAsPng,
} from '../data/__fixtures__/irrigationCanalFixtures';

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
      <MemoryRouter initialEntries={['/irrigation-canal']}>
        <LanguageProvider>
          <IrrigationCanalWorkspace storage={createMockStorage()} {...props} />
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

describe('IrrigationCanalWorkspace UI & Accessibility (#4343)', () => {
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

  it('renders semantic landmarks, skip link, non-submission notice, and registration-free exports', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <IrrigationCanalWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );

    expect(html).toContain('Skip to irrigation canal workspace');
    expect(html).toContain('<main id="chs-canal-main"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('No Official Submission Inside This App:');
    expect(html).toContain('Export Checklist (.md)');
    expect(html).toContain('Export Evidence Index (.json)');
  });

  it('renders loading, offline, partial, failure with retry, and empty filter states', async () => {
    let resolveFetch;
    const pendingLoader = () =>
      new Promise((resolve) => {
        resolveFetch = resolve;
      });

    mountWorkspace({ loadInitialData: pendingLoader, initialOffline: true });
    expect(host.querySelector('[data-testid="chs-canal-loading"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="chs-canal-offline-banner"]')).not.toBeNull();

    await act(async () => {
      resolveFetch({ partial: true, partialMessage: 'Delhi CGHS circular awaiting verification.' });
    });
    expect(host.querySelector('[data-testid="chs-canal-partial-banner"]')).not.toBeNull();

    // Failure & Retry recovery
    act(() => root.unmount());
    host.remove();
    mountWorkspace({
      loadInitialData: async () => {
        throw new Error('Irrigation Authority source timeout');
      },
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.querySelector('[data-testid="chs-canal-failure-banner"]')).not.toBeNull();

    // Empty state + one-step filter reset
    act(() => root.unmount());
    host.remove();
    mountWorkspace();
    const searchInput = host.querySelector('#chs-canal-search-q');
    act(() => {
      setControlValue(searchInput, 'zzzz-nonexistent-canal-query');
    });
    expect(host.querySelector('[data-testid="chs-canal-empty-state"]')).not.toBeNull();

    const resetBtn = host.querySelector('[data-testid="chs-canal-reset-filters"]');
    act(() => {
      resetBtn.click();
    });
    expect(host.querySelector('[data-testid="chs-canal-empty-state"]')).toBeNull();
    expect(host.querySelector('[data-testid="chs-canal-live-region"]').textContent).toContain('reset');
  });

  it('supports keyboard tab navigation, gated upload sanitization, and mandatory review before copy/print', async () => {
    mountWorkspace();

    const tabs = host.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(4);

    // ArrowRight moves to Tab 2 (Water-Access Grievance Prep)
    act(() => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    // File input disabled until privacy disclosure checkbox is checked
    const fileInput = host.querySelector('[data-testid="chs-canal-file-input"]');
    expect(fileInput.disabled).toBe(true);

    const uploadConsent = host.querySelector('[data-testid="chs-canal-upload-consent"]');
    act(() => {
      uploadConsent.click();
    });
    expect(fileInput.disabled).toBe(false);

    // Reject spoofed PNG
    const badBytes = makeSpoofedHtmlAsPng();
    const badFile = {
      name: 'fake.png',
      type: 'image/png',
      arrayBuffer: async () => badBytes.buffer,
    };
    await act(async () => {
      Object.defineProperty(fileInput, 'files', { value: [badFile], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(host.querySelector('[data-testid="chs-canal-upload-error"]')).not.toBeNull();

    // Accept GPS-tagged JPEG and strip EXIF/GPS
    const jpgBytes = makeMinimalJpegWithExifGps();
    const goodFile = {
      name: 'notice_photo.jpg',
      type: 'image/jpeg',
      arrayBuffer: async () => jpgBytes.buffer,
    };
    await act(async () => {
      Object.defineProperty(fileInput, 'files', { value: [goodFile], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
    expect(host.querySelector('[data-testid="chs-canal-upload-error"]')).toBeNull();
    expect(host.querySelector('[data-testid="chs-canal-upload-success"]')?.textContent).toContain('exif');

    // End key jumps to Tab 4 (Summary, Review & Glossary)
    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    const copyBtn = host.querySelector('[data-testid="chs-canal-copy-summary"]');
    const printBtn = host.querySelector('[data-testid="chs-canal-print-summary"]');
    expect(copyBtn.disabled).toBe(true);
    expect(printBtn.disabled).toBe(true);

    const reviewCheckbox = host.querySelector('[data-testid="chs-canal-review-confirm"]');
    act(() => {
      reviewCheckbox.click();
    });
    expect(copyBtn.disabled).toBe(false);
    expect(printBtn.disabled).toBe(false);

    // Editing generated text resets confirmation gate
    const editor = host.querySelector('#chs-canal-summary-editor');
    act(() => {
      setControlValue(editor, `${editor.value}\nAdded follow-up reference date 2026-12-20.`);
    });
    expect(reviewCheckbox.checked).toBe(false);
    expect(copyBtn.disabled).toBe(true);
  });

  it('shows moderation queue only for admin/reviewer, labels unofficial translations, and keeps responsive CSS safe', () => {
    // Guest cannot see moderation queue on Tab 3
    mountWorkspace();
    const tab3 = host.querySelector('#chs-canal-tab-authorities');
    act(() => tab3.click());
    expect(host.querySelector('[data-testid="chs-canal-moderation-panel"]')).toBeNull();

    // Admin can see moderation queue
    act(() => root.unmount());
    host.remove();
    mockAuthState.user = { id: 'adm-1', role: 'admin', username: 'Admin' };
    mountWorkspace();
    act(() => host.querySelector('#chs-canal-tab-authorities').click());
    expect(host.querySelector('[data-testid="chs-canal-moderation-panel"]')).not.toBeNull();

    // Non-English language displays unofficial-translation warning
    const storageWithHi = createMockStorage();
    storageWithHi.setItem('civicbridge_lang', 'hi');
    vi.stubGlobal('localStorage', storageWithHi);
    const hiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <IrrigationCanalWorkspace storage={storageWithHi} />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(hiHtml).toContain('Unofficial UI translation active (hi)');
    expect(hiHtml).toContain('Service guidance shown in English');

    // Responsive CSS overflow & touch-target invariants
    const css = readFileSync(path.resolve('src/pages/IrrigationCanalWorkspace.css'), 'utf8');
    expect(css).toContain('overflow-x: hidden');
    expect(css).toContain('min-height: 44px');
    expect(css).toContain('@media (max-width: 768px)');
    expect(css).toContain('@media print');
  });
});
