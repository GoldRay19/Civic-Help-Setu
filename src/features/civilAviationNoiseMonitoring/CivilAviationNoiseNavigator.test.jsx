// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MONITORING_REPORTS } from './catalog.js';
import CivilAviationNoiseNavigator from './CivilAviationNoiseNavigator.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (sel) => container.querySelector(sel);
const all = (sel) => [...container.querySelectorAll(sel)];

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <CivilAviationNoiseNavigator {...props} />
      </MemoryRouter>,
    );
  });
  await flushPromises();
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  vi.restoreAllMocks();
  root = null;
  container = null;
});

describe('CivilAviationNoiseNavigator integration tests (#6226)', () => {
  it('completes main discovery journey with separated data types, accessible chart/table, and lineage switching', async () => {
    await mount();

    expect(all('h1')).toHaveLength(1);
    expect(container.textContent).toContain('Non-compliance disclaimer');
    expect(container.textContent).toContain('Illustrative demo records');

    // Measured data, modeled contours, and community concerns are separated into distinct sections.
    expect(container.textContent).toContain('1. Measured data (Noise Monitoring Terminals — NMT)');
    expect(container.textContent).toContain('2. Modeled noise contours (projected estimates, not readings)');
    expect(container.textContent).toContain('3. Community-submitted concerns (anonymized, unverified summaries)');

    // Accessible chart and tables present
    const chartSvg = find('figure svg[role="img"]');
    expect(chartSvg).not.toBeNull();
    expect(chartSvg.getAttribute('aria-labelledby')).toBeTruthy();
    expect(chartSvg.querySelector('title')).not.toBeNull();
    expect(chartSvg.querySelector('desc')).not.toBeNull();
    expect(all('table caption').length).toBeGreaterThanOrEqual(3);

    // Default active report is revised v2; switch to superseded v1 and back
    expect(container.textContent).toContain('Revised dataset:');
    const inspectSupersededBtn = all('button').find((b) =>
      b.textContent.includes('Inspect superseded version (DEL-2026-Q2-v1)'),
    );
    expect(inspectSupersededBtn).toBeTruthy();
    act(() => inspectSupersededBtn.click());
    expect(container.textContent).toContain('Superseded dataset:');
    expect(container.textContent).toContain('Incomplete night window');

    // Switch back to v2
    const viewRevisedBtn = all('button').find((b) =>
      b.textContent.includes('View revised report (DEL-2026-Q2-v2)'),
    );
    act(() => viewRevisedBtn.click());
    expect(container.textContent).toContain('Revised dataset:');

    // Stale verification visible on BLR report
    setValue(find('#can-filter-airport'), 'VOBL');
    expect(container.textContent).toContain('Stale verification warning');

    // Unavailable source report clearly shown
    setValue(find('#can-filter-airport'), 'VOBG-DEMO');
    expect(container.textContent).toContain('Source currently unavailable');

    // Empty filter state and reset recovery
    setValue(find('#can-filter-search'), 'zzz-no-such-report');
    expect(container.textContent).toContain('No matching reports found');
    const resetBtn = all('#can-panel-reports button').find((b) => b.textContent.includes('Reset filters'));
    act(() => resetBtn.click());
    expect(find('#can-filter-airport').value).toBe('all');
  });

  it('supports keyboard tab navigation, period comparison with changed station flag, and multilingual glossary', async () => {
    await mount();

    const reportsTab = find('#can-tab-reports');
    act(() => {
      reportsTab.focus();
      reportsTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('can-tab-compare');
    expect(find('#can-panel-compare').hidden).toBe(false);
    expect(container.textContent).toContain('Station changed');
    expect(container.textContent).toContain('NMT-DEMO-2');

    // ArrowRight to Glossary & Notices tab
    act(() => {
      find('#can-tab-compare').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('can-tab-glossary');
    expect(container.textContent).toContain('LAeq');
    expect(container.textContent).toContain('NTC-DEL-01');

    // Switch language to Hindi and verify translated glossary/header
    setValue(find('#can-lang-select'), 'hi');
    expect(find('h1').textContent).toContain('नागरिक विमानन शोर निगरानी रिपोर्ट');
    expect(container.textContent).toContain('ए-वेटेड समतुल्य निरंतर ध्वनि स्तर');

    // Home key jumps back to first tab, End jumps to last tab
    act(() => {
      find('#can-tab-glossary').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('can-tab-query');
    expect(find('#can-panel-query').hidden).toBe(false);
  });

  it('handles checklist progress, PII redaction, and official escalation channels', async () => {
    await mount();

    act(() => find('#can-tab-query').click());
    const checkboxes = all('#can-panel-query input[type="checkbox"]');
    expect(checkboxes.length).toBeGreaterThanOrEqual(6);
    act(() => checkboxes[0].click());
    act(() => checkboxes[1].click());
    expect(find('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('25');

    setValue(find('#can-obs-area'), 'Flat 10A Sector 7');
    setValue(find('#can-query-notes'), 'Call me at 9876543210 or mail person@example.com');
    expect(container.textContent).toContain('Privacy redaction applied:');
    const preview = find('.can-summary-pre').textContent;
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('person@example.com');
    expect(preview).not.toContain('Flat 10A');
    expect(preview).toContain('REDACTED');

    // Escalation ladder references real official portals
    expect(container.textContent).toContain('https://airsewa.gov.in');
    expect(container.textContent).toContain('https://pgportal.gov.in');
    expect(container.textContent).toContain('https://www.dgca.gov.in');
  });

  it('recovers from failed source retrieval via Retry button', async () => {
    const loadReports = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce(MONITORING_REPORTS);

    await mount({ loadReports });

    expect(container.textContent).toContain('Unable to retrieve monitoring report catalog');
    expect(container.textContent).toContain('Network timeout');

    const retryBtn = all('button').find((b) => b.textContent.includes('Retry loading'));
    await act(async () => {
      retryBtn.click();
    });
    await flushPromises();

    expect(loadReports).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('Indexed airport monitoring reports');
  });

  it('renders explicit loading and unavailable states', async () => {
    await mount({ initialState: 'loading' });
    expect(container.textContent).toContain('Loading noise monitoring report index');
    act(() => root.unmount());
    container.remove();

    await mount({ initialState: 'unavailable', initialReports: [] });
    expect(container.textContent).toContain('Source currently unavailable');
    expect(container.textContent).toContain('AAI Official Portal');
  });
});
