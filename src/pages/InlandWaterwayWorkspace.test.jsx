// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import InlandWaterwayWorkspace from './InlandWaterwayWorkspace';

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
      <MemoryRouter initialEntries={['/inland-waterways']}>
        <LanguageProvider>
          <InlandWaterwayWorkspace storage={createMockStorage()} disableRemoteFetch {...props} />
        </LanguageProvider>
      </MemoryRouter>
    );
  });
}

function setValue(el, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

beforeEach(() => {
  mockAuthState.user = null;
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('InlandWaterwayWorkspace', () => {
  it('renders semantic heading, separates passenger and cargo, and surfaces stale and conflict badges', () => {
    mount();
    expect(host.querySelector('h1').textContent).toContain('Inland Waterway Terminal Facility');
    expect(host.textContent).toContain('Conflict flagged for editorial review');
    expect(host.textContent).toContain('Stale');
    expect(host.textContent).toContain('Multi-agency');
    expect(host.textContent).toContain('Passenger Services (Separate)');
    expect(host.textContent).toContain('Cargo Handling Facilities (Officially Listed Only)');
    expect(host.textContent).toContain('Cargo list unverified — withheld');
  });

  it('supports keyboard tablist navigation and low-bandwidth toggle', () => {
    mount();
    const firstTab = host.querySelector('#iw-tab-terminals');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#iw-tab-notices').getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Update & cancellation timeline');
    expect(host.textContent).toContain('superseded');
    expect(host.textContent).toContain('cancelled');

    const lowBwCheckbox = Array.from(host.querySelectorAll('input[type="checkbox"]')).find((el) =>
      el.parentElement.textContent.toLowerCase().includes('low-bandwidth')
    );
    act(() => {
      lowBwCheckbox.click();
    });
    expect(host.querySelector('.iw-workspace').classList.contains('iw-low-bandwidth')).toBe(true);
  });

  it('filters terminals and shows empty recovery state before resetting', () => {
    mount();
    const searchInput = host.querySelector('#iw-q');
    act(() => setValue(searchInput, 'zzznonexistentterminal'));
    expect(host.textContent).toContain('No matching terminals found');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset all filters')
    );
    act(() => resetBtn.click());
    expect(host.textContent).toContain('Varanasi Multi-Modal Terminal');
  });

  it('shows unofficial translation disclosure when switching language away from English', () => {
    mount();
    const langSelect = host.querySelector('#iw-lang-select');
    act(() => setValue(langSelect, 'hi'));
    expect(host.textContent).toContain('Unofficial UI translation');
  });

  it('blocks PII and restricted navigation details in the enquiry preparation tab', () => {
    mount({ initialTab: 'enquiry' });
    const summaryBox = host.querySelector('#iw-enq-summary');
    act(() => setValue(summaryBox, 'Call 9876543210 regarding naval exclusion zone timings.'));
    expect(host.textContent).toContain('Personal or sensitive data detected');
    expect(host.textContent).toContain('Restricted navigation or security detail detected');
  });

  it('shows editorial review queue only to admins', () => {
    mount({ initialTab: 'reference' });
    expect(host.textContent).not.toContain('Editorial Review Queue (Admin / Reviewer Only)');
    act(() => root.unmount());
    host.remove();

    mockAuthState.user = { id: 'admin-1', role: 'admin' };
    mount({ initialTab: 'reference' });
    expect(host.textContent).toContain('Editorial Review Queue (Admin / Reviewer Only)');
  });
});
