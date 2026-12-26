// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import ClusterMapWorkspace from './ClusterMapWorkspace.jsx';
import routeDef from '../../learn/routes/streetlight-outage-cluster-map.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  root = null;
  host = null;
  vi.restoreAllMocks();
});

function mount(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<ClusterMapWorkspace {...props} />);
  });
}

function setControlValue(el, value) {
  act(() => {
    const proto = Object.getPrototypeOf(el);
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickButton(label) {
  const btn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim().includes(label));
  expect(btn, `button "${label}" should exist`).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('ClusterMapWorkspace (#5463)', () => {
  it('registers a valid zero-conflict learn route', () => {
    expect(routeDef).toHaveLength(1);
    expect(routeDef[0].path).toBe('streetlight-outage-cluster-map');
    expect(typeof routeDef[0].load).toBe('function');
  });

  it('server-renders cleanly with a single h1 and authority disclaimer', () => {
    const html = renderToStaticMarkup(<ClusterMapWorkspace />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Streetlight Outage Cluster');
    expect(html).toContain('competent municipal authority');
  });

  it('supports loading, error with retry, unavailable-source, and empty states', () => {
    mount({ initialLoadState: 'loading' });
    expect(host.querySelector('[role="status"]').getAttribute('aria-busy')).toBe('true');

    act(() => root.unmount());
    host.remove();
    const onRetry = vi.fn();
    mount({ initialLoadState: 'error', initialError: 'Source registry unreachable.', onRetry });
    expect(host.querySelector('[role="alert"]').textContent).toContain('Source registry unreachable.');
    clickButton('Try again');
    expect(onRetry).toHaveBeenCalledTimes(1);

    act(() => root.unmount());
    host.remove();
    mount({ sourceUnavailable: true });
    expect(host.textContent).toContain('Unavailable official source detected');

    setControlValue(host.querySelector('#slcm-search'), 'no-such-ward-xyz');
    expect(host.textContent).toContain('No matching outage clusters');
    clickButton('Show all clusters');
    expect(host.textContent).toContain('CL-W1-F11');
  });

  it('switches between map and accessible table view and updates jurisdiction rule version diffs', () => {
    mount();
    expect(host.querySelector('svg[role="img"]')).toBeTruthy();
    clickButton('Accessible table');
    expect(host.querySelector('table')).toBeTruthy();

    const versionSelect = host.querySelector('#slcm-rule-version');
    setControlValue(versionSelect, 'v1.0');
    expect(host.textContent).toContain('Cluster threshold: 3 poles/reports → 4 poles/reports');
  });

  it('separates official disclosures, unverified observations, and private notes with privacy validation', () => {
    mount();
    // Official disclosures tab shows verified HTTPS links and stale/conflicting badges
    expect(host.textContent).toContain('https://mohua.gov.in/');
    expect(host.textContent).toContain('Conflicting');
    expect(host.textContent).toContain('Stale');

    // Keyboard navigation from Official tab -> Resident Observations tab
    const officialTab = host.querySelector('#slcm-tab-official');
    act(() => {
      officialTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#slcm-tab-observations').getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Unverified — NOT an official finding');

    // Block sensitive phone number in observation
    setControlValue(host.querySelector('#slcm-obs-note'), 'Call 9876543210 near the lane');
    clickButton('Log unverified observation');
    expect(host.querySelector('#slcm-obs-error').textContent).toContain('phone number');

    // Accept privacy-safe observation
    setControlValue(host.querySelector('#slcm-obs-note'), 'Three consecutive poles dark near the market turn.');
    clickButton('Log unverified observation');
    expect(host.textContent).toContain('OBS-LOCAL-3');

    // Switch to Private Notes & Checklist tab
    clickButton('Private Notes & Checklist');
    expect(host.textContent).toContain('Private — local session only');
    const firstCheckbox = host.querySelector('#slcm-panel-private input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(host.textContent).toContain('Checklist progress: 1 / 9');

    // Switch to Correction tab and save draft
    clickButton('Report Correction / Stale Source');
    setControlValue(host.querySelector('#slcm-corr-details'), 'RTI portal verification date is stale.');
    clickButton('Save correction draft');
    expect(host.textContent).toContain('COR-1');
  });
});
