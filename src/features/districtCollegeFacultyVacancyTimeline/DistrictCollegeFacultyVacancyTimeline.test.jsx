// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import DistrictCollegeFacultyVacancyTimeline from './DistrictCollegeFacultyVacancyTimeline.jsx';
import { clearTimelineState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  clearTimelineState('workspace');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  clearTimelineState('workspace');
  root = null;
  host = null;
});

describe('DistrictCollegeFacultyVacancyTimeline UI (#5628)', () => {
  it('renders single h1, out-of-scope disclaimer, layer badges, and conflict alert', async () => {
    await act(async () => {
      root.render(<DistrictCollegeFacultyVacancyTimeline />);
    });

    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('no official certification');
    expect(host.textContent).toContain('Official Published');
    expect(host.textContent).toContain('Derived Analysis');
    expect(host.textContent).toContain('Community-Submitted (Unverified)');
    expect(host.textContent).toContain('Derived conflict flag');
    expect(host.textContent).toContain('MPSC/SEL-14D/2026');
  });

  it('filters timelines by state and switches tabs cleanly', async () => {
    await act(async () => {
      root.render(<DistrictCollegeFacultyVacancyTimeline />);
    });

    const stateSelect = host.querySelector('#dfvt-state');
    await act(async () => {
      stateSelect.value = 'Karnataka';
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Showing 1 of 6 tracked recruitment drives.');

    const comparisonTab = host.querySelector('#dfvt-tab-comparison');
    await act(async () => {
      comparisonTab.click();
    });
    expect(host.querySelector('#dfvt-panel-comparison')).not.toBeNull();
    expect(host.textContent).toContain('Export JSON');
    expect(host.textContent).toContain('Export CSV (formula-safe)');
  });

  it('submits a correction with automatic PII redaction and allows reviewer triage', async () => {
    await act(async () => {
      root.render(<DistrictCollegeFacultyVacancyTimeline />);
    });

    await act(async () => {
      host.querySelector('#dfvt-tab-editorial').click();
    });

    const textarea = host.querySelector('#dfvt-corr-summary');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
      setter.call(textarea, 'Check notice contact leak@example.org and phone 9876543210.');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      host.querySelector('form button[type="submit"]').click();
    });

    expect(host.textContent).toContain('Personal data automatically redacted');
    expect(host.textContent).not.toContain('leak@example.org');

    // Switch role to reviewer and confirm triage works
    const roleSelect = host.querySelector('#dfvt-role-select');
    await act(async () => {
      roleSelect.value = 'reviewer';
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const triageButton = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Mark under review')
    );
    expect(triageButton).toBeDefined();
    expect(triageButton.disabled).toBe(false);
  });
});
