// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { fireEvent, within } from '@testing-library/react';
import SocialSecurityGrievanceGuide from './SocialSecurityGrievanceGuide.jsx';
import { getDefaultCatalogSnapshot, mergeAmendedOrders } from './engine.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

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

async function renderGuide(props = {}) {
  await act(async () => {
    root.render(<SocialSecurityGrievanceGuide now="2026-12-26" {...props} />);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe('SocialSecurityGrievanceGuide integration', () => {
  it('renders cleanly via SSR with one h1 and no browser globals needed', () => {
    const html = renderToStaticMarkup(
      <SocialSecurityGrievanceGuide initialCatalog={getDefaultCatalogSnapshot()} now="2026-12-26" />
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Social Security Scheme Grievance Ombudsperson');
    expect(html).toContain('EPFO Grievance Redressal');
    expect(html).toContain('Stale-data notice');
    expect(html).toContain('Unavailable-source notice');
  });

  it('completes primary user journey across filtering, orders, transitions, checklist, and printable summary', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    await renderGuide();

    // Filter authorities by scheme + overlap
    const schemeSelect = host.querySelector('#ssgo-scheme-filter');
    await act(async () => {
      fireEvent.change(schemeSelect, { target: { value: 'nps-apy' } });
    });
    const authPanelText = host.querySelector('#ssgo-panel-authorities').textContent;
    expect(authPanelText).toContain('PFRDA Ombudsman & Pension Sahayak Portal');
    expect(authPanelText).not.toContain('AB PM-JAY CGRMS');

    // Empty search state and recovery
    const searchInput = host.querySelector('#ssgo-auth-query');
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'zzzz-nonexistent-office' } });
    });
    expect(host.querySelector('#ssgo-panel-authorities').textContent).toContain(
      'No matching grievance authorities'
    );

    const resetBtn = within(host).getByRole('button', { name: 'Show all authorities' });
    await act(async () => {
      fireEvent.click(resetBtn);
    });
    expect(host.querySelector('#ssgo-panel-authorities').textContent).toContain(
      'EPFO Grievance Redressal — EPFiGMS'
    );

    // Switch to Orders tab and filter by publication period
    const ordersTab = host.querySelector('#ssgo-tab-orders');
    await act(async () => {
      fireEvent.click(ordersTab);
    });
    const fromInput = host.querySelector('#ssgo-order-from');
    await act(async () => {
      fireEvent.change(fromInput, { target: { value: '2025-01-01' } });
    });
    const ordersPanelText = host.querySelector('#ssgo-panel-orders').textContent;
    expect(ordersPanelText).toContain('S.O. 5319(E)');
    expect(ordersPanelText).not.toContain('CEPD.PRD.No.S873/13.01.001/2021-22');

    // Invalid date range warning
    const toInput = host.querySelector('#ssgo-order-to');
    await act(async () => {
      fireEvent.change(toInput, { target: { value: '2024-01-01' } });
    });
    expect(host.textContent).toContain('The start date is after the end date');

    // Switch to Transitions tab
    const transitionsTab = host.querySelector('#ssgo-tab-transitions');
    await act(async () => {
      fireEvent.click(transitionsTab);
    });
    expect(host.textContent).toContain('EPF Appellate Tribunal Merged into CGIT-cum-Labour Courts');
    expect(host.textContent).toContain('NSDL CRA Renamed to Protean CRA');

    // Switch to Checklist tab, trigger PII warning
    const checklistTab = host.querySelector('#ssgo-tab-checklist');
    await act(async () => {
      fireEvent.click(checklistTab);
    });
    const noteBox = host.querySelector('#ssgo-chronology-note');
    await act(async () => {
      fireEvent.change(noteBox, { target: { value: '2026-11-10 called 9876543210' } });
    });
    expect(host.textContent).toContain('Sensitive identifier detected');

    const firstChk = host.querySelector('#ssgo-chk-chk-scheme-id');
    await act(async () => {
      fireEvent.click(firstChk);
    });

    // Switch to Printable Summary tab: redacts PII & leaves print box blank by default
    const summaryTab = host.querySelector('#ssgo-tab-summary');
    await act(async () => {
      fireEvent.click(summaryTab);
    });
    const sheet = within(host).getByRole('article', { name: /Printable grievance routing summary/i });
    expect(sheet.textContent).toContain('[REDACTED-PHONE]');
    expect(sheet.textContent).not.toContain('9876543210');
    expect(sheet.textContent).toContain('[ ] Confirm the exact scheme name');

    const printBtn = within(host).getByRole('button', { name: 'Print routing summary' });
    await act(async () => {
      fireEvent.click(printBtn);
    });
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('supports keyboard-only tab navigation with ArrowRight, ArrowLeft, Home, and End', async () => {
    await renderGuide({ initialCatalog: getDefaultCatalogSnapshot() });
    const firstTab = host.querySelector('#ssgo-tab-authorities');
    firstTab.focus();

    await act(async () => {
      fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    });
    expect(host.querySelector('#ssgo-tab-orders').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      fireEvent.keyDown(host.querySelector('#ssgo-tab-orders'), { key: 'End' });
    });
    expect(host.querySelector('#ssgo-tab-summary').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      fireEvent.keyDown(host.querySelector('#ssgo-tab-summary'), { key: 'Home' });
    });
    expect(host.querySelector('#ssgo-tab-authorities').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      fireEvent.keyDown(host.querySelector('#ssgo-tab-authorities'), { key: 'ArrowLeft' });
    });
    expect(host.querySelector('#ssgo-tab-summary').getAttribute('aria-selected')).toBe('true');
  });

  it('shows loading state, error state on failed retrieval, and recovers on retry', async () => {
    let callCount = 0;
    const flakyLoader = vi.fn(() => {
      callCount += 1;
      if (callCount === 1) {
        return Promise.reject(new Error('Network timeout while fetching official registry'));
      }
      return Promise.resolve(getDefaultCatalogSnapshot());
    });

    await act(async () => {
      root.render(<SocialSecurityGrievanceGuide sourceLoader={flakyLoader} now="2026-12-26" />);
    });
    // Wait for rejected promise handling
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(host.textContent).toContain('Source retrieval failed');
    expect(host.textContent).toContain('Network timeout while fetching official registry');

    const retryBtn = within(host).getByRole('button', { name: 'Retry loading sources' });
    await act(async () => {
      fireEvent.click(retryBtn);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(flakyLoader).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain('EPFO Grievance Redressal — EPFiGMS');
  });

  it('renders amended and superseded order records from updated sources', async () => {
    const base = getDefaultCatalogSnapshot();
    const amendedOrders = mergeAmendedOrders(base.orders, [
      {
        orderId: 'ord-rbi-ios-2026-amend',
        version: 2,
        status: 'amended',
        supersedesOrderId: 'ord-rbi-ios-2021',
        orderType: 'regulatory-scheme',
        caseReference: 'RB-IOS-AMEND-TEST-2026',
        title: 'Test Amended RB-IOS Escalation Note',
        authorityId: 'auth-rbi-ios',
        authorityName: 'Reserve Bank of India (RBI)',
        jurisdiction: 'All India',
        publicationDate: '2026-10-01',
        effectiveDate: '2026-10-15',
        lastVerifiedDate: '2026-12-26',
        summary: 'Demonstrates integration handling of an amended order overriding a prior version.',
        sourceId: 'src-rbi-cms',
      },
    ]);

    await renderGuide({
      initialTab: 'orders',
      initialCatalog: { ...base, orders: amendedOrders },
    });

    expect(host.textContent).toContain('RB-IOS-AMEND-TEST-2026');
    expect(host.textContent).toContain('amended (v2)');
    expect(host.textContent).toContain('superseded (v1)');
  });
});
