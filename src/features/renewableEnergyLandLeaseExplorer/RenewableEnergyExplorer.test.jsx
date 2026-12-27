// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import route from '../../learn/routes/renewable-energy-land-lease-explorer.js';
import { PROJECTS } from './dataset.js';
import RenewableEnergyExplorer from './RenewableEnergyExplorer.jsx';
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
    find(`#relle-tab-${id}`).click();
  });
}

function mount(props = {}) {
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <RenewableEnergyExplorer {...props} />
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
  vi.restoreAllMocks();
});

describe('RenewableEnergyExplorer integration workflows (#6209)', () => {
  it('completes the primary discovery, comparison, review, consultation, and briefing journey', async () => {
    const { default: LoadedExplorer } = await route[0].load();
    root = createRoot(container);
    act(() => {
      root.render(
        <MemoryRouter>
          <LoadedExplorer />
        </MemoryRouter>
      );
    });

    expect(find('h1').textContent).toMatch(/Renewable Energy Project Land Lease/i);
    expect(container.textContent).toContain('Stale-Data Warning');
    expect(container.textContent).toContain('Unavailable Source Notice');
    expect(container.textContent).toContain('Editorial Explanation (Separate from Source)');

    // Filter to multi-phase solar park and verify empty/reset flow
    setFieldValue(find('#relle-search'), 'nonexistent-xyz-999');
    expect(find('#relle-panel-directory').textContent).toContain('No matching project records');
    act(() => {
      find('#relle-panel-directory .relle-empty button').click();
    });
    expect(all('#relle-panel-directory article.relle-card')).toHaveLength(PROJECTS.length);

    setFieldValue(find('#relle-filter-tech'), 'solar_utility');
    const cards = all('#relle-panel-directory article.relle-card');
    expect(cards).toHaveLength(1);
    expect(cards[0].textContent).toContain('West Thar Solar Park');
    expect(cards[0].textContent).toContain('superseded');
    expect(cards[0].textContent).toContain('bigha');

    // Keyboard tab navigation to Compare Units
    act(() => {
      find('#relle-tab-directory').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(find('#relle-tab-compare').getAttribute('aria-selected')).toBe('true');
    setFieldValue(find('#relle-unit-capacity'), 'kW');
    setFieldValue(find('#relle-unit-area'), 'acres');
    expect(find('#relle-panel-compare').textContent).toContain('kW');
    expect(find('#relle-panel-compare').textContent).toContain('Not officially disclosed');

    // Review queue captures superseded/missing/stale/conflict items
    clickTab('review');
    expect(find('#relle-panel-review').textContent).toContain('Superseded Document');
    expect(find('#relle-panel-review').textContent).toContain('Stale Verification Date');
    expect(find('#relle-panel-review').textContent).toContain('Missing Current Document');

    // Consultation kit redacts private landowner details in local notes
    clickTab('consultation');
    setFieldValue(
      find('#relle-consult-note'),
      'Raise at hearing; Landowner: Asha Rao phone 9876543210 email test@example.com'
    );
    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).toContain('[REDACTED-IDENTITY]');
    expect(saved).toContain('[REDACTED-PHONE]');
    expect(saved).toContain('[REDACTED-EMAIL]');
    expect(saved).not.toContain('9876543210');

    // Glossary search works
    clickTab('glossary');
    setFieldValue(find('#relle-glossary-search'), 'corrigendum');
    const glossaryCards = all('#relle-panel-glossary article.relle-card');
    expect(glossaryCards.length).toBeGreaterThanOrEqual(1);
    expect(glossaryCards.some((c) => c.textContent.includes('Corrigendum'))).toBe(true);

    // Printable briefing invokes window.print safely and clears local storage
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    clickTab('privacy');
    expect(find('.relle-memo-pre').textContent).toContain('NO PRIVATE LANDOWNER DATA');
    expect(find('.relle-memo-pre').textContent).toContain('[REDACTED-PHONE]');
    act(() => {
      find('#relle-panel-privacy .relle-btn--primary').click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    act(() => {
      find('#relle-panel-privacy .relle-btn--danger').click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles failed source retrieval with recovery guidance and successful retry', async () => {
    let calls = 0;
    const loadProjects = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw new Error('Simulated portal timeout (HTTP 503)');
      return [PROJECTS[0]];
    });

    await act(async () => {
      mount({ initialProjects: [], loadProjects });
    });

    expect(container.textContent).toContain('Source Retrieval Failed');
    expect(container.textContent).toContain('Simulated portal timeout (HTTP 503)');
    expect(container.textContent).toContain('mnre.gov.in');

    await act(async () => {
      find('.relle-banner--error button').click();
    });

    expect(loadProjects).toHaveBeenCalledTimes(2);
    expect(all('#relle-panel-directory article.relle-card')).toHaveLength(1);
    expect(container.textContent).not.toContain('Source Retrieval Failed');
  });

  it('shows corrected/superseded document lineage clearly on revised records', () => {
    mount({ initialProjects: PROJECTS });
    setFieldValue(find('#relle-filter-tech'), 'pumped_storage_hydro');
    const card = find('#relle-panel-directory article.relle-card');
    expect(card.textContent).toContain('v3.0');
    expect(card.textContent).toContain('replaced by doc-tn-land-v2');
    expect(card.textContent).toContain('replaced by doc-tn-land-v3');
    expect(card.textContent).toContain('165 ha (v1.0)');
    expect(card.textContent).toContain('140 ha (v3.0)');
  });
});
