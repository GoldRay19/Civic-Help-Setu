// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/public-records-retention-destruction-explorer.js';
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
  const { default: Explorer } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Explorer />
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

describe('PublicRecordsRetentionExplorer UI (#5597)', () => {
  it('renders out-of-scope notice, traces retention rule to official schedule, and distinguishes proposed vs completed disposal', () => {
    expect(find('h1').textContent).toMatch(/Public Government Records Retention Schedule/i);
    expect(find('[role="note"]').textContent).toMatch(/no automatic government submissions/i);
    expect(find('[role="note"]').textContent).toMatch(/no legal determinations/i);

    setValue(find('#prre-search'), 'Treasury');
    expect(all('article.prre-card')).toHaveLength(1);
    act(() => {
      find('article.prre-card button').click();
    });

    expect(container.textContent).toContain('FIN/TREAS-2025/412');
    expect(container.textContent).toContain('Proposed Destruction Notices (1)');
    expect(container.textContent).toContain('Completed Disposal Certificates (1)');
    expect(container.textContent).toContain('Last Verified:');
  });

  it('displays explicit unknown, conflict, unavailable, and stale UI states', () => {
    setValue(find('#prre-sched-status-filter'), 'unknown');
    expect(all('article.prre-card')).toHaveLength(1);
    act(() => {
      find('article.prre-card button').click();
    });
    expect(container.textContent).toMatch(/Missing Schedule — Marked Unknown/i);

    setValue(find('#prre-sched-status-filter'), 'all');
    setValue(find('#prre-health-filter'), 'conflicting');
    act(() => {
      find('article.prre-card button').click();
    });
    expect(container.textContent).toMatch(/Conflicting Official Schedules Detected/i);

    setValue(find('#prre-health-filter'), 'unavailable');
    act(() => {
      find('#panel-schedules article.prre-card button').click();
    });
    expect(container.textContent).toMatch(/Source Unavailable/i);

    setValue(find('#prre-health-filter'), 'stale');
    act(() => {
      find('#panel-schedules article.prre-card button').click();
    });
    expect(container.textContent).toMatch(/Stale Verification Warning/i);
  });

  it('supports low-bandwidth mode toggle, jurisdiction boundary lookup, version diffs, and ingestion/editorial workflows', () => {
    act(() => {
      find('#prre-low-bw-toggle').click();
    });
    expect(find('.prre-low-bandwidth')).not.toBeNull();
    expect(find('#prre-low-bw-toggle').getAttribute('aria-pressed')).toBe('true');

    clickTab('jurisdictions');
    setValue(find('#jur-state'), 'KL');
    act(() => {
      find('#panel-jurisdictions form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(find('#panel-jurisdictions [role="status"]').textContent).toMatch(
      /boundary_not_indexed/i
    );

    clickTab('versions');
    expect(container.textContent).toContain('Schedule Version Diffs & Effective Dates');

    clickTab('governance');
    setValue(find('#comm-summary'), 'Citizen phone 9876543210 reported notice outside record room.');
    act(() => {
      find('#panel-governance form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
    });
    expect(container.textContent).toContain('[REDACTED-PHONE]');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    setValue(find('#prre-role-select'), 'editor');
    clickTab('ingestion');
    act(() => {
      find('#panel-ingestion button.prre-btn--primary').click();
    });
    expect(container.textContent).toMatch(/Inserted: 2/i);
    expect(container.textContent).toMatch(/Version-Superseded: 1/i);
  });

  it('supports editorial review triage as maintainer and formula-safe exports + sandbox reset', () => {
    setValue(find('#prre-role-select'), 'maintainer');
    clickTab('governance');
    const resolveButtons = all('#panel-governance button').filter(
      (btn) => btn.textContent === 'Resolve'
    );
    expect(resolveButtons.length).toBeGreaterThan(0);
    act(() => {
      resolveButtons[0].click();
    });
    expect(find('[role="status"]').textContent).toMatch(/transitioned to resolved/i);

    clickTab('privacy');
    const exportCsvBtn = all('#panel-privacy button').find((b) =>
      b.textContent.includes('Export Filtered Schedules')
    );
    act(() => {
      exportCsvBtn.click();
    });
    expect(find('.prre-export-preview').textContent).toContain('recordClassId,recordClassTitle');

    const resetBtn = find('#panel-privacy .prre-btn--danger');
    act(() => {
      resetBtn.click();
    });
    expect(find('[role="status"]').textContent).toMatch(/sandbox submissions/i);
  });
});
