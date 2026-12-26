// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/grievance-transfer-continuity-graph.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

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

function clickTab(id) {
  act(() => {
    find(`#tab-${id}`).click();
  });
}

beforeEach(async () => {
  window.localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: GraphWorkspace } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <GraphWorkspace />
      </MemoryRouter>
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('GrievanceTransferContinuityGraph UI (#5598)', () => {
  it('renders scope notice, duplicate evidence highlighting, and material claim source/date inspection', () => {
    expect(find('h1').textContent).toMatch(/Grievance Transfer & Ownership Continuity Graph/i);
    expect(find('[role="note"]').textContent).toMatch(/No Government Case System Access/i);
    expect(container.textContent).toContain('Duplicate Evidence Request Highlighted');
    expect(container.textContent).toContain('Material Claims — Source & Last-Verified Inspector');
    expect(container.textContent).toContain('2026-12-12');
  });

  it('surfaces explicit UI states for conflicting, stale, and unavailable sources', () => {
    setValue(find('#gtcg-data-state'), 'conflicting');
    expect(all('article.gtcg-card')).toHaveLength(1);
    act(() => {
      find('article.gtcg-card button').click();
    });
    expect(container.textContent).toContain('Data Conflict Active');

    setValue(find('#gtcg-data-state'), 'unavailable');
    act(() => {
      find('article.gtcg-card button').click();
    });
    expect(container.textContent).toContain('Source Unavailable');

    setValue(find('#gtcg-data-state'), 'stale');
    act(() => {
      find('article.gtcg-card button').click();
    });
    expect(container.textContent).toContain('Stale Record (>90 days)');
  });

  it('toggles accessible low-bandwidth text view', () => {
    expect(find('svg')).not.toBeNull();
    act(() => {
      find('#gtcg-low-bandwidth-toggle').click();
    });
    expect(find('.gtcg-root--low-bw')).not.toBeNull();
    expect(find('svg')).toBeNull();
    expect(container.textContent).toContain('Text-Only Ownership Path (Low-Bandwidth View)');
  });

  it('requires user confirmation for new handoffs and scrubs PII on intake', () => {
    clickTab('handoff');
    setValue(find('#hf-ack-ref'), 'PMC-NEW-404');
    setValue(find('#hf-reason'), 'Desk requested phone 9876543210 before joint verification.');

    act(() => {
      find('#panel-handoff form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('explicitly confirmed by the user');

    act(() => {
      find('#hf-confirm').click();
    });
    act(() => {
      find('#panel-handoff form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });

    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).toContain('[REDACTED-PHONE]');
    expect(saved).not.toContain('9876543210');
  });

  it('isolates community notes with PII redaction, transitions editorial queue, and clears local state', () => {
    clickTab('editorial');
    setValue(find('#comm-note'), 'Helpline 9876543210 gave a revised counter token.');
    act(() => {
      findAllSubmit(container, 'Save isolated community note');
    });
    expect(container.textContent).toContain('[REDACTED-PHONE]');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    clickTab('health');
    expect(container.textContent).toContain('Immutable Document Version History');

    clickTab('privacy');
    act(() => {
      find('.gtcg-btn--danger').click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

function findAllSubmit(rootEl, buttonText) {
  const buttons = [...rootEl.querySelectorAll('button[type="submit"]')];
  const btn = buttons.find((b) => b.textContent.includes(buttonText));
  const form = btn.closest('form');
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
