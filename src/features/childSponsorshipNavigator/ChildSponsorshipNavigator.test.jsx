// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/child-sponsorship-educational-continuity-navigator.js';
import { ALLOWED_OFFICIAL_HOSTS } from './catalog.js';
import { clearLocalPrepState } from './storage.js';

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
  clearLocalPrepState('prep-workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter
        initialEntries={['/learn/child-sponsorship-educational-continuity-navigator']}
      >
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
  vi.restoreAllMocks();
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearLocalPrepState('prep-workspace');
  localStorage.clear();
});

describe('ChildSponsorshipNavigator UI & LearnRoutes integration', () => {
  it('mounts via LearnRoutes with single H1, verified HTTPS links, tel: helplines, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('child-sponsorship-educational-continuity-navigator');
    expect(all('h1')).toHaveLength(1);
    expect(localStorage.length).toBe(0);
    expect(host.textContent).toContain('NOT A SCHOLARSHIP CATALOGUE');
    expect(host.textContent).toContain('Call 1098');
    expect(host.textContent).toContain('Call 15100');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.rel).toContain('noreferrer');
      const hostname = link.hostname.toLowerCase();
      const allowed = ALLOWED_OFFICIAL_HOSTS.some(
        (h) => hostname === h || hostname.endsWith(`.${h}`),
      );
      expect(allowed).toBe(true);
    });
  });

  it('switches hardship selection to general merit scholarship and displays scope separation redirect', () => {
    const select = host.querySelector('#csn-hardship');
    expect(select).toBeTruthy();
    setField(select, 'general_merit_scholarship_check');

    expect(host.textContent).toContain('Scope Boundary Alert');
    expect(host.textContent).toContain('National Scholarship Portal');
    expect(host.textContent).toContain('Public School Scholarship & Fee Waiver Comparison');
  });

  it('displays District Authority roles (DCPU, CWC, SFCAC, BEO) and Referral Documents in Tab 2', () => {
    clickButton('2. District Authorities & Referral Docs');
    expect(host.textContent).toContain('District Child Protection Unit (DCPU)');
    expect(host.textContent).toContain('Child Welfare Committee (CWC)');
    expect(host.textContent).toContain('Sponsorship & Foster Care Approval Committee (SFCAC)');
    expect(host.textContent).toContain('Social Investigation Report (SIR) & Individual Care Plan (ICP)');
    expect(host.textContent).toContain('[Illustrative Demo]');
  });

  it('updates School Re-Entry & Record Transfer guidance in Tab 3 for missing TC/age proof and secondary NIOS', () => {
    clickButton('3. School Re-Entry & Record Transfer');
    expect(host.textContent).toContain('UDISE+ Student Module (SDMS) Drop Box');
    expect(host.textContent).toContain('RTE Act Sec. 5');

    const bandSelect = host.querySelector('#csn-class-band');
    setField(bandSelect, 'classes_11_to_12');
    expect(host.textContent).toContain('Secondary / Senior Secondary Continuity Rules');
    expect(host.textContent).toContain('NIOS');
  });

  it('enforces child-privacy PII guardrails, opt-in local storage, offline brief generation, and clear-all cleanup in Tab 4', () => {
    clickButton('4. Private Checklist & Caregiver Prep');
    expect(localStorage.length).toBe(0);

    // Entering child identifying PII triggers privacy alert and prevents opt-in save
    const aliasInput = host.querySelector('#csn-child-alias');
    setField(aliasInput, 'Child Name: Meena Verma');
    expect(host.textContent).toContain('Privacy & Accuracy Guardrail Triggered');

    // Clear PII and use non-identifying alias
    setField(aliasInput, 'Child A — Class 6');
    setField(host.querySelector('#csn-district-label'), 'Model District');
    setField(
      host.querySelector('#csn-questions-note'),
      'When is the PO-NIC home visit scheduled?',
    );

    // Opt into local storage explicitly
    const checkboxes = all('input[type="checkbox"]');
    const optInBox = checkboxes[0];
    act(() => {
      optInBox.click();
    });
    expect(localStorage.length).toBe(1);

    // Generate offline preparation brief
    clickButton('Generate Offline Preparation Sheet');
    expect(host.textContent).toContain('Generated Offline Preparation Sheet');
    expect(host.textContent).toContain('Child A — Class 6');

    // Clear all local data wipes storage and resets draft
    clickButton('Clear All Local Data');
    expect(localStorage.length).toBe(0);
    expect(host.querySelector('#csn-child-alias').value).toBe('');
  });
});
