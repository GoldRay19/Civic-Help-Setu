// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import SchoolInfrastructureGrantExplorer from './SchoolInfrastructureGrantExplorer.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function mount(node) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  return act(async () => {
    root.render(node);
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

function setInputValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('SchoolInfrastructureGrantExplorer integration flows', () => {
  it('completes main discovery, revision inspection, and factual query preparation with PII redaction', async () => {
    await mount(<SchoolInfrastructureGrantExplorer referenceDate="2026-12-26" />);
    await flush();

    // Header and provenance notice
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toContain('illustrative reference');
    expect(container.textContent).toContain('Stale or unavailable sources detected');

    // Alternate-name search displays match reason badge
    const search = container.querySelector('#sige-search');
    await act(async () => {
      setInputValue(search, 'KPS Tilakwadi');
    });
    expect(container.textContent).toContain('Karnataka Public School Tilakwadi');
    expect(container.textContent).toContain('Matched alternate name');

    // Clear search and verify unpublished financial amounts under Ramps category
    await act(async () => {
      setInputValue(search, '');
    });
    const rampsChip = [...container.querySelectorAll('.sige-chip')].find((b) =>
      b.textContent.includes('Ramps')
    );
    await act(async () => {
      rampsChip.click();
    });
    expect(container.textContent).toContain('Not officially published');
    expect(container.textContent).not.toContain('₹0');

    // Switch back to all categories and expand multi-year revised work
    const allChip = [...container.querySelectorAll('.sige-chip')].find((b) =>
      b.textContent.includes('All categories')
    );
    await act(async () => {
      allChip.click();
    });
    const firstExpandBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('View orders, revisions & certificates')
    );
    await act(async () => {
      firstExpandBtn.click();
    });
    expect(container.textContent).toContain('Sanction Revision History');
    expect(container.textContent).toContain('Reported Expenditure Revision History');
    expect(container.textContent).toContain('superseded');
    expect(container.textContent).toContain('Split Funding Sources');
    expect(container.textContent).toContain('Financial-Year Reporting Periods');

    // Click "Prepare records query" for that work and verify PII auto-redaction
    const prepBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Prepare records query')
    );
    await act(async () => {
      prepBtn.click();
    });
    const notes = container.querySelector('#sige-query-notes');
    await act(async () => {
      setInputValue(notes, 'Call 9876543210 regarding missing final CC.');
    });
    expect(container.textContent).toContain('Personal information automatically redacted');
    expect(container.querySelector('.sige-draft-output').textContent).toContain('[REDACTED_PHONE]');
    expect(container.querySelector('.sige-draft-output').textContent).not.toContain('9876543210');
  });

  it('supports keyboard-only tab navigation and renders accessible charts, timeline, flags, and glossary', async () => {
    await mount(<SchoolInfrastructureGrantExplorer referenceDate="2026-12-26" />);
    await flush();

    const worksTab = container.querySelector('#sige-tab-works');
    await act(async () => {
      worksTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#sige-panel-certificates')).not.toBeNull();
    expect(container.textContent).toContain('Final Completion Certificate');

    const certTab = container.querySelector('#sige-tab-certificates');
    await act(async () => {
      certTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#sige-panel-charts')).not.toBeNull();
    expect(container.querySelectorAll('svg[role="img"]').length).toBe(2);
    expect(container.textContent).toContain('Accessible category summary table');

    const chartsTab = container.querySelector('#sige-tab-charts');
    await act(async () => {
      chartsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#sige-panel-flags')).not.toBeNull();
    expect(container.textContent).toContain('Active verification flags');
    expect(container.textContent).toContain('amended');

    const flagsTab = container.querySelector('#sige-tab-flags');
    await act(async () => {
      flagsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#sige-panel-glossary')).not.toBeNull();
    expect(container.textContent).toContain('Utilization Certificate (UC)');
  });

  it('handles failed source retrieval, unavailable source, and empty states with recovery', async () => {
    let shouldFail = true;
    const mockLoader = async () => {
      if (shouldFail) {
        const err = new Error('Simulated upstream portal outage');
        err.code = 'SOURCE_UNAVAILABLE';
        throw err;
      }
      return { records: [] };
    };

    await mount(
      <SchoolInfrastructureGrantExplorer loader={mockLoader} referenceDate="2026-12-26" />
    );
    await flush();

    expect(container.textContent).toContain('temporarily unavailable');
    expect(container.textContent).toContain('Simulated upstream portal outage');

    shouldFail = false;
    const retryBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry loading disclosures')
    );
    await act(async () => {
      retryBtn.click();
    });
    await flush();

    expect(container.textContent).toContain('No grant disclosure records available yet');
  });

  it('mounts cleanly through LearnRoutes auto-discovery', async () => {
    await mount(
      <MemoryRouter initialEntries={['/learn/school-infrastructure-grant-explorer']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );
    await flush();
    expect(container.querySelector('h1')?.textContent).toContain(
      'School Infrastructure Grant Utilization'
    );
  });
});
