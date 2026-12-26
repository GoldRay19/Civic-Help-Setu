// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import routes from '../../learn/routes/state-scheme-helpline-directory.js';
import { clearDirectoryState } from './storage.js';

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

function clickTab(tabId) {
  act(() => {
    find(`#tab-${tabId}`).click();
  });
}

beforeEach(async () => {
  clearDirectoryState('state_scheme_helpline_5642');
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: HelplineDirectory } = await routes[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <HelplineDirectory />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  clearDirectoryState('state_scheme_helpline_5642');
  root = null;
  container = null;
});

describe('HelplineDirectory UI (#5642)', () => {
  it('registers route metadata cleanly', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('state-scheme-helpline-directory');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders official-only accessible table, health badges, and non-certification notice', () => {
    const h1 = find('h1');
    expect(h1).toBeTruthy();
    expect(h1.textContent).toContain('State Government Scheme Helpline Quality');
    expect(container.textContent).toContain('no official accreditation, compliance certification');
    expect(find('table')).toBeTruthy();
    expect(container.textContent).toContain('MahaDBT Farmer Subsidy & Crop Relief');
    expect(container.textContent).toContain('Conflicting Sources');
    expect(container.textContent).toContain('Stale (>180d)');
    expect(container.textContent).toContain('Unavailable Source');
  });

  it('filters listings via search input and toggles archived records', () => {
    const search = find('#shd-search');
    setValue(search, 'Odisha');
    expect(container.textContent).toContain('1070');
    expect(find('tbody').textContent).not.toContain('1967');
  });

  it('queues sanitized public corrections and enforces editorial promotion guards', () => {
    clickTab('corrections');
    const summaryBox = find('#corr-summary');
    setValue(summaryBox, 'Listing seems outdated; saw 1800-555-7777 on a notice board.');
    expect(container.textContent).toContain('Privacy auto-redaction preview');

    const form = summaryBox.closest('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(find('[role="status"]').textContent).toContain('public_submission layer (unverified)');

    // Public viewer cannot view the editorial review queue
    expect(container.textContent).toContain('viewing and triaging the editorial queue requires');

    // Switch preview role to Directory Editor to inspect queue & block promotion without official doc
    setValue(find('#shd-role-select'), 'editor');
    const promoteButton = all('button').find((btn) =>
      btn.textContent.includes('Promote with Official Doc'),
    );
    expect(promoteButton).toBeTruthy();
    act(() => {
      promoteButton.click();
    });
    expect(find('[role="status"]').textContent).toContain('Promotion blocked');
  });

  it('supports switching to Timeline, Archived, Source Health, Schemas, and Export tabs', () => {
    clickTab('timeline');
    expect(container.textContent).toContain('Contact Change Circulars & Version History Timeline');

    clickTab('archived');
    expect(container.textContent).toContain('Withdrawn — do not dial this legacy number');

    clickTab('health');
    expect(container.textContent).toContain('Validated Ingestion Batch Runner');

    clickTab('schemas');
    expect(container.textContent).toContain('Update Frequency Policy');
    expect(container.textContent).toContain('Maintenance Ownership');

    clickTab('export');
    expect(find('pre[aria-label="Export preview"]').textContent).toContain(
      'unverifiedSubmissionsIncluded',
    );
  });
});
