// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/legal-aid-panel-directory.js';
import { FACILITY_RECORDS } from './data.js';
import LegalAidPanelDirectoryPage from './Directory.jsx';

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
        <LegalAidPanelDirectoryPage {...props} />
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

describe('LegalAidPanelDirectoryPage integration tests (#5229)', () => {
  it('completes the main user journey across lookup, boundary resolution, rosters, camps, eligibility, and printable sheet', async () => {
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

    // Keyboard tab navigation to Panel Rosters & Referral Info
    const firstTab = find('#dlsa-tab-facilities');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('dlsa-tab-panels');
    expect(container.textContent).toContain('Strict Separation Policy');
    expect(container.textContent).toContain('Referral Procedure');
    expect(container.textContent).toContain('Feedback Route');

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
    expect(find('.dlsa-dir-print-sheet pre').textContent).toContain('LEGAL AID PANEL OFFICIAL CONTACT CARD');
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

  it('displays referral procedure and feedback route info per facility card', () => {
    mount();
    // The first facility card should have Referral Procedure and Feedback Route buttons
    const referralBtn = all('button').find((b) => b.textContent.includes('Referral Procedure'));
    expect(referralBtn).toBeTruthy();
    const feedbackBtn = all('button').find((b) => b.textContent.includes('Feedback Route'));
    expect(feedbackBtn).toBeTruthy();
    // Clicking Referral Procedure should show announcement
    act(() => {
      referralBtn.click();
    });
    expect(container.textContent).toContain('Referral:');
    act(() => {
      feedbackBtn.click();
    });
    expect(container.textContent).toContain('Feedback:');
  });

  it('renders sensitive input warning when Aadhaar/PAN/phone/email entered in search', () => {
    mount();
    // Type Aadhaar-like number into district search
    setInputValue(find('#dlsa-filter-district'), '1234 5678 9012');
    expect(container.textContent).toContain('Privacy Warning:');
    // Clear it
    setInputValue(find('#dlsa-filter-district'), '');
    expect(container.textContent).not.toContain('Privacy Warning:');
  });

  it('respects district boundary alias resolution (Thane → Palghar)', () => {
    mount();
    setInputValue(find('#dlsa-filter-state'), 'MH');
    setInputValue(find('#dlsa-filter-district'), 'Thane');
    expect(container.textContent).toContain('Palghar');
    expect(container.textContent).toContain('2014-08-01');
  });

  it('shows expired/stale records flagged correctly with freshness badges', () => {
    mount();
    const staleBadges = all('.dlsa-dir-badge--warn');
    expect(staleBadges.length).toBeGreaterThan(0);
    // Check that some cards have stale/outdated badges
    const rosterBadges = all('.dlsa-dir-badge--neutral');
    expect(rosterBadges.length).toBeGreaterThan(0);
  });
});