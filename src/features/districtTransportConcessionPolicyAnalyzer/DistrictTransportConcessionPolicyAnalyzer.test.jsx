// @vitest-environment jsdom
/**
 * @file DistrictTransportConcessionPolicyAnalyzer.test.jsx
 * @description Interactive DOM tests for the District Public Transport
 * Concession Policy Change & Passenger Transition Analyzer (#5621).
 */

import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import DistrictTransportConcessionPolicyAnalyzer from './DistrictTransportConcessionPolicyAnalyzer.jsx';
import { clearWorkspaceState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function mount(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <DistrictTransportConcessionPolicyAnalyzer {...props} />
      </MemoryRouter>,
    );
  });
  return host;
}

function clickButtonByText(container, text) {
  const btn = [...container.querySelectorAll('button')].find((el) =>
    el.textContent.trim().includes(text),
  );
  if (!btn) throw new Error(`Button not found: ${text}`);
  act(() => {
    btn.click();
  });
  return btn;
}

function changeValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

afterEach(() => {
  setCurrentActor(null);
  clearWorkspaceState();
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('DistrictTransportConcessionPolicyAnalyzer UI (#5621)', () => {
  it('renders single h1, scope boundary, and supports keyboard ARIA tab navigation', () => {
    const el = mount();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.textContent).toContain('does NOT decide legal rights');

    const overviewTab = el.querySelector('#dtcp-tab-overview');
    overviewTab.focus();
    act(() => {
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(el.querySelector('#dtcp-tab-timeline').getAttribute('aria-selected')).toBe('true');
    expect(el.textContent).toContain('Multiple authorities shown');
  });

  it('filters jurisdictions strictly and displays explicit conflicting, stale, unavailable, and withdrawn states', () => {
    const el = mount({ initialTab: 'timeline' });
    expect(el.textContent).toContain('Conflicting');
    expect(el.textContent).toContain('Stale (>180d)');
    expect(el.textContent).toContain('Unavailable');
    expect(el.textContent).toContain('Withdrawn');

    const stateSelect = el.querySelector('#dtcp-filter-state');
    changeValue(stateSelect, 'MH');
    expect(el.textContent).not.toContain('Multiple authorities shown');
    expect(el.textContent).toContain('SAMPLE-MH-PUNE-2026-19');
  });

  it('renders side-by-side circular version comparisons citing both old and new circulars plus evidence bundles', () => {
    const el = mount({ initialTab: 'compare' });
    expect(el.textContent).toContain('SAMPLE-MH-PUNE-2026-04');
    expect(el.textContent).toContain('SAMPLE-MH-PUNE-2026-19');
    expect(el.textContent).toContain('Eligibility is NOT inferred from personal data');
    expect(el.textContent).toContain('+15 days');

    clickButtonByText(el, 'Preview CSV');
    expect(el.querySelector('pre').textContent).toContain('authority_published');
    expect(el.querySelector('pre').textContent).toContain('user_observation');
  });

  it('runs source ingestion batch, isolates redacted user observations, and enforces admin-only editorial decisions', async () => {
    await act(async () => {
      setCurrentActor({ id: 'cit-1', role: 'citizen', username: 'citizen' });
      await Promise.resolve();
    });
    const el = mount({ initialTab: 'ingest' });

    clickButtonByText(el, 'Run Ingestion Pipeline');
    expect(el.textContent).toContain('Latest Ingestion Report');
    expect(el.textContent).toContain('Duplicates suppressed:');
    expect(el.textContent).toContain('Rejected payloads:');

    // Citizen sees read-only review status
    expect(el.textContent).toContain('Citizen / Guest (read-only)');
    expect(el.textContent).not.toContain('Editorial rationale (required)');

    // Submit segregated user observation with dummy sensitive data
    changeValue(
      el.querySelector('#dtcp-obs-summary'),
      'Notice board conflict phone 9876543210 Aadhaar 1234 5678 9012',
    );
    act(() => {
      el.querySelector('#dtcp-obs-summary').closest('form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });
    expect(el.textContent).toContain('separate User Observations lane');
    expect(el.textContent).toContain('automatically redacted');
    const obsTable = el.querySelector('.dtcp-card--observation table');
    expect(obsTable.textContent).not.toContain('9876543210');
    expect(obsTable.textContent).not.toContain('1234 5678 9012');
    expect(obsTable.textContent).toContain('[REDACTED_PHONE]');
    expect(obsTable.textContent).toContain('[REDACTED_AADHAAR]');

    // Switch to admin and verify editorial review decisions unlock
    await act(async () => {
      setCurrentActor({ id: 'adm-1', role: 'admin', username: 'editorial_admin' });
      await Promise.resolve();
    });
    expect(el.textContent).toContain('Admin Editor (decisions enabled)');
    const rationaleInput = el.querySelector('#dtcp-rat-rev-seed-001');
    changeValue(rationaleInput, 'Confirmed divergence across circulars 11A and 11B; escalate.');
    clickButtonByText(rationaleInput.closest('article'), 'escalated legal review');
    expect(el.textContent).toContain('Editorial Audit Trail (1)');
  });

  it('handles offline alert, load error retry, and two-step local data purge', () => {
    const el = mount({ simulateOffline: true, simulateLoadError: true });
    expect(el.textContent).toContain('You are offline');
    expect(el.textContent).toContain('Unable to load policy records');

    clickButtonByText(el, 'Retry');
    expect(el.querySelector('#dtcp-tab-overview')).not.toBeNull();

    clickButtonByText(el, 'Delete Saved Local Data');
    expect(el.textContent).toContain('Confirm Delete Saved Local Data');
    clickButtonByText(el, 'Confirm Delete All Local Data');
    expect(el.querySelector('[role="dialog"]')).toBeNull();
  });
});
