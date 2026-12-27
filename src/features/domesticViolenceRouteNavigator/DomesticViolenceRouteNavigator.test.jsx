// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/domestic-violence-protection-officer-route-navigator.js';
import DomesticViolenceRouteNavigator from './DomesticViolenceRouteNavigator.jsx';
import { clearLocalSafetyState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;
let fetchSpy;
let beaconSpy;

function all(selector) {
  return [...host.querySelectorAll(selector)];
}

function clickButton(labelIncludes) {
  const btn = all('button').find((el) => el.textContent.includes(labelIncludes));
  expect(btn).toBeTruthy();
  act(() => {
    btn.click();
  });
}

function setField(element, value) {
  const proto =
    element.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : element.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
    element.dispatchEvent(
      new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(async () => {
  clearLocalSafetyState('safety-plan');
  localStorage.clear();
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
    throw new Error('Unexpected network request in non-public DV navigator');
  });
  beaconSpy = vi.fn();
  Object.defineProperty(navigator, 'sendBeacon', {
    configurable: true,
    value: beaconSpy,
  });

  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/domestic-violence-protection-officer-route-navigator']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await waitFor(() => {
    expect(
      screen.getByRole('heading', {
        name: /Domestic-Violence Protection Officer and Protection-Order Route Navigator/i,
      }),
    ).toBeTruthy();
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (host) host.remove();
  vi.restoreAllMocks();
});

describe('DomesticViolenceRouteNavigator UI (#3302)', () => {
  it('auto-discovers route, never writes localStorage on mount, and never sends network requests', () => {
    expect(route[0].path).toBe('domestic-violence-protection-officer-route-navigator');
    expect(localStorage.length).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(beaconSpy).not.toHaveBeenCalled();
    expect(host.textContent).toContain('NO SHARED RECORDS OR AUTO-NOTIFICATIONS');
    expect(host.textContent).toContain('112');
    expect(host.textContent).toContain('181');
    expect(host.textContent).toContain('14490');
    expect(host.textContent).toContain('15100');
  });

  it('updates Protection Officer, shelter, medical, and court routes dynamically and supports keyboard tabs', () => {
    setField(host.querySelector('#dvrn-situation'), 'immediate_danger');
    setField(host.querySelector('#dvrn-person-role'), 'live_in_partner');
    setField(host.querySelector('#dvrn-device-safety'), 'shared_or_monitored');

    expect(host.textContent).toContain('URGENT SAFETY PRIORITY');
    expect(host.textContent).toContain('Shared/monitored device selected');
    expect(host.textContent).toContain('nature of marriage');

    // Keyboard tab navigation (ArrowRight -> Tab 2, End -> Tab 4, Home -> Tab 1)
    const tab1 = host.querySelector('#dvrn-tab-route_navigator');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#dvrn-tab-relief_citations').getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(host.textContent).toContain('PWDVA, 2005 Section 18');
    expect(host.textContent).toContain('PWDVA, 2005 Section 17 & Section 19');
    expect(host.textContent).toContain('PWDVA, 2005 Section 20');
    expect(host.textContent).toContain('PWDVA, 2005 Section 21');
    expect(host.textContent).toContain('PWDVA, 2005 Section 22');
    expect(host.textContent).toContain('PWDVA, 2005 Section 23');

    setField(host.querySelector('#dvrn-relief-search'), 'Section 31');
    expect(host.textContent).toContain('BNS, 2023 Sections 85 & 86');
    expect(host.textContent).not.toContain('Temporary Custody & Safe Visitation Orders');
  });

  it('filters verified district contact details, preserves shelter privacy, and separates demo entries', () => {
    clickButton('3. Verified District Contacts & Support');

    setField(host.querySelector('#dvrn-state-filter'), 'Delhi (NCT)');
    expect(host.querySelector('a[href="https://wcd.delhi.gov.in/"]')).toBeTruthy();
    expect(host.textContent).toContain('WCD Delhi Official Portal');
    expect(host.textContent).not.toContain('[Illustrative Demo]');

    setField(host.querySelector('#dvrn-state-filter'), 'all');
    setField(host.querySelector('#dvrn-support-type'), 'shelter_home');
    expect(host.textContent).toContain('Confidential shelter location');

    setField(host.querySelector('#dvrn-support-type'), 'all');
    setField(host.querySelector('#dvrn-provenance-filter'), 'illustrative_demo');
    expect(host.textContent).toContain('[Illustrative Demo]');
    expect(host.textContent).toContain('Sample entry only');
  });

  it('keeps checklist local-only (opt-in persistence), enforces PII guards, exports locally, and clears safely', () => {
    const blobs = [];
    const NativeURL = URL;
    vi.stubGlobal('URL', {
      createObjectURL: (blob) => {
        blobs.push(blob);
        return 'blob:local-test';
      },
      revokeObjectURL: vi.fn(),
    });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    clickButton('4. Local-Only Safety Plan & Quick-Exit');

    // Toggling checklist while opt-in local saving is OFF must NOT write to localStorage
    const firstCheckbox = host.querySelector('.dvrn-checklist-item input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(host.textContent).toContain('1 of 12 steps reviewed');
    expect(localStorage.length).toBe(0);

    // Explicitly opt into local browser saving
    act(() => {
      host.querySelector('#dvrn-optin-local-save').click();
    });
    expect(localStorage.length).toBe(1);

    // PII rejection guard
    setField(host.querySelector('#dvrn-safeword-hint'), 'Call 9876543210');
    clickButton('Generate Local Summary');
    expect(host.textContent).toContain('Indian mobile number');
    expect(host.querySelector('pre.dvrn-pre')).toBeNull();

    // Valid neutral local notes generate private brief and support explicit local export
    setField(host.querySelector('#dvrn-district-note'), 'South Delhi JMFC & OSC');
    setField(host.querySelector('#dvrn-safeword-hint'), 'Ask friend about yellow umbrella');
    setField(
      host.querySelector('#dvrn-questions-counsel'),
      'Ask Protection Officer about Section 23 interim order.',
    );
    clickButton('Generate Local Summary');

    const pre = host.querySelector('pre.dvrn-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain('NON-PUBLIC LOCAL DRAFT ONLY');
    expect(pre.textContent).toContain('South Delhi JMFC & OSC');

    clickButton('Download Summary (.txt)');
    clickButton('Export Checklist & Contacts (.csv)');
    expect(clickSpy).toHaveBeenCalledTimes(2);
    expect(blobs).toHaveLength(2);

    // Clear Local Notes wipes storage and state
    clickButton('Clear Local Checklist & Notes');
    expect(localStorage.length).toBe(0);
    expect(host.textContent).toContain('0 of 12 steps reviewed');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(beaconSpy).not.toHaveBeenCalled();

    vi.stubGlobal('URL', NativeURL);
  });

  it('triggers optional Quick-Exit button and optional double-Escape shortcut cleanly', () => {
    const onQuickExit = vi.fn();

    act(() => {
      root.render(
        <MemoryRouter>
          <DomesticViolenceRouteNavigator onQuickExit={onQuickExit} />
        </MemoryRouter>,
      );
    });

    clickButton('4. Local-Only Safety Plan & Quick-Exit');
    act(() => {
      host.querySelector('#dvrn-optin-local-save').click();
    });
    setField(host.querySelector('#dvrn-district-note'), 'Pune District Court');
    expect(localStorage.length).toBe(1);

    // Button Quick Exit
    clickButton('Quick Exit (Clear & Leave)');
    expect(localStorage.length).toBe(0);
    expect(host.querySelector('#dvrn-district-note').value).toBe('');
    expect(onQuickExit).toHaveBeenCalledWith('https://www.google.com/');

    // Opt into double-Escape shortcut and test double Escape trigger
    const shortcutToggle = all('.dvrn-inline-toggle input[type="checkbox"]').find(
      (el) => el.id !== 'dvrn-optin-local-save',
    );
    act(() => {
      shortcutToggle.click();
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onQuickExit).toHaveBeenCalledTimes(2);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(beaconSpy).not.toHaveBeenCalled();
  });
});
