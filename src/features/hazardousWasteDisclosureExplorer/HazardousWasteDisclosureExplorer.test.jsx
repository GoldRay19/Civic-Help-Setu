// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/industrial-hazardous-waste-explorer.js';
import { clearExplorerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function find(selector) {
  return host.querySelector(selector);
}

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
  clearExplorerState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/industrial-hazardous-waste-explorer']}>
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
  clearExplorerState('workspace');
  localStorage.clear();
});

describe('HazardousWasteDisclosureExplorer UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes, renders a single H1, compliance guardrails, and verified HTTPS links', () => {
    expect(route[0].path).toBe('industrial-hazardous-waste-explorer');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Disclosed Records Are Not On-Site Compliance Proof');
    expect(host.textContent).toContain('Immediate Chemical Spill, Fire, or Toxic Exposure Risk');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.hostname).toMatch(/\.(gov|nic)\.in$/);
      expect(link.rel).toContain('noreferrer');
    });

    // All controls must be explicitly labelled
    expect(all('input,select,textarea').every((el) => el.labels && el.labels.length > 0)).toBe(true);
    // Initial mount must not pollute localStorage
    expect(localStorage.length).toBe(0);
  });

  it('filters public records by jurisdiction and source freshness, flagging broken links without unsafe anchors', () => {
    const selects = all('select');
    // Filter jurisdiction to Karnataka KSPCB
    setField(selects[0], 'karnataka_kspcb');
    expect(host.textContent).toContain('Illustrative Unit D');
    expect(host.textContent).toContain('2026-03-10');
    expect(host.textContent).toContain('Broken / HTTP 404 link flagged');
    expect(find('a[href*="archived-tsdf-2023-007.pdf"]')).toBeNull();

    // Reset filters restores full list
    clickButton('Reset filters');
    expect(host.textContent).toContain('Showing 8 of 8 catalog entries');
  });

  it('explains official HOWM Rules 2016 categories, forms, and deadlines in the Official Rules tab', () => {
    clickButton('Official Rules & Terminology');
    expect(host.textContent).toContain(
      'Hazardous and Other Wastes (Management and Transboundary Movement) Rules, 2016',
    );
    expect(host.textContent).toContain('Form 1 Application -> Form 2 Certificate');
    expect(host.textContent).toContain('Form 4 (Annual Return)');
    expect(host.textContent).toContain('30th June');
    expect(host.textContent).toContain('Form 10 (7-Copy Hazardous Waste Manifest)');
    expect(host.textContent).toContain('90-Day Storage Limit (Rule 8)');
    expect(host.textContent).toContain('Consent to Operate (CTO) vs. HW Authorisation');
  });

  it('supports keyboard tab navigation, compliance-boundary checklist, and local correction reporting with safety guardrails', () => {
    const firstTab = find('#hwde-tab-explorer');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#hwde-tab-rules').getAttribute('aria-selected')).toBe('true');

    // Switch to Compliance Boundary tab and verify checklist + reset
    clickButton('Disclosed vs. On-Site Compliance');
    expect(host.textContent).toContain(
      'Distinguishing Disclosed Records from Actual On-Site Compliance',
    );
    const checkboxes = all('input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(5);
    act(() => {
      checkboxes[0].click();
    });
    expect(host.textContent).toContain('1 of 6 verification steps reviewed');
    clickButton('Reset checklist');
    expect(host.textContent).toContain('0 of 6 verification steps reviewed');

    // Switch back to explorer, trigger pre-filled correction route
    clickButton('Disclosure Records & Contacts');
    clickButton('Report Broken or Inconsistent Record');
    expect(find('#hwde-tab-correction').getAttribute('aria-selected')).toBe('true');

    // Attempt unsafe PII submission -> blocked with role="alert"
    const textarea = find('textarea');
    setField(textarea, 'Call 9876543210 because Form 4 is missing.');
    clickButton('Save Sanitized Local Correction Draft');
    expect(find('[role="alert"]').textContent).toContain('phone');

    // Submit factual, neutral correction draft
    setField(textarea, 'Linked Form 2 authorization PDF returns HTTP 404 on the SPCB page.');
    clickButton('Save Sanitized Local Correction Draft');
    expect(host.textContent).toContain('COMMUNITY LOCAL DRAFT (UNVERIFIED)');
    expect(host.textContent).toContain('Download Correction Request (.txt)');
  });
});
