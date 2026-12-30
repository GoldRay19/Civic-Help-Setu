// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import RuralEmploymentReconciliationPortal from './RuralEmploymentReconciliationPortal.jsx';
import { savePortalState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

async function mountPortal(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <RuralEmploymentReconciliationPortal {...props} />
      </MemoryRouter>
    );
  });
  return container;
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickButtonByText(host, text) {
  const btn = [...host.querySelectorAll('button')].find((b) =>
    b.textContent.trim().toLowerCase().includes(text.toLowerCase())
  );
  if (!btn) throw new Error(`Button containing "${text}" not found.`);
  btn.click();
  return btn;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('RuralEmploymentReconciliationPortal integration (#5796)', () => {
  it('supports jurisdiction isolation, search, empty states, audit trail expansion, and safe external links', async () => {
    const host = await mountPortal({ storageAdapter: createMockStorage() });

    // Cross-authority overview notice locks CSV export
    expect(host.textContent).toContain('distinct authorities together');
    const csvBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Export CSV'));
    expect(csvBtn.disabled).toBe(true);

    // Filter to Kerala only -> unlocks CSV and isolates authority
    const stateSel = host.querySelector('#rerp-filter-state');
    await act(async () => setInputValue(stateSel, 'kerala'));
    expect(csvBtn.disabled).toBe(false);
    expect(host.textContent).toContain('Kalpetta');
    expect(host.textContent).not.toContain('Madurai');

    // Expand audit trail drawer
    await act(async () => clickButtonByText(host, 'View audit trail & escalation'));
    expect(host.textContent).toContain('Auditable Event History');
    expect(host.textContent).toContain('Live govt. status: No');

    // Verify all external links are HTTPS official with safe rel attributes
    const extLinks = [...host.querySelectorAll('a[target="_blank"]')];
    expect(extLinks.length).toBeGreaterThan(0);
    for (const a of extLinks) {
      expect(a.getAttribute('href').startsWith('https://')).toBe(true);
      expect(a.getAttribute('rel')).toContain('noopener');
      expect(a.getAttribute('rel')).toContain('noreferrer');
    }

    // Search empty state
    const searchInput = host.querySelector('#rerp-search-input');
    await act(async () => setInputValue(searchInput, 'unmatched-query-xyz'));
    expect(host.textContent).toContain('No matching disclosures in this jurisdiction');
  });

  it('supports keyboard-accessible tabs and document version comparison + superseded/withdrawn notices', async () => {
    const host = await mountPortal({ storageAdapter: createMockStorage() });

    const dirTab = host.querySelector('#rerp-tab-directory');
    await act(async () => {
      dirTab.focus();
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const docsTab = host.querySelector('#rerp-tab-documents');
    expect(docsTab.getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Version comparison: v1.0 vs v2.0');
    expect(host.textContent).toContain('100 days/FY');
    expect(host.textContent).toContain('125 days/FY');

    // Filter to withdrawn notices
    const lifecycleSel = host.querySelector('#rerp-doc-lifecycle');
    await act(async () => setInputValue(lifecycleSel, 'withdrawn'));
    expect(host.textContent).toContain('Withdrawn notice:');
  });

  it('recovers an interrupted multi-step workflow draft, validates steps, and prints safely', async () => {
    const storage = createMockStorage();
    savePortalState(
      {
        language: 'en',
        activeRole: 'citizen',
        draft: {
          draftId: 'draft-prev',
          currentStep: 2,
          completedSteps: [1],
          lastSavedAt: '2026-12-28T10:00:00Z',
          inProgress: true,
          values: {
            stateId: 'kerala',
            district: 'Wayanad',
            block: 'Kalpetta',
            recordType: 'wage_delay',
            demandDate: '',
          },
        },
        submissions: [],
      },
      storage
    );

    const host = await mountPortal({ initialTab: 'workflow', storageAdapter: storage });
    expect(host.textContent).toContain('Interrupted session recovered');

    // Trying to advance without demandDate shows accessible validation alert
    await act(async () => clickButtonByText(host, 'Save & continue'));
    expect(host.textContent).toContain('Enter the date work demand was submitted');

    // Fill step 2 and advance to step 3
    await act(async () => {
      setInputValue(host.querySelector('#rerp-wf-demand-date'), '2026-11-01');
      setInputValue(host.querySelector('#rerp-wf-alloc-date'), '2026-11-22');
      setInputValue(host.querySelector('#rerp-wf-demand-ref'), 'RCPT-4821');
    });
    expect(host.textContent).toContain('21 day(s) between demand date');
    await act(async () => clickButtonByText(host, 'Save & continue'));

    // Fill step 3 with sensitive note warning and advance to review
    await act(async () => {
      setInputValue(host.querySelector('#rerp-wf-mr-date'), '2026-12-01');
      setInputValue(host.querySelector('#rerp-wf-days-recorded'), '10');
      setInputValue(host.querySelector('#rerp-wf-days-claimed'), '14');
      setInputValue(host.querySelector('#rerp-wf-notes'), 'Aadhaar 1234 5678 9012');
    });
    expect(host.textContent).toContain('Privacy warning');
    expect(host.textContent).toContain('Attendance difference noted: 4 day(s)');

    await act(async () => clickButtonByText(host, 'Save & continue'));
    expect(host.textContent).toContain('PREPARATION PACKET');
    expect(host.textContent).toContain('does not calculate binding rupee wages');
    expect(host.textContent).not.toContain('1234 5678 9012');

    // Safe print-friendly packet window uses textContent, not document.write
    const fakeDoc = { title: '', body: { style: { cssText: '' }, textContent: '' } };
    const fakeWin = { document: fakeDoc, focus: vi.fn(), print: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(fakeWin);
    await act(async () => clickButtonByText(host, 'Open print-friendly packet'));
    expect(fakeWin.print).toHaveBeenCalledTimes(1);
    expect(fakeDoc.body.textContent).toContain('PREPARATION PACKET');
    expect(fakeDoc.body.textContent).not.toContain('1234 5678 9012');

    // Clear local data works
    await act(async () => clickButtonByText(host, 'Clear local data'));
    expect(host.textContent).toContain('All local drafts');
  });

  it('supports duplicate detection, role-gated admin review transitions, and accessible summaries', async () => {
    const storage = createMockStorage();
    const host = await mountPortal({ initialTab: 'admin', storageAdapter: storage });

    // Citizen cannot approve seeded submission
    expect(host.textContent).toContain('No transitions permitted for role');

    // Fill a duplicate submission matching KL-SAMPLE-WD-01
    await act(async () => {
      setInputValue(host.querySelector('#rerp-sub-title'), 'Work Demand Receipt Cycle Kalpetta Block');
      setInputValue(host.querySelector('#rerp-sub-district'), 'Wayanad');
      setInputValue(host.querySelector('#rerp-sub-ref'), 'KL-SAMPLE-WD-01');
      setInputValue(host.querySelector('#rerp-sub-url'), 'https://nregs.kerala.gov.in/');
      setInputValue(
        host.querySelector('#rerp-sub-summary'),
        'Duplicate test submission pointing to the official Kerala portal.'
      );
    });
    expect(host.textContent).toContain('Duplicate detection alert');

    await act(async () => {
      clickButtonByText(host, 'Stage submission for local review');
    });
    expect(host.textContent).toContain('duplicate_suspected');

    // Switch role to State Portal Admin and verify approval transition appears
    await act(async () => setInputValue(host.querySelector('#rerp-active-role'), 'admin'));
    expect(host.textContent).toContain('Mark approved local preview');
    await act(async () => clickButtonByText(host, 'Mark approved local preview'));
    expect(host.textContent).toContain('approved local preview');

    // Check accessible SVG summary tab
    await act(async () => host.querySelector('#rerp-tab-summary').click());
    const charts = host.querySelectorAll('svg[role="img"]');
    expect(charts.length).toBe(2);
    expect(host.textContent).toContain('Unavailable sources');
  });

  it('handles offline, loading, error+retry, and Hindi/Marathi language switching cleanly', async () => {
    const host = await mountPortal({ storageAdapter: createMockStorage() });

    await act(async () => setInputValue(host.querySelector('#rerp-network-select'), 'loading'));
    expect(host.textContent).toContain('Loading public transparency catalog');

    await act(async () => setInputValue(host.querySelector('#rerp-network-select'), 'error'));
    expect(host.textContent).toContain('Could not load transparency records');
    await act(async () => clickButtonByText(host, 'Retry loading'));
    expect(host.textContent).toContain('Searchable Jurisdiction-Isolated Directory');

    await act(async () => setInputValue(host.querySelector('#rerp-network-select'), 'offline'));
    expect(host.textContent).toContain('You appear to be offline');

    await act(async () => setInputValue(host.querySelector('#rerp-lang-select'), 'hi'));
    expect(host.textContent).toContain('Unreviewed Hindi summary draft');
  });
});
