// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import HeatwaveActionDashboardPage from './HeatwaveActionDashboardPage.jsx';
import { resetHeatwaveActionStorageForTesting } from '../services/heatwaveActionDashboardService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function renderDashboard() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<HeatwaveActionDashboardPage />);
  });
}

function changeSelect(selector, value) {
  const el = host.querySelector(selector);
  expect(el).not.toBeNull();
  act(() => {
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function setInputValue(selector, value) {
  const el = host.querySelector(selector);
  expect(el).not.toBeNull();
  const proto = Object.getPrototypeOf(el);
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  act(() => {
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function clickTab(tabId) {
  const el = host.querySelector(`#${tabId}`);
  expect(el).not.toBeNull();
  act(() => {
    el.click();
  });
}

describe('HeatwaveActionDashboardPage (#3793)', () => {
  beforeEach(() => {
    resetHeatwaveActionStorageForTesting();
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root.unmount();
      });
    }
    if (host && host.parentNode) {
      host.parentNode.removeChild(host);
    }
    root = null;
    host = null;
  });

  it('renders an accessible unavailable-data state and labels dated data as non-live', () => {
    renderDashboard();

    expect(host.querySelector('main')).not.toBeNull();
    expect(host.querySelector('[role="tablist"]')).not.toBeNull();
    expect(host.textContent).toContain('Heatwave Relief, Cooling-Shelter & Worker Protection Dashboard');
    expect(host.textContent).toContain('not live heat alerts or real-time availability');
    expect(host.textContent).toContain('No current facility or alert record is confirmed');
    expect(host.textContent).not.toContain('Charbagh Municipal Cooling Hall');
    expect(host.textContent).not.toContain('DDMA Helpline: 1077');
  });

  it('supports keyboard ArrowRight / ArrowLeft / Home / End navigation across tabs', () => {
    renderDashboard();

    const overviewTab = host.querySelector('#tab-overview');
    act(() => {
      overviewTab.focus();
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#tab-workers').getAttribute('aria-selected')).toBe('true');

    const workersTab = host.querySelector('#tab-workers');
    act(() => {
      workersTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#tab-chronology').getAttribute('aria-selected')).toBe('true');

    const lastTab = host.querySelector('#tab-chronology');
    act(() => {
      lastTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#tab-overview').getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdictions, renders unavailable state cleanly, and displays error banner for unknown jurisdiction', () => {
    renderDashboard();

    changeSelect('#hw-jurisdiction-select', 'OD-SAMBALPUR');
    expect(host.querySelector('[data-testid="unavailable-records-card"]')).not.toBeNull();
    expect(host.textContent).toContain('Unavailable in current authoritative sources');

    changeSelect('#hw-jurisdiction-select', 'INVALID-JURISDICTION');
    expect(host.querySelector('[data-testid="jurisdiction-error-banner"]')).not.toBeNull();
    expect(host.textContent).toContain('UNKNOWN_JURISDICTION');
  });

  it('supports multilingual switching and low-bandwidth mode toggle', () => {
    renderDashboard();

    changeSelect('#hw-language-select', 'hi');
    expect(host.textContent).toContain('हीटवेव राहत, कूलिंग-शेल्टर और श्रमिक सुरक्षा एक्शन डैशबोर्ड');

    const lowBwCheckbox = Array.from(host.querySelectorAll('input[type="checkbox"]')).find((cb) =>
      cb.parentElement?.textContent?.includes('लो-बैंडविड्थ मोड')
    );
    expect(lowBwCheckbox).toBeTruthy();
    act(() => {
      lowBwCheckbox.click();
    });
    expect(host.querySelector('[data-testid="low-bandwidth-summary"]')).not.toBeNull();
  });

  it('enforces PII rejection and local-only observations, plus milestone chronology export', () => {
    renderDashboard();

    // Tab 4: Correction report
    clickTab('tab-report');
    setInputValue('#hw-report-target', 'sample-cooling-centre');
    changeSelect('#hw-report-issue', 'accessibility_barrier');
    setInputValue('#hw-report-note', 'Contact gatekeeper on 9876543210');
    act(() => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('REAL_PHONE_DETECTED');

    // Clean private report
    setInputValue('#hw-report-note', 'Water dispenser pump needs repair at south entrance.');
    act(() => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('private / private_draft');
    expect(host.textContent).toContain('accessibility_barrier');
    expect(host.textContent).toContain('not sent to an authority or moderator');
    expect(host.textContent).not.toContain('Moderated Public Community Observations');

    // Tab 5: Milestones & export preview
    clickTab('tab-chronology');
    setInputValue('#hw-ms-title', 'Logged afternoon rest period compliance check');
    act(() => {
      host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Logged afternoon rest period compliance check');

    const jsonBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Download JSON Chronology')
    );
    act(() => {
      jsonBtn.click();
    });
    expect(host.querySelector('[data-testid="chronology-export-preview"]').textContent).toContain(
      'Logged afternoon rest period compliance check'
    );

    expect(host.querySelector('#tab-review')).toBeNull();
  });
});
