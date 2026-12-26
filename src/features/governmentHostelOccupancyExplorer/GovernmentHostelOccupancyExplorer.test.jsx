// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import GovernmentHostelOccupancyExplorer from './GovernmentHostelOccupancyExplorer.jsx';
import { HOSTEL_RECORDS, RULE_REVISION_TIMELINE, SOURCES } from './data.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function setValue(el, value) {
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

function click(el) {
  act(() => {
    el.click();
  });
}

function flush() {
  return act(async () => {
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function findByText(selector, pattern) {
  return [...host.querySelectorAll(selector)].find((el) => pattern.test(el.textContent || ''));
}

describe('GovernmentHostelOccupancyExplorer integration', () => {
  it('completes the main journey: filter by category/search, reset empty state, inspect amended record, check table semantics, and switch language', () => {
    act(() => {
      root.render(<GovernmentHostelOccupancyExplorer referenceDate="2026-12-26" />);
    });

    const h1 = host.querySelector('h1');
    expect(h1.textContent).toMatch(/Government Hostel Occupancy Rule/i);

    // Accessible table semantics
    const table = host.querySelector('table');
    expect(table).not.toBeNull();
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('th[scope="col"]').length).toBeGreaterThanOrEqual(6);
    expect(table.querySelectorAll('tbody th[scope="row"]').length).toBe(HOSTEL_RECORDS.length);

    // Filter to Working Women category
    const categorySelect = host.querySelector('#ghoe-category');
    setValue(categorySelect, 'Working Women & Trainees');
    expect(host.querySelectorAll('tbody tr').length).toBe(1);
    expect(host.querySelector('tbody').textContent).toMatch(/Sakhi Niwas/i);

    // Empty state + Reset
    setValue(host.querySelector('#ghoe-search'), 'zzzz-no-such-hostel');
    expect(host.textContent).toMatch(/No hostel records match your current filters/i);
    click(findByText('button', /Reset filters/i));
    expect(host.querySelectorAll('tbody tr').length).toBe(HOSTEL_RECORDS.length);

    // Select PM-AJAY amended record and verify conflict notice
    const pmajayRow = findByText('tbody tr', /PM-AJAY SC Boys & Girls Hostels/i);
    click(pmajayRow.querySelector('button'));
    expect(host.textContent).toMatch(/Conflicting \/ Amended Record Notice/i);

    // Switch language to Hindi
    setValue(host.querySelector('#ghoe-language-select'), 'hi');
    expect(host.querySelector('h1').textContent).toMatch(/सरकारी छात्रावास नियम/);
  });

  it('supports keyboard tab navigation, timeline filtering for amended records, and source audit tab', () => {
    act(() => {
      root.render(<GovernmentHostelOccupancyExplorer referenceDate="2026-12-26" />);
    });

    const dirTab = host.querySelector('#ghoe-tab-directory');
    dirTab.focus();
    act(() => {
      dirTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });

    const timelineTab = host.querySelector('#ghoe-tab-timeline');
    expect(timelineTab.getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toMatch(/BJRCY SC Hostel Component Merged into PM-AJAY/i);

    setValue(host.querySelector('#ghoe-tl-type'), 'amended_record');
    expect(host.textContent).toMatch(/BJRCY SC Hostel Component Merged into PM-AJAY/i);
    expect(host.textContent).not.toMatch(/CPGRAMS Disposal Timeline Reduced/i);

    act(() => {
      timelineTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.textContent).toMatch(/Source Registry, Inspection Disclosure & Broken-Link Audit/i);
    expect(host.textContent).toMatch(/Stale \(>90 days\)/i);
    expect(host.textContent).toMatch(/Superseded/i);
    expect(host.textContent).toMatch(/Unavailable Source/i);
  });

  it('runs checklist interaction, detects & redacts sensitive resident data, and invokes print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    act(() => {
      root.render(<GovernmentHostelOccupancyExplorer referenceDate="2026-12-26" />);
    });

    click(host.querySelector('#ghoe-tab-checklist'));
    const checkbox = host.querySelector('input[type="checkbox"]');
    click(checkbox);
    expect(host.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('17');

    const noteBox = host.querySelector('#ghoe-prep-note');
    setValue(noteBox, 'Check Room 302 and call 9876543210 regarding water leak.');
    expect(host.querySelector('[role="alert"]').textContent).toMatch(/Privacy Guard Warning/i);

    click(findByText('button', /Redact Sensitive Details/i));
    expect(noteBox.value).not.toContain('Room 302');
    expect(noteBox.value).not.toContain('9876543210');

    click(findByText('button', /Print Grievance & Visit Checklist/i));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('handles loading state, failed source retrieval error state, and successful retry', async () => {
    let attempt = 0;
    const loadData = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.reject(new Error('Simulated source timeout'));
      }
      return Promise.resolve({
        sources: SOURCES,
        hostels: HOSTEL_RECORDS,
        timeline: RULE_REVISION_TIMELINE,
        referenceDate: '2026-12-26',
      });
    });

    act(() => {
      root.render(<GovernmentHostelOccupancyExplorer loadData={loadData} />);
    });
    expect(host.textContent).toMatch(/Loading official hostel disclosure records/i);

    await flush();
    expect(host.querySelector('[role="alert"]').textContent).toMatch(/Simulated source timeout/i);

    click(findByText('button', /Retry loading/i));
    await flush();
    expect(host.querySelector('table')).not.toBeNull();
    expect(loadData).toHaveBeenCalledTimes(2);
  });

  it('auto-discovers and renders through LearnRoutes without modifying App.jsx', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/learn/government-hostel-occupancy-explorer']}>
          <Routes>
            <Route path="/learn/*" element={<LearnRoutes />} />
          </Routes>
        </MemoryRouter>
      );
    });
    await flush();
    expect(host.querySelector('h1').textContent).toMatch(/Government Hostel Occupancy Rule/i);
  });
});
