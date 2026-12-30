// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyWaterTankerVerification from './EmergencyWaterTankerVerification.jsx';
import { clearSavedState, loadSavedState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function setNativeValue(element, value) {
  const proto =
    element instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

function renderComponent(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <EmergencyWaterTankerVerification {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  clearSavedState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearSavedState();
});

describe('EmergencyWaterTankerVerification interactive UI (#8101)', () => {
  it('shows issuing authority, service zone, schedule update, verification status, and filters correctly', () => {
    renderComponent();
    expect(host.textContent).toContain('Issuing Authority:');
    expect(host.textContent).toContain('Service Zone:');
    expect(host.textContent).toContain('Schedule Update:');
    expect(host.textContent).toContain('Conflicting Official Updates');
    expect(host.textContent).toContain('Source Link Withheld');
    expect(host.textContent).toContain('NEVER laboratory results');

    const stateSelect = host.querySelector('#ewtv-filter-state');
    act(() => setNativeValue(stateSelect, 'KA'));
    expect(host.textContent).toContain('BWSSB Mitra Emergency Tanker Dispatch');
    expect(host.textContent).not.toContain('CMWSSB Dial for Water Scheduled Dispatch');
  });

  it('supports keyboard tab navigation and renders official complaint and testing contacts', () => {
    renderComponent();
    const tab1 = host.querySelector('#ewtv-tab-schedules');
    act(() => {
      tab1.focus();
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });

    const tab2 = host.querySelector('#ewtv-tab-advisories');
    expect(tab2.getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('BIS IS 10500 Drinking Water Standards Reference');
    expect(host.textContent).toContain('National Accreditation Board for Testing and Calibration Laboratories');
    expect(host.textContent).toContain('CPGRAMS');
    expect(host.textContent).toContain('1916');
  });

  it('detects duplicates during intake, scrubs PII, links duplicate, and tracks status transitions', () => {
    renderComponent();
    const reportsTab = host.querySelector('#ewtv-tab-reports');
    act(() => reportsTab.click());

    expect(host.textContent).toContain('WARNING — Not a Laboratory Result');
    expect(host.textContent).toContain('Cluster: REP-DEMO-1001');

    // Default draft matches REP-DEMO-1001 zone/target/category/date within 3 days.
    expect(host.textContent).toContain('Possible Duplicate Report');

    const summary = host.querySelector('#ewtv-draft-summary');
    const refInput = host.querySelector('#ewtv-draft-ref');
    act(() => {
      setNativeValue(
        summary,
        'Earthy smell observed; phone 9876543210; driver claimed lab-certified safe.',
      );
      setNativeValue(refInput, 'DJB-2026-5544');
    });

    expect(host.textContent).toContain('Personal Data Detected');
    expect(host.textContent).toContain('Unverified Safety Claim Warning');

    const linkBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Link as Duplicate of REP-DEMO-1001'),
    );
    expect(linkBtn).toBeTruthy();
    act(() => linkBtn.click());

    expect(host.textContent).toContain('Linked as duplicate of REP-DEMO-1001');
    expect(host.textContent).toContain('REP-LOC-20261230-001');
    expect(host.textContent).not.toContain('9876543210');
    expect(host.textContent).toContain('[MASKED_REF:***5544]');

    // Unlink duplicate and transition status.
    const unlinkBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Unlink from REP-DEMO-1001'),
    );
    act(() => unlinkBtn.click());
    expect(host.textContent).toContain('Unlinked REP-LOC-20261230-001');

    const statusSelect = host.querySelector('#ewtv-status-REP-LOC-20261230-001');
    act(() => setNativeValue(statusSelect, 'testing_requested'));
    const saveBtn = statusSelect.parentElement.querySelector('button');
    act(() => saveBtn.click());
    expect(host.textContent).toContain('Lab Testing Requested by Resident');
  });

  it('keeps local storage opt-in and purges saved data when cleared', () => {
    renderComponent();
    expect(loadSavedState().consentGiven).toBe(false);

    const guidanceTab = host.querySelector('#ewtv-tab-guidance');
    act(() => guidanceTab.click());
    expect(host.textContent).toContain('Complaint Submission & Escalation Guidance');

    const consentCheckbox = host.querySelector('input[type="checkbox"]');
    act(() => consentCheckbox.click());
    expect(loadSavedState().consentGiven).toBe(true);

    const previewBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Preview Printable Summary'),
    );
    act(() => previewBtn.click());
    expect(host.textContent).toContain('NEVER laboratory results');

    const checkboxes = host.querySelectorAll('input[type="checkbox"]');
    act(() => checkboxes[1].click());
    expect(host.textContent).toContain('NOT Laboratory Results');

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear All Saved Data'),
    );
    act(() => clearBtn.click());
    expect(loadSavedState().consentGiven).toBe(false);
    expect(loadSavedState().localReports).toEqual([]);
  });

  it('renders loading, empty, and error states with recovery', () => {
    renderComponent({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading Emergency Water Tanker Directory');
    act(() => root.unmount());
    host.remove();

    renderComponent({ initialViewState: 'empty' });
    expect(host.textContent).toContain('NEVER means piped supply is normal');
    act(() => root.unmount());
    host.remove();

    renderComponent({ initialViewState: 'error' });
    expect(host.textContent).toContain('Unable to load tanker directory');
    const retryBtn = host.querySelector('button');
    act(() => retryBtn.click());
    expect(host.textContent).toContain('Official Tanker Schedules');
  });
});
