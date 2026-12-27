// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/labour-inspection-complaint-confidentiality-guide.js';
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
      <MemoryRouter initialEntries={['/learn/labour-inspection-complaint-confidentiality-guide']}>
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

describe('LabourInspectionGuide UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('labour-inspection-complaint-confidentiality-guide');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('NO PROMISE OF ANONYMITY OR ENFORCEMENT OUTCOME');
    expect(host.textContent).toContain('15100 (NALSA Free Legal Aid Helpline');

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

    expect(all('input,select,textarea').every((el) => el.labels && el.labels.length > 0)).toBe(
      true,
    );
    expect(localStorage.length).toBe(0);
  });

  it('routes by establishment type & State/Central jurisdiction and filters official portals vs illustrative demos', () => {
    setField(host.querySelector('#lig-jurisdiction-select'), 'maharashtra');
    setField(host.querySelector('#lig-establishment-select'), 'mine_oilfield');
    expect(host.textContent).toContain('DGMS');
    expect(host.textContent).toContain('State selection overridden by statutory rule');

    setField(host.querySelector('#lig-establishment-select'), 'contract_outsourced');
    const principalSelect = host.querySelector('#lig-principal-sphere-select');
    expect(principalSelect).toBeTruthy();
    setField(principalSelect, 'yes');
    expect(host.textContent).toContain('Principal Employer is Central Sphere');

    setField(host.querySelector('#lig-jurisdiction-select'), 'other_state_ut');
    expect(host.textContent).toContain('never substitute another state’s portal');

    setField(host.querySelector('#lig-filter-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo] Factory Ventilation');
  });

  it('explains confirmed confidentiality rules vs limitations and warns on single-worker inference and employer notice', () => {
    clickButton('2. Confidentiality Rules & Limitations');
    expect(host.textContent).toContain('OSHWC Code, 2020 Section 39(3)');
    expect(host.textContent).toContain('Right to Information Act, 2005 Section 8(1)(g)');
    expect(host.textContent).toContain('Whistle Blowers Protection Act, 2014');

    setField(host.querySelector('#lig-conf-team-size'), 'single_worker');
    setField(host.querySelector('#lig-conf-confrontation'), 'yes');
    expect(host.textContent).toContain('High Inference Risk (Single-Worker Issue)');
    expect(host.textContent).toContain('Recent Direct Confrontation Warning');

    setField(host.querySelector('#lig-conf-channel'), 'samadhan_claim');
    expect(host.textContent).toContain('Employer Receives Notice');
  });

  it('persists safe evidence checklist toggles locally only after user click', () => {
    clickButton('3. Safe Evidence Checklist');
    expect(localStorage.length).toBe(0);
    expect(host.textContent).toContain('Do NOT Take or Upload');

    const firstCheckbox = host.querySelector('#lig-chk-ev-legal-name-address');
    expect(firstCheckbox).toBeTruthy();
    act(() => {
      firstCheckbox.click();
    });
    expect(host.textContent).toContain('1 / 12 items');
    expect(localStorage.length).toBe(1);

    clickButton('Clear Local Data');
    expect(localStorage.length).toBe(0);
  });

  it('validates tracker entries against PII & unsafe promises, tracks docket numbers locally, and builds PII-scrubbed follow-up briefs', () => {
    clickButton('4. Reference-Number Tracker & Follow-Up');

    // Load illustrative demo entry
    clickButton('Load [Illustrative Demo] Entry');
    expect(host.textContent).toContain('DEMO-SAM-2026-0001');

    // Reject PII in tracker form
    setField(host.querySelector('#lig-trk-ref'), 'CLC-2026-9911');
    setField(host.querySelector('#lig-trk-est'), 'Unit B Warehouse');
    setField(host.querySelector('#lig-trk-notes'), 'Call me at 9876543210');
    clickButton('Save Reference Entry Locally');
    expect(host.textContent).toContain('Remove sensitive personal/financial data');

    // Save clean entry
    setField(host.querySelector('#lig-trk-submitted'), '2026-12-01');
    setField(host.querySelector('#lig-trk-checked'), '2026-12-10');
    setField(
      host.querySelector('#lig-trk-notes'),
      'Portal shows inspection officer assigned; check again next week.',
    );
    clickButton('Save Reference Entry Locally');
    expect(host.textContent).toContain('CLC-2026-9911');
    expect(host.textContent).toContain('26d since filed');

    // Brief builder rejects unsafe promises
    setField(host.querySelector('#lig-brief-context'), 'Unit B Warehouse, Mumbai');
    setField(
      host.querySelector('#lig-brief-summary'),
      'This complaint gives 100% anonymity and guarantees inspection.',
    );
    clickButton('Generate Local Preparation Brief');
    expect(host.textContent).toContain('Remove promises of guaranteed anonymity');

    // Valid factual brief succeeds
    setField(
      host.querySelector('#lig-brief-summary'),
      'Blocked fire exit observed on 2026-12-01; docket CLC-2026-9911 awaiting inspection update.',
    );
    clickButton('Generate Local Preparation Brief');
    expect(host.textContent).toContain('NO PROMISE OF ANONYMITY OR OUTCOME');
    expect(host.textContent).toContain('CLC-2026-9911');
  });
});
