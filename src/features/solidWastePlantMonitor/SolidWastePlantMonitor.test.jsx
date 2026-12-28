// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import SolidWastePlantMonitor from './SolidWastePlantMonitor.jsx';
import { clearDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function setControlValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function findButton(nameRe) {
  return [...container.querySelectorAll('button')].find((btn) =>
    nameRe.test((btn.textContent || btn.getAttribute('aria-label') || '').trim()),
  );
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <SolidWastePlantMonitor {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  clearDraft();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearDraft();
});

describe('SolidWastePlantMonitor UI workflows & accessibility', () => {
  it('renders monitor overview, provenance disclaimer, and stale/unavailable/conflicting badges', async () => {
    await mount();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toContain('District Solid Waste Processing Plant Capacity');
    expect(container.textContent).toContain('does NOT submit grievances');
    expect(container.textContent).toContain('Sector A Integrated Waste Processing Plant');
    expect(container.textContent).toContain('Primary source URL unavailable');
    expect(container.textContent).toContain('Conflicting disclosure notice');
    expect(container.textContent).toMatch(/Last verified .* days ago/);
  });

  it('filters records and shows accessible empty state with reset action', async () => {
    await mount();
    const search = container.querySelector('#swm-search');
    await act(async () => {
      setControlValue(search, 'no-such-facility-xyz');
    });
    expect(container.textContent).toContain('No matching facility records');
    const resetButtons = [...container.querySelectorAll('button')].filter((b) =>
      /Reset filters/i.test(b.textContent || ''),
    );
    await act(async () => {
      resetButtons[resetButtons.length - 1].click();
    });
    expect(container.textContent).toContain('Sector A Integrated Waste Processing Plant');
  });

  it('supports keyboard tab navigation and switches to Hindi locale', async () => {
    await mount();
    const monitorTab = container.querySelector('#swm-tab-monitor');
    monitorTab.focus();
    await act(async () => {
      monitorTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const inspectionsTab = container.querySelector('#swm-tab-inspections');
    expect(inspectionsTab.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Published Inspection Findings');

    const localeSelect = container.querySelector('#swm-locale');
    await act(async () => {
      setControlValue(localeSelect, 'hi');
    });
    expect(container.querySelector('h1').textContent).toContain('जिला ठोस कचरा प्रसंस्करण संयंत्र क्षमता');
  });

  it('toggles simulated offline notice and renders loading / error recovery states', async () => {
    await mount({ initialLoadState: 'loading' });
    expect(container.querySelector('[role="status"]').textContent).toContain('Loading facility disclosures');
    act(() => root.unmount());
    container.remove();

    await mount({ initialLoadState: 'error' });
    expect(container.querySelector('[role="alert"]').textContent).toContain('SWM_LOCAL_DATA_ERR');
    await act(async () => {
      findButton(/Retry/i).click();
    });
    expect(container.textContent).toContain('Sector A Integrated Waste Processing Plant');

    const offlineBtn = findButton(/Simulate offline/i);
    await act(async () => {
      offlineBtn.click();
    });
    expect(offlineBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('viewing offline/cached guidance');
  });

  it('validates and auto-redacts local non-submitting draft notes', async () => {
    await mount();
    await act(async () => {
      findButton(/Authority & Steps/i).click();
    });
    await act(async () => {
      findButton(/Save Local Draft/i).click();
    });
    expect(container.textContent).toContain('Enter a short plant or dumpsite label');

    await act(async () => {
      setControlValue(container.querySelector('#swm-draft-facility'), 'Sector A Processing Plant');
      setControlValue(
        container.querySelector('#swm-draft-summary'),
        'Please verify missing reject tonnage; contact 9876543210 or RTI-2026-12345.',
      );
    });
    await act(async () => {
      findButton(/Save Local Draft/i).click();
    });
    expect(container.textContent).toContain('automatically redacted before saving');
    expect(container.textContent).toContain('NOT SUBMITTED — LOCAL DRAFT ONLY');
    expect(container.textContent).not.toContain('9876543210');
  });
});
