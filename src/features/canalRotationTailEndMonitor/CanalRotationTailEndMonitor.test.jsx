// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import CanalRotationTailEndMonitor from './CanalRotationTailEndMonitor.jsx';
import { clearMonitorState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function renderMonitor(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/learn/canal-rotation-tail-end-water-access-monitor']}>
        <CanalRotationTailEndMonitor {...props} />
      </MemoryRouter>
    );
  });
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function findSelectByLabel(text) {
  const labels = Array.from(host.querySelectorAll('label'));
  const match = labels.find((l) => l.textContent.includes(text));
  return match?.querySelector('select') || null;
}

function findButtonByText(text) {
  return Array.from(host.querySelectorAll('button')).find((b) =>
    b.textContent.includes(text)
  );
}

beforeEach(() => {
  clearMonitorState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearMonitorState();
});

describe('CanalRotationTailEndMonitor UI & Accessibility (#6447)', () => {
  it('renders single h1, skip link, non-submission notice, and keyboard-navigable tabs', async () => {
    await renderMonitor();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelector('.crm-skip-link')?.getAttribute('href')).toBe('#crm-main');
    expect(host.textContent).toContain('does NOT submit complaints or applications');
    expect(host.textContent).toContain('does NOT verify legal water entitlement');

    const tabs = Array.from(host.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    await act(async () => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('filters by season and state, displays empty state, and resets cleanly', async () => {
    await renderMonitor();
    const stateSelect = findSelectByLabel('State / UT');
    const seasonSelect = findSelectByLabel('Season');

    await act(async () => {
      setControlValue(stateSelect, 'MH');
      setControlValue(seasonSelect, 'summer');
    });

    expect(host.textContent).toContain('No rotation schedules match these filters');

    const resetBtn = findButtonByText('Reset Filters');
    await act(async () => {
      resetBtn.click();
    });
    expect(host.textContent).toContain('Rabi 2026-27 Rotation Turn Roster');
  });

  it('surfaces stale, conflicting, and unavailable source states without clickable broken links', async () => {
    await renderMonitor();
    expect(host.textContent).toContain('[STALE]');
    expect(host.textContent).toContain('[CONFLICT]');
    expect(host.textContent).toContain('[UNAVAILABLE]');
    expect(host.textContent).toContain('Turn timings withheld');
    expect(host.textContent).toContain('clickable link withheld');
  });

  it('shows notice history chains and toggles superseded notices', async () => {
    await renderMonitor({ initialTab: 'notices' });
    expect(host.textContent).toContain('[SUPERSEDED]');
    expect(host.textContent).toContain('Maintenance Closures & Desilting Windows');

    const chainBtn = findButtonByText('Show Revision Chains');
    await act(async () => {
      chainBtn.click();
    });
    expect(host.textContent).toContain('Notice Revision Chains');
    expect(host.textContent).toContain('2 versions tracked');

    const historyCheckbox = Array.from(host.querySelectorAll('label'))
      .find((l) => l.textContent.includes('Include notice history'))
      .querySelector('input[type="checkbox"]');
    await act(async () => {
      historyCheckbox.click();
    });
    expect(host.textContent).not.toContain('Initial Rabi Tail-End Turn Window');
  });

  it('validates complaint inputs, masks PII before saving, loads samples, and clears data', async () => {
    await renderMonitor({ initialTab: 'complaints' });

    const submitBtn = findButtonByText('Save Draft Locally');
    await act(async () => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('Enter the canal or command area name');

    const labels = Array.from(host.querySelectorAll('label'));
    const areaInput = labels.find((l) => l.textContent.includes('Canal / Command Area Name')).querySelector('input');
    const outletInput = labels.find((l) => l.textContent.includes('Outlet Code / Reach Landmark')).querySelector('input');
    const receiptInput = labels.find((l) => l.textContent.includes('Receipt / Diary Reference')).querySelector('input');
    const summaryInput = labels.find((l) => l.textContent.includes('Factual Supply Observation Summary')).querySelector('textarea');

    await act(async () => {
      setControlValue(areaInput, 'Distributary Test D-9');
      setControlValue(outletInput, 'Outlet 99 Tail');
      setControlValue(receiptInput, 'WRC-2026-4418');
      setControlValue(summaryInput, 'No flow received during scheduled turn; contact 9876543210 avoided.');
    });

    await act(async () => {
      submitBtn.click();
    });

    expect(host.textContent).toContain('Saved locally in your browser (NOT submitted');
    expect(host.textContent).toContain('redacted 1 sensitive item');
    expect(host.textContent).toContain('[MASKED_REF:**418]');
    expect(host.textContent).toContain('[REDACTED_PHONE]');
    expect(host.textContent).not.toContain('9876543210');

    const loadSamplesBtn = findButtonByText('Load Synthetic Sample Logs');
    await act(async () => {
      loadSamplesBtn.click();
    });
    expect(host.textContent).toContain('SYNTH-TE-2026-01');

    const clearBtn = findButtonByText('Clear Local Data');
    await act(async () => {
      clearBtn.click();
    });
    expect(host.textContent).toContain('No local complaint drafts yet');
  });

  it('supports loading, empty, error with retry, and fallback state escalation', async () => {
    await renderMonitor({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading canal rotation records');
    act(() => root.unmount());
    host.remove();

    await renderMonitor({ initialViewState: 'empty' });
    expect(host.textContent).toContain('No irrigation schedule records loaded');
    act(() => root.unmount());
    host.remove();

    await renderMonitor({ initialViewState: 'error' });
    expect(host.querySelector('[role="alert"]').textContent).toContain('SOURCE_READ_ERROR');
    const retryBtn = findButtonByText('Retry');
    await act(async () => {
      retryBtn.click();
    });
    expect(host.textContent).toContain('Published Canal Rotation Schedules');
    act(() => root.unmount());
    host.remove();

    await renderMonitor({ initialTab: 'escalation' });
    const stateSelect = findSelectByLabel('State / UT');
    await act(async () => {
      setControlValue(stateSelect, 'other_state_ut');
    });
    expect(host.textContent).toContain('Generic fallback active');
    expect(host.textContent).toContain('Tier 5');
  });

  it('audits all official sources with HTTPS links and verification dates', async () => {
    await renderMonitor({ initialTab: 'sources' });
    const caption = host.querySelector('table caption');
    expect(caption.textContent).toContain('Official irrigation portals');
    expect(host.textContent).toContain('Plain-Language Canal & Irrigation Glossary');
    const links = Array.from(host.querySelectorAll('table a'));
    expect(links.length).toBeGreaterThan(15);
    for (const anchor of links) {
      expect(anchor.getAttribute('href')).toMatch(/^https:\/\/[a-z0-9.-]+\.(gov|nic|res)\.in/i);
      expect(anchor.getAttribute('rel')).toContain('noopener');
    }
  });
});
