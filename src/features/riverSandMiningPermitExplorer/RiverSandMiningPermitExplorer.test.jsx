// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/river-sand-mining-permit-explorer.js';
import { createDefaultCatalogPayload } from './catalog.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function setFieldValue(el, value) {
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

function clickTab(id) {
  act(() => {
    find(`#tab-${id}`).click();
  });
}

async function mountExplorer(props = {}) {
  const { default: Explorer } = await route[0].load();
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Explorer {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('RiverSandMiningPermitExplorer integration (#6223)', () => {
  it('supports main discovery journey: filtering, empty recovery, keyboard tabs, amended diff, and citations', async () => {
    await mountExplorer();

    expect(find('h1').textContent).toMatch(/River Sand Mining Permit Boundary/i);
    expect(container.textContent).toContain('Illustrative Reference Notice');
    expect(all('#panel-directory article.rsme-card')).toHaveLength(8);

    // Filter by district & mineral type
    setFieldValue(find('#rsme-district-filter'), 'Prayagraj');
    expect(all('#panel-directory article.rsme-card')).toHaveLength(2);

    // Force empty state and recover via reset button
    setFieldValue(find('#rsme-mineral-filter'), 'desilted_silt');
    expect(container.textContent).toContain('No permits match your current filters');
    act(() => {
      find('.rsme-empty button').click();
    });
    expect(all('#panel-directory article.rsme-card')).toHaveLength(8);

    // Keyboard tab navigation from Directory -> Boundary & Notices
    act(() => {
      find('#tab-directory').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(find('#tab-boundary').getAttribute('aria-selected')).toBe('true');
    // MH-RSM-2026-001 has changed boundaries and superseded original grant
    expect(container.textContent).toContain('Amended / Changed Boundary Comparison');
    expect(container.textContent).toContain('Superseded');
    expect(container.textContent).toContain('4.80 hectares');
    expect(container.textContent).toContain('4.10 hectares');

    // Toggle text-only map accessibility mode
    const toggleBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Text-only boundary mode')
    );
    act(() => {
      toggleBtn.click();
    });
    expect(find('svg.rsme-map-svg')).toBeNull();
    expect(container.textContent).toContain('Accessible Text Boundary Description');

    // Printable citation view
    clickTab('citation');
    expect(find('pre.rsme-pre').textContent).toContain('OFFICIAL PERMIT DISCLOSURE SUMMARY CITATION');
    expect(find('pre.rsme-pre').textContent).toContain('MH-RSM-2026-001');
  });

  it('handles failed source retrieval with clear error guidance, retry, and snapshot recovery', async () => {
    let calls = 0;
    const flakyLoader = async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error('Government portal returned HTTP 503');
      }
      return createDefaultCatalogPayload();
    };

    await mountExplorer({ dataLoader: flakyLoader });
    expect(find('[role="alert"]').textContent).toContain('HTTP 503');
    expect(find('[role="alert"]').textContent).toContain('Retry source retrieval');

    const retryBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry source retrieval')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(calls).toBe(2);
    expect(all('#panel-directory article.rsme-card')).toHaveLength(8);
  });

  it('separates unverified citizen observations, redacts vehicle plates, blocks enforcement details, and persists checklist', async () => {
    await mountExplorer();

    // Verify overlapping leases in Review Flags tab
    clickTab('flags');
    expect(container.textContent).toContain('Possible lease overlap with MH-RSM-2026-003');

    // Citizen Observations tab: block enforcement raid details
    clickTab('observations');
    setFieldValue(
      find('#rsme-obs-summary'),
      'Saw a surprise raid schedule posted near the river bank.'
    );
    act(() => {
      find('#panel-observations form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(find('[role="alert"]').textContent).toMatch(/enforcement/i);

    // Valid factual observation with vehicle registration gets redacted and stored locally
    setFieldValue(
      find('#rsme-obs-summary'),
      'Observed truck MH-12-AB-1234 parked near faded boundary stone.'
    );
    act(() => {
      find('#panel-observations form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('[VEHICLE-REDACTED]');
    expect(container.textContent).not.toContain('MH-12-AB-1234');
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    expect(saved.observations).toHaveLength(1);
    expect(saved.observations[0].verificationStatus).toBe('unverified');

    // Complaint Checklist tab updates progress bar & persists
    clickTab('checklist');
    act(() => {
      find('#chk-chk-permit-ref').click();
    });
    expect(container.textContent).toContain('1 of 6 steps');
  });
});
