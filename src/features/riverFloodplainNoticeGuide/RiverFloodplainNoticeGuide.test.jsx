// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/river-floodplain-development-notice-guide.js';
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
      <MemoryRouter initialEntries={['/learn/river-floodplain-development-notice-guide']}>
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

describe('RiverFloodplainNoticeGuide UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage pollution', () => {
    expect(route[0].path).toBe('river-floodplain-development-notice-guide');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Draft Proposals Are Not Final Legal Restrictions or Flood Forecasts');
    expect(host.textContent).toContain('Active Flooding, River-Bank Breach, or Evacuation Alert');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.hostname).toMatch(/\.(gov|nic)\.in$/);
      expect(link.rel).toContain('noreferrer');
    });

    expect(all('input,select,textarea').every((el) => el.labels && el.labels.length > 0)).toBe(
      true,
    );
    expect(localStorage.length).toBe(0);
  });

  it('filters official and demo notifications and displays consultation timeline & map scale uncertainty', () => {
    const provenanceSelect = host.querySelector('#rfng-filter-provenance');
    setField(provenanceSelect, 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo]');
    expect(host.textContent).toContain('Ministry of Jal Shakti');

    setField(provenanceSelect, 'illustrative_demo');
    expect(host.textContent).toContain('Illustrative Workflow Demo');

    clickButton('Corrigendum Notice');
    expect(host.textContent).toContain('2027-01-05 -> revised to 2027-02-15');
  });

  it('evaluates custom map scale and survey-date limitations without predicting flood safety', () => {
    clickButton('2. Map Scale, Survey Date & Uncertainty');
    const scaleInput = host.querySelector('#rfng-map-scale');
    const yearInput = host.querySelector('#rfng-map-survey-year');
    setField(scaleInput, '25000');
    setField(yearInput, '2014');

    expect(host.textContent).toContain('Macro Basin / Regional Scale');
    expect(host.textContent).toContain('12.5 m on the ground');
    expect(host.textContent).toContain('12 years old');
    expect(host.textContent).toContain('does NOT predict flood depth');
  });

  it('tracks objection checklist progress and generates privacy- and safety-guarded representation briefs', () => {
    clickButton('3. Objection Evidence & Hearing Prep');
    const checkboxes = all('#rfng-panel-evidence_hearing input[type="checkbox"]');
    expect(checkboxes.length).toBe(10);
    act(() => {
      checkboxes[0].click();
      checkboxes[3].click();
    });
    expect(host.textContent).toContain('(2/10 · 20%)');
    expect(localStorage.length).toBe(1);
    expect(host.textContent).toContain('Public Hearing Preparation Notes');

    clickButton('Use Checked Evidence in Representation Builder');
    setField(host.querySelector('#rfng-draft-notice'), 'DEMO-FPZ-2026-041');
    setField(host.querySelector('#rfng-draft-parcel'), 'Village Rampur, Khasra 142/2');

    // Reject unsafe flood-safety prediction
    setField(
      host.querySelector('#rfng-draft-summary'),
      'This land will never flood and is 100% flood-safe.',
    );
    clickButton('Generate Representation & Hearing Brief');
    expect(host.textContent).toContain('unsafe flood prediction');

    // Reject PII
    setField(host.querySelector('#rfng-draft-summary'), 'Call 9876543210 for village survey.');
    clickButton('Generate Representation & Hearing Brief');
    expect(host.textContent).toContain('phone');

    // Succeed with factual observation
    setField(
      host.querySelector('#rfng-draft-summary'),
      'Published map uses 1:10,000 scale and 2017 survey predating the 2021 embankment.',
    );
    setField(
      host.querySelector('#rfng-draft-questions'),
      'Please make available the 1:4,000 village overlay and CRS details.',
    );
    clickButton('Generate Representation & Hearing Brief');

    const pre = host.querySelector('.rfng-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain('CITIZEN PUBLIC-OBJECTION & HEARING PREPARATION BRIEF');
    expect(pre.textContent).toContain('Village Rampur, Khasra 142/2');
    expect(pre.textContent).toContain('Complete published notice, corrigenda');

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('supports keyboard ArrowRight / Home / End navigation across tabs', () => {
    const firstTab = host.querySelector('#rfng-tab-notifications');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#rfng-tab-map_uncertainty').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#rfng-tab-map_uncertainty')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#rfng-tab-representation').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#rfng-tab-representation')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#rfng-tab-notifications').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
