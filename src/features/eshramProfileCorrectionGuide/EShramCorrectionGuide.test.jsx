// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/eshram-profile-correction-record-safety-guide.js';
import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';
import { clearGuideState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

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
  clearGuideState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/eshram-profile-correction-record-safety-guide']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await waitFor(() => {
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearGuideState('workspace');
  localStorage.clear();
});

describe('EShramCorrectionGuide UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled non-OTP/non-ID inputs, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('eshram-profile-correction-record-safety-guide');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('NO GUARANTEE OF SPECIFIC BENEFITS');
    expect(host.textContent).toContain('14434 / 1800-889-6811');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.rel).toContain('noreferrer');
      const hostname = link.hostname.toLowerCase();
      const allowed = ALLOWED_AUTHORITY_HOSTS.some(
        (h) => hostname === h || hostname.endsWith(`.${h}`),
      );
      expect(allowed).toBe(true);
    });

    const formControls = all('input,select,textarea');
    expect(formControls.every((el) => el.labels && el.labels.length > 0)).toBe(true);
    expect(formControls.some((el) => el.type === 'password' || el.type === 'file')).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it('routes mismatch categories & official correction channels and distinguishes State gig welfare boards without duplicating', () => {
    setField(host.querySelector('#epcg-mismatch-select'), 'already_registered_duplicate');
    setField(host.querySelector('#epcg-work-profile-select'), 'platform_gig_worker');
    setField(host.querySelector('#epcg-state-context-select'), 'rajasthan');
    expect(host.textContent).toContain('Already Registered -> Update Profile');
    expect(host.textContent).toContain('Rajasthan Platform Based Gig Workers Welfare Board');

    setField(host.querySelector('#epcg-mobile-status-select'), 'no');
    expect(host.textContent).toContain('Common Service Centre (CSC)');

    setField(host.querySelector('#epcg-state-context-select'), 'other_state_ut');
    expect(host.textContent).toContain('never substitute another state’s welfare-board portal');
  });

  it('updates safe self-check checklist progress locally without asking for OTPs or full identity numbers', () => {
    clickButton('2. Safe Self-Check Checklist');
    expect(host.textContent).toContain('0/12 · 0%');

    const checkboxes = all('input[type="checkbox"]');
    expect(checkboxes).toHaveLength(12);
    expect(all('input[type="password"], input[type="file"]')).toHaveLength(0);

    act(() => {
      checkboxes[0].click();
    });
    expect(host.textContent).toContain('1/12 · 8%');
    expect(localStorage.length).toBe(1);

    clickButton('Clear All Local Workspace Data');
    expect(host.textContent).toContain('0/12 · 0%');
  });

  it('blocks OTPs, 12-digit numbers, and false benefit guarantees in the preparation plan & masked tracker', () => {
    clickButton('3. Gig Welfare-Board Separation & Plan');
    setField(host.querySelector('#epcg-plan-context'), 'Rider in Tamil Nadu');
    setField(host.querySelector('#epcg-plan-summary'), 'Aadhaar 4321 8765 9999 OTP is 123456');
    clickButton('Generate Local Preparation Plan');
    expect(host.textContent).toContain('Remove sensitive values');

    setField(
      host.querySelector('#epcg-plan-summary'),
      'e-Shram registration guarantees monthly cash payouts',
    );
    clickButton('Generate Local Preparation Plan');
    expect(host.textContent).toContain('Remove claims that e-Shram registration alone guarantees');

    setField(
      host.querySelector('#epcg-plan-summary'),
      'Update NCO gig occupation code on register.eshram.gov.in and check TNUWWB separately',
    );
    clickButton('Generate Local Preparation Plan');
    expect(host.textContent).toContain('UNORGANISED-WORKER e-SHRAM PROFILE CORRECTION');

    clickButton('4. Official Support, Grievance & Tracker');
    setField(host.querySelector('#epcg-filter-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo] Delivery Rider Resolving');

    setField(host.querySelector('#epcg-tracker-tag'), '432187659999');
    setField(host.querySelector('#epcg-tracker-submitted'), '2026-12-20');
    clickButton('Save Masked Entry Locally');
    expect(host.textContent).toContain('Remove sensitive values');

    setField(host.querySelector('#epcg-tracker-tag'), 'GMS-2026-041 (UAN-last4-DEMO)');
    setField(host.querySelector('#epcg-tracker-notes'), 'Checked official GMS status');
    clickButton('Save Masked Entry Locally');
    expect(host.textContent).toContain('GMS-2026-041 (UAN-last4-DEMO)');

    clickButton('Load [Illustrative Demo] Sample Entry');
    expect(host.textContent).toContain('GMS-SAMPLE-2026-014');

    clickButton('Delete');
    expect(host.textContent).toContain('Removed local masked tracker entry');
  });

  it('supports keyboard tab navigation across all four guide tabs', () => {
    const firstTab = host.querySelector('#epcg-tab-mismatch_channels');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement?.id).toBe('epcg-tab-safe_checklist');

    act(() => {
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(document.activeElement?.id).toBe('epcg-tab-support_tracker');

    act(() => {
      document.activeElement.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(document.activeElement?.id).toBe('epcg-tab-mismatch_channels');
  });
});
