// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/wetland-boundary-notification-guide.js';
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
      <MemoryRouter initialEntries={['/learn/wetland-boundary-notification-guide']}>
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

describe('WetlandBoundaryGuide UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('wetland-boundary-notification-guide');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('No Inference of Illegality From Overlays or Unverified Reports');
    expect(host.textContent).toContain('Active Flooding, Toxic Effluent Spill, or Urgent Safety Risk');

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

  it('switches State/UT authority profiles and filters official vs demo inventory records', () => {
    setField(host.querySelector('#wbg-state-select'), 'state-kerala');
    expect(host.textContent).toContain('State Wetland Authority Kerala (SWAK)');
    expect(host.innerHTML).toContain('https://www.swak.kerala.gov.in/');

    setField(host.querySelector('#wbg-filter-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('DEMO-SWA-2026-014');

    setField(host.querySelector('#wbg-filter-provenance'), 'all');
    setField(host.querySelector('#wbg-filter-search'), 'Ashtamudi');
    expect(host.textContent).toContain('Ashtamudi Wetland');
  });

  it('distinguishes mapped indication from legally notified boundary and calculates scale uncertainty without inferring illegality', () => {
    clickButton('2. Mapped Indication vs Notified Boundary');
    expect(host.textContent).toContain('Mapped Indication / Satellite Atlas');
    expect(host.textContent).toContain('Final Notified Wetland Boundary & Ramsar Schedule');

    setField(host.querySelector('#wbg-dec-status'), 'nwia_inventory_atlas');
    setField(host.querySelector('#wbg-dec-scale'), '50000');
    setField(host.querySelector('#wbg-dec-year'), '2018');
    expect(host.textContent).toContain('25 m');
    expect(host.textContent).toContain('No — mapped indication, pre-notification draft, or unverified overlay');
    expect(host.textContent).toContain('Cannot infer illegality from map overlays or unverified citizen reports');
  });

  it('tracks structured objection checklist progress, enforces safety/PII guardrails, and generates a factual brief', () => {
    clickButton('3. Structured Objection Checklist');
    const checkboxes = all('#wbg-panel-objection_checklist input[type="checkbox"]');
    expect(checkboxes.length).toBe(12);
    act(() => {
      checkboxes[0].click();
      checkboxes[1].click();
    });
    expect(host.textContent).toContain('(2/12 · 17%)');
    expect(host.textContent).toContain('Document Ref:');
    expect(localStorage.length).toBe(1);

    clickButton('Use Checked References in Representation Builder');
    setField(host.querySelector('#wbg-draft-notice'), 'DEMO-SWA-2026-014');
    setField(host.querySelector('#wbg-draft-location'), 'Rampur Wetland, Khasra 142/2');

    // Block illegality assertion from map overlay
    setField(
      host.querySelector('#wbg-draft-observation'),
      'This map overlay proves illegal encroachment on the wetland.',
    );
    clickButton('Generate Representation Brief');
    expect(host.textContent).toContain('map overlays or unverified citizen reports');

    // Block PII
    setField(host.querySelector('#wbg-draft-observation'), 'Call 9876543210 for map details.');
    clickButton('Generate Representation Brief');
    expect(host.textContent).toContain('phone');

    // Succeed with source-backed factual observation
    setField(
      host.querySelector('#wbg-draft-observation'),
      'Published 1:10,000 draft map omits Khasra 142/2 from the text schedule and uses 2019 dry-season imagery.',
    );
    setField(
      host.querySelector('#wbg-draft-questions'),
      'Please share the certified 1:4,000 cadastral map and confirm Rule 4 permission status.',
    );
    clickButton('Generate Representation Brief');

    const pre = host.querySelector('.wbg-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain('CITIZEN WETLAND REPRESENTATION & VERIFICATION BRIEF');
    expect(pre.textContent).toContain('Rampur Wetland, Khasra 142/2');
    expect(pre.textContent).toContain('Wetlands of India Inventory Profile');

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('supports keyboard ArrowRight / ArrowLeft / Home / End navigation across tabs', () => {
    const tab1 = host.querySelector('#wbg-tab-inventory_records');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#wbg-tab-boundary_distinction').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#wbg-tab-boundary_distinction')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(
      host.querySelector('#wbg-tab-representation_builder').getAttribute('aria-selected'),
    ).toBe('true');
    act(() => {
      host
        .querySelector('#wbg-tab-representation_builder')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#wbg-tab-inventory_records').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
