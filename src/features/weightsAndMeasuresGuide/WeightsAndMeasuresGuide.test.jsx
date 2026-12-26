// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WeightsAndMeasuresGuide from './WeightsAndMeasuresGuide';
import { OFFICIAL_SOURCES, STATE_JURISDICTIONS, CAMP_SCHEDULE_RECORDS } from './data';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

async function renderGuide(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <WeightsAndMeasuresGuide {...props} />
      </MemoryRouter>,
    );
  });
  // Flush microtask for async loader
  await act(async () => {
    await Promise.resolve();
  });
}

function clickButtonByText(text) {
  const buttons = Array.from(container.querySelectorAll('button'));
  const target = buttons.find((btn) => btn.textContent.includes(text));
  if (!target) throw new Error(`Button containing "${text}" not found`);
  act(() => {
    target.click();
  });
  return target;
}

function setInputValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (container) {
    container.remove();
  }
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('WeightsAndMeasuresGuide integration', () => {
  it('completes main discovery workflow: filters camps, inspects amended/cancelled/superseded history', async () => {
    await renderGuide();

    expect(container.querySelectorAll('h1').length).toBe(1);
    expect(container.textContent).toContain('Educational Example · Not Live');
    expect(container.textContent).toContain('Stale · Review Required');
    expect(container.textContent).toContain('Superseded');
    expect(container.textContent).toContain('Cancelled');

    // Expand source history on amended camp
    const amendedCard = Array.from(container.querySelectorAll('article')).find((el) =>
      el.textContent.includes('Nashik (Example District Entry)'),
    );
    expect(amendedCard).toBeTruthy();
    const historyBtn = amendedCard.querySelector('button[aria-expanded]');
    act(() => historyBtn.click());
    expect(historyBtn.getAttribute('aria-expanded')).toBe('true');
    expect(amendedCard.textContent).toContain('2027-01-11');
    expect(amendedCard.textContent).toContain('2027-01-25');

    // Filter down to empty state and recover via Reset filters
    const searchInput = container.querySelector('input[type="search"]');
    setInputValue(searchInput, 'zzznomatch');
    expect(container.textContent).toContain('No matching camp schedule records');
    clickButtonByText('Reset filters');
    expect(container.textContent).toContain('Showing 6 of 6 schedule entries');
  });

  it('recovers gracefully from failed source retrieval and unavailable source states', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network timeout fetching registry'))
      .mockResolvedValueOnce({
        status: 'unavailable',
        sources: OFFICIAL_SOURCES,
        states: STATE_JURISDICTIONS,
        camps: [],
        referenceDate: '2026-12-26',
        message: 'Live state camp feed temporarily offline.',
      })
      .mockResolvedValueOnce({
        status: 'ready',
        sources: OFFICIAL_SOURCES,
        states: STATE_JURISDICTIONS,
        camps: CAMP_SCHEDULE_RECORDS,
        referenceDate: '2026-12-26',
      });

    await renderGuide({ loader });
    expect(container.textContent).toContain('Unable to load camp source registry');
    expect(container.textContent).toContain('Network timeout fetching registry');

    // Retry -> unavailable state
    await act(async () => {
      const btn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Retry loading sources'),
      );
      btn.click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Official camp schedule feed unavailable');
    expect(container.textContent).toContain('Live state camp feed temporarily offline.');

    // Check again -> recovered ready state
    await act(async () => {
      const btn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Check source again'),
      );
      btn.click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Showing 6 of 6 schedule entries');
  });

  it('supports keyboard tab navigation and switches between instruments, print checklist, and lookup gating', async () => {
    await renderGuide();

    const firstTab = container.querySelector('#wm-tab-schedules');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('ArrowRight', { key: 'ArrowRight', bubbles: true }));
    });
    expect(document.activeElement.id).toBe('wm-tab-instruments');
    expect(container.querySelector('#wm-panel-instruments').hidden).toBe(false);

    // Verify editorial review date and verified-only filter
    expect(container.textContent).toContain('Fee & Validity Review Metadata');
    expect(container.textContent).toContain('Educational Example: Personal Kitchen Scale');
    const verifiedToggle = Array.from(container.querySelectorAll('#wm-panel-instruments input[type="checkbox"]'))[0];
    act(() => verifiedToggle.click());
    expect(container.textContent).not.toContain('Educational Example: Personal Kitchen Scale');

    // Print checklist tab
    clickButtonByText('Print Checklist');
    const firstCheck = container.querySelector('#wm-panel-checklist input[type="checkbox"]');
    act(() => firstCheck.click());
    expect(container.textContent).toContain('1 / ');

    // Certificate lookup gating: MH has official portal, KA shows unavailable notice
    clickButtonByText('Certificate Lookup');
    expect(container.textContent).toContain('Official portal indexed');

    const stateSelect = container.querySelector('#wm-active-state');
    setInputValue(stateSelect, 'KA');
    expect(container.textContent).toContain('No verified state public stamping lookup indexed');

    const refInput = container.querySelector('#wm-panel-lookup input[type="text"]');
    setInputValue(refInput, '9876543210');
    clickButtonByText('Validate format locally');
    expect(container.textContent).toContain('Remove sensitive data');

    setInputValue(refInput, 'IND/09/26/123');
    clickButtonByText('Validate format locally');
    expect(container.textContent).toContain('Format OK for handoff');
    expect(container.textContent).toContain('does NOT query government databases');
  });

  it('screens consumer observation notes for PII and accusatory wording before generating', async () => {
    await renderGuide();
    clickButtonByText('Consumer Guide');

    const typeSelect = container.querySelector('#wm-panel-consumer select');
    setInputValue(typeSelect, 'packaged-commodity');
    expect(container.textContent).toContain('Missing or unclear declarations observed');

    const locInput = container.querySelector('#wm-panel-consumer input[type="text"]');
    const detailsArea = container.querySelector('#wm-panel-consumer textarea');

    // PII should be blocked
    setInputValue(locInput, 'Town market');
    setInputValue(detailsArea, 'Call 9876543210 about the packet label');
    clickButtonByText('Generate local note');
    expect(container.textContent).toContain('Remove sensitive personal or financial information');

    // Accusatory warning shows gentle tip while clean factual text generates local note
    setInputValue(detailsArea, 'Package appeared to have fraud in net weight label');
    expect(container.textContent).toContain('Prefer neutral wording');

    setInputValue(detailsArea, 'Pre-packed flour bag had no visible net quantity declaration.');
    clickButtonByText('Generate local note');
    expect(container.textContent).toContain('Generated Local Observation Note');
    expect(container.textContent).toContain('has not been filed with any authority');
  });

  it('supports previewing stale snapshot from UI controls', async () => {
    await renderGuide();
    await act(async () => {
      const btn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Preview stale snapshot'),
      );
      btn.click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain('Stale jurisdiction review');
  });
});
