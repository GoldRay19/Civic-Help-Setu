// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import PlannedShutdownMonitorWorkspace from './PlannedShutdownMonitorWorkspace';
import { PLANNED_SHUTDOWN_STORAGE_KEY } from '../data/plannedShutdownMonitorData';
import { setCurrentActor } from '../services/accessControl';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mockAuthState = vi.hoisted(() => ({ user: null }));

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

function mount(props = {}) {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/planned-shutdown-monitor']}>
        <LanguageProvider>
          <PlannedShutdownMonitorWorkspace storage={props.storage || createMockStorage()} {...props} />
        </LanguageProvider>
      </MemoryRouter>
    );
  });
}

function setValue(el, value) {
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

describe('PlannedShutdownMonitorWorkspace (#6125)', () => {
  beforeEach(() => {
    mockAuthState.user = null;
    setCurrentActor(null);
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

  it('renders semantic landmarks, skip link, non-authority disclaimer, and illustrative fixture labels', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <PlannedShutdownMonitorWorkspace storage={createMockStorage()} />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(html).toContain('Skip to planned shutdown monitor workspace');
    expect(html).toContain('<main id="psm-main-content"');
    expect(html).toContain('Civic Help Setu is not a government authority');
    expect(html).toContain('Illustrative Sample (Not Live)');
    expect(html).toContain('Print Summary');
    expect(html).toContain('Export Checklist (.md)');
    expect(html).toContain('Export Summary (.json)');
  });

  it('renders loading, offline, error-with-retry, and empty filter states', async () => {
    let failFirst = true;
    const loader = vi.fn(async () => {
      if (failFirst) {
        failFirst = false;
        throw new Error('Source sync timeout');
      }
      return { notices: [] };
    });

    mount({ loadInitialData: loader, initialOffline: true });
    expect(host.querySelector('[data-testid="psm-loading-state"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="psm-offline-banner"]')).not.toBeNull();

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.querySelector('[data-testid="psm-error-state"]')).not.toBeNull();

    const retryBtn = host.querySelector('[data-testid="psm-error-state"] button');
    await act(async () => {
      retryBtn.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(loader).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[data-testid="psm-empty-notices"]')).not.toBeNull();
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    mount();
    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(5);
    act(() => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
  });

  it('separates user-entered observations from official status and rejects PII input', () => {
    mount();
    const timelineTab = host.querySelector('#psm-tab-timeline');
    act(() => timelineTab.click());

    expect(host.querySelector('[data-testid="psm-official-column"]').textContent).toContain('Official Record Only');
    expect(host.querySelector('[data-testid="psm-user-column"]').textContent).toContain('NOT Official Status');

    const noteInput = host.querySelector('#psm-obs-note');
    const form = host.querySelector('#psm-panel-timeline form');

    // PII rejected
    act(() => {
      setValue(noteInput, 'My Aadhaar is 1234 5678 9012');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('#psm-panel-timeline [role="alert"]').textContent).toContain('Rejected');

    // Clean observation saved as user-entered without altering official outcome
    const beforeOutcome = host.querySelector('[data-testid="psm-official-outcome"]').textContent;
    act(() => {
      setValue(host.querySelector('#psm-obs-corridor'), 'Corridor A');
      setValue(noteInput, 'Supply returned locally around 16:30');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="psm-user-column"]').textContent).toContain('User-entered');
    expect(host.querySelector('[data-testid="psm-official-outcome"]').textContent).toBe(beforeOutcome);
  });

  it('keeps jurisdiction rules separated, tracks required vs optional checklist, and recovers consented drafts', () => {
    const storage = createMockStorage();
    storage.setItem(
      PLANNED_SHUTDOWN_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        consentGranted: true,
        utilityType: 'electricity',
        selectedState: 'Delhi',
        selectedNoticeId: 'psn-dl-elec-2026-001-v2',
        checkedChecklist: { 'chk-notice-copy': true },
        userObservations: [],
        privateNotes: 'Saved reminder',
        updatedAt: '2026-12-26T08:00:00Z',
      })
    );

    mount({ storage });
    expect(host.querySelector('[data-testid="psm-draft-recovered"]')).not.toBeNull();

    // Rules separated by level
    act(() => host.querySelector('#psm-tab-rules').click());
    expect(host.querySelector('[data-testid="psm-rule-bucket-national"]').textContent).toContain('National');
    expect(host.querySelector('[data-testid="psm-rule-bucket-state"]').textContent).toContain('Delhi');
    expect(host.querySelector('[data-testid="psm-rule-bucket-state"]').textContent).not.toContain('UPERC');

    // Checklist progress
    act(() => host.querySelector('#psm-tab-checklist').click());
    expect(host.querySelector('#psm-panel-checklist').textContent).toContain('1 / 4');
    act(() => host.querySelector('#chk-area-corridor').click());
    expect(host.querySelector('#psm-panel-checklist').textContent).toContain('2 / 4');
  });

  it('restricts governance moderation controls to admin reviewers', () => {
    mount();
    act(() => host.querySelector('#psm-tab-routing').click());
    expect(host.querySelector('[data-testid="psm-governance-panel"]').textContent).toContain('Read-only view');

    act(() => root.unmount());
    host.remove();

    mockAuthState.user = { id: 'admin-1', role: 'admin', name: 'Admin' };
    setCurrentActor(mockAuthState.user);
    mount();
    act(() => host.querySelector('#psm-tab-routing').click());
    const approveBtn = [...host.querySelectorAll('#psm-panel-routing button')].find((b) =>
      b.textContent.includes('Approve')
    );
    expect(approveBtn).toBeDefined();
    act(() => {
      setValue(host.querySelector('#psm-rev-reason'), 'Checked portal');
      approveBtn.click();
    });
    expect(host.querySelector('[data-testid="psm-governance-panel"]').textContent).toContain('approved');
  });
});
