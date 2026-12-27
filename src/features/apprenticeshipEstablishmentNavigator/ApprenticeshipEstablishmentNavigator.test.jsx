// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ApprenticeshipEstablishmentNavigator from './ApprenticeshipEstablishmentNavigator.jsx';
import { buildDefaultCatalog } from './catalog.js';
import { clearNavigatorState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (sel) => container.querySelector(sel);
const all = (sel) => [...container.querySelectorAll(sel)];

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

function click(el) {
  act(() => {
    el.click();
  });
}

function keyDown(el, key) {
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<ApprenticeshipEstablishmentNavigator {...props} />);
  });
  await flushPromises();
}

beforeEach(() => {
  window.localStorage.clear();
  clearNavigatorState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('ApprenticeshipEstablishmentNavigator integration tests (#6217)', () => {
  it('supports primary discovery, jurisdiction & pathway switching, keyboard tabs, checklists, privacy-safe log, and multilingual UI', async () => {
    await mount({ referenceDate: '2026-12-26' });

    expect(find('h1').textContent).toMatch(/Apprenticeship Establishment Compliance/i);
    expect(find('[data-testid="aen-stale-banner"]')).not.toBeNull();
    expect(find('[data-testid="aen-conflict-banner"]')).not.toBeNull();

    // Switch jurisdiction to Maharashtra and verify DVET grievance route updates.
    setValue(find('#aen-jurisdiction'), 'MH');
    expect(container.textContent).toMatch(/DVET Maharashtra/i);
    const grievanceLink = all('a').find((a) => /Open official grievance route/i.test(a.textContent));
    expect(grievanceLink.getAttribute('href')).toBe('https://grievanceredressal.dvet.gov.in/');

    // Filter pathway to Graduate -> NATS 2.0 shown.
    setValue(find('#aen-pathway'), 'graduate');
    expect(container.textContent).toMatch(/NATS 2\.0/i);

    // Keyboard navigation from Overview -> Rules & Circulars
    const overviewTab = find('#aen-tab-overview');
    overviewTab.focus();
    keyDown(overviewTab, 'ArrowRight');
    const rulesTab = find('#aen-tab-rules');
    expect(rulesTab.getAttribute('aria-selected')).toBe('true');

    // Switch through lifecycle scenarios
    const transferBtn = all('button').find((b) => /Training Transfer/i.test(b.textContent));
    click(transferBtn);
    expect(find('[data-testid="aen-scenario-card"]').textContent).toMatch(/novation\/transfer/i);
    const delayedBtn = all('button').find((b) => /Delayed Certification/i.test(b.textContent));
    click(delayedBtn);
    expect(find('[data-testid="aen-scenario-card"]').textContent).toMatch(/CPGRAMS/i);

    // Empty search state + reset recovery
    setValue(find('#aen-search'), 'zzzz-no-match');
    expect(find('[data-testid="aen-empty-results"]')).not.toBeNull();
    const resetBtn = all('button').find((b) => /Reset filters/i.test(b.textContent));
    click(resetBtn);
    expect(find('[data-testid="aen-empty-results"]')).toBeNull();

    // Apprentice milestones tab
    click(find('#aen-tab-milestones'));
    const firstMsCheckbox = find('#aen-ms-ms-c1');
    click(firstMsCheckbox);
    expect(find('#aen-panel-milestones [role="progressbar"]').getAttribute('aria-valuenow')).not.toBe('0');

    // Employer compliance tab
    click(find('#aen-tab-employer'));
    const firstEmpCheckbox = find('#aen-emp-emp-1');
    click(firstEmpCheckbox);
    expect(find('#aen-panel-employer [role="progressbar"]').getAttribute('aria-valuenow')).not.toBe('0');

    // Local acknowledgement log tab + privacy guardrail
    click(find('#aen-tab-log'));
    setValue(find('#aen-entry-label'), 'Contract signed');
    setValue(find('#aen-entry-ref'), '1234 5678 9012');
    act(() => {
      find('.aen-log-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(find('[data-testid="aen-form-errors"]').textContent).toMatch(/Aadhaar/i);

    // Save valid masked reference
    setValue(find('#aen-entry-ref'), 'ACK-****-42');
    act(() => {
      find('.aen-log-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('ACK-****-42');

    // Export sanitized JSON
    const exportBtn = all('button').find((b) => /Export sanitized JSON/i.test(b.textContent));
    click(exportBtn);
    expect(find('textarea[aria-label="Sanitized JSON export"]').value).toContain('ACK-****-42');

    // Clear all local data
    const clearBtn = all('button').find((b) => /Clear all local data/i.test(b.textContent));
    click(clearBtn);
    expect(find('[data-testid="aen-empty-log"]')).not.toBeNull();

    // Multilingual UI switch to Hindi preserves English authoritative label note
    setValue(find('#aen-language'), 'hi');
    expect(find('h1').textContent).toContain('शिक्षुता');
    expect(container.textContent).toContain('अंग्रेज़ी में दिखाए गए हैं');
  });

  it('recovers from failed source retrieval and displays updated/superseded records after retry', async () => {
    let attempt = 0;
    const loader = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error('Network offline / official feed unavailable');
      }
      const catalog = buildDefaultCatalog();
      return {
        ...catalog,
        authoritativeRecords: catalog.authoritativeRecords.map((rec) =>
          rec.id === 'src-stale-state-advisory-note'
            ? {
                ...rec,
                title: 'Updated Maharashtra Regional Circular (Corrected)',
                lastVerifiedDate: '2026-12-26',
                status: 'current',
                changeNote: 'Corrected and re-verified on 2026-12-26.',
              }
            : rec,
        ),
      };
    });

    await mount({ catalogLoader: loader, referenceDate: '2026-12-26' });
    expect(find('[data-testid="aen-error-state"]')).not.toBeNull();

    const retryBtn = all('button').find((b) => /Retry loading/i.test(b.textContent));
    click(retryBtn);
    await flushPromises();
    expect(find('[data-testid="aen-error-state"]')).toBeNull();

    click(find('#aen-tab-rules'));
    setValue(find('#aen-jurisdiction'), 'MH');
    expect(container.textContent).toContain('Updated Maharashtra Regional Circular (Corrected)');
    expect(container.textContent).toContain('Historical Trade Stipend Circular Reference (Superseded)');
  });
});
