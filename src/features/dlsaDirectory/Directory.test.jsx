// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/dlsa-panel-mediation-directory.js';
import { FACILITY_RECORDS } from './data.js';
import DlsaDirectoryPage from './Directory.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function setInputValue(el, value) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <DlsaDirectoryPage {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  container = null;
  root = null;
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  vi.restoreAllMocks();
});

describe('DlsaDirectoryPage integration tests (#6238)', () => {
  it('completes the main user journey across lookup, boundary resolution, revised rosters, camps, eligibility, and printable sheet', async () => {
    const { default: RouteComponent } = await routes[0].load();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <MemoryRouter>
          <RouteComponent />
        </MemoryRouter>,
      );
    });

    // Single H1 and no file upload inputs
    expect(all('h1')).toHaveLength(1);
    expect(all('input[type="file"]')).toHaveLength(0);

    // Boundary lookup: querying Thane resolves to Palghar with effective date notice
    setInputValue(find('#dlsa-filter-state'), 'MH');
    setInputValue(find('#dlsa-filter-district'), 'Thane');
    expect(container.textContent).toContain('District Boundary / Name Update');
    expect(container.textContent).toContain('2014-08-01');
    expect(container.textContent).toContain('Palghar');

    // Privacy warning on sensitive pattern typed into search
    setInputValue(find('#dlsa-filter-search'), '1234 5678 9012');
    expect(container.textContent).toContain('Privacy Warning:');
    setInputValue(find('#dlsa-filter-search'), '');

    // Keyboard tab navigation to Panel Rosters & Separation
    const firstTab = find('#dlsa-tab-facilities');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('dlsa-tab-panels');
    expect(container.textContent).toContain('Strict Separation Policy');
    expect(container.textContent).toContain('Revised Appointment Diff (v1.0 → v2.0)');
    expect(container.textContent).toContain('EXCLUDED — Private Advertising');

    // Navigate to Mediation Camps & Changes
    act(() => {
      find('#dlsa-tab-camps').click();
    });
    expect(container.textContent).toContain('Venue Changed');
    expect(container.textContent).toContain('ADR Centre Building');

    // Navigate to Eligibility, Channels & Terms
    act(() => {
      find('#dlsa-tab-eligibility').click();
    });
    expect(container.textContent).toContain('Section 12(a)–(g)');
    expect(container.textContent).toContain('15100');
    setInputValue(find('#dlsa-glossary-search'), 'LADC');
    expect(container.textContent).toContain('Legal Aid Defense Counsel');

    // Navigate to Checklist & Print Sheet
    act(() => {
      find('#dlsa-tab-checklist').click();
    });
    setInputValue(find('#dlsa-print-mode'), 'appointment');
    const firstCheckbox = find('.dlsa-dir-checklist input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(find('.dlsa-dir-print-sheet pre').textContent).toContain('[x] Confirm the correct district');

    setInputValue(find('#dlsa-print-mode'), 'contact');
    expect(find('.dlsa-dir-print-sheet pre').textContent).toContain('DLSA / LEGAL SERVICES OFFICIAL CONTACT CARD');
  });

  it('handles failed source retrieval and recovers on retry', async () => {
    const sourceLoader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Upstream portal 503'))
      .mockResolvedValueOnce({ facilities: [FACILITY_RECORDS[0]] });

    mount({ sourceLoader, initialFacilities: [FACILITY_RECORDS[0]] });

    // Wait for initial mount fetch failure
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(container.textContent).toContain('Could not retrieve live directory source');
    expect(container.textContent).toContain('Upstream portal 503');

    // Retry succeeds
    const retryBtn = all('button').find((b) => b.textContent.includes('Retry / Refresh Source'));
    await act(async () => {
      retryBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(sourceLoader).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('Verified snapshot ready');
  });

  it('renders loading, empty, and unavailable-source states explicitly', () => {
    mount({ initialStatus: 'loading', initialFacilities: FACILITY_RECORDS });
    expect(container.textContent).toContain('Loading official directory records');
    act(() => root.unmount());
    container.remove();

    mount({ initialStatus: 'empty', initialFacilities: [] });
    expect(container.textContent).toContain('No matching official facilities found');
    act(() => root.unmount());
    container.remove();

    mount({ initialStatus: 'unavailable', initialFacilities: [FACILITY_RECORDS[0]] });
    expect(container.textContent).toContain('Official live source temporarily unavailable');
  });

  it('filters to broken official links and stale records cleanly', () => {
    mount();
    const toggles = all('.dlsa-dir-toggles input[type="checkbox"]');
    const flaggedLinksCheckbox = toggles[1];
    act(() => {
      flaggedLinksCheckbox.click();
    });
    expect(container.textContent).toContain('Lucknow');
    expect(container.textContent).toContain('Broken official link (404)');
    expect(container.textContent).not.toContain('District Legal Services Authority (DLSA), Pune');
  });
});
