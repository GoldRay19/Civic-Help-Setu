// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import Dashboard from './Dashboard.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

async function mountDashboard(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Dashboard disablePersistence {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

function setControlValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickButtonByText(rootEl, pattern) {
  const buttons = [...rootEl.querySelectorAll('button')];
  const btn = buttons.find((b) => pattern.test(b.textContent || ''));
  if (!btn) throw new Error(`Button matching ${pattern} not found`);
  act(() => {
    btn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  return btn;
}

describe('Water Interruption & Ward Restoration Dashboard UI (#5452)', () => {
  it('supports loading, error (with retry), and empty filter states', async () => {
    await mountDashboard({ initialStatus: 'loading' });
    const status = container.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-busy')).toBe('true');
    expect(container.textContent).toContain('Loading water interruption notices');

    act(() => root.unmount());
    container.remove();

    await mountDashboard({
      initialStatus: 'error',
      initialError: 'Sample network failure',
    });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Sample network failure');
    clickButtonByText(container, /Retry loading sample workspace/i);
    expect(container.querySelector('[role="tablist"]')).toBeTruthy();

    const search = container.querySelector('#wird-search');
    await act(async () => setControlValue(search, 'zzzz-no-match-999'));
    expect(container.textContent).toContain('No interruption notices match your filters');
    clickButtonByText(container, /Clear filters/i);
    expect(container.textContent).toContain('Showing 4 of 4 records');
  });

  it('supports keyboard navigation across accessible tabs and displays strict evidence lanes', async () => {
    await mountDashboard();
    const firstTab = container.querySelector('#wird-tab-notices');
    firstTab.focus();
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#wird-tab-lanes')?.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Lane 1 · Official / Template');
    expect(container.textContent).toContain('Lane 2 · Unverified observation');
    expect(container.textContent).toContain('Lane 3 · Private local note');

    const secondTab = container.querySelector('#wird-tab-lanes');
    act(() => {
      secondTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(container.querySelector('#wird-tab-checklist')?.getAttribute('aria-selected')).toBe('true');
  });

  it('records valid stage transition and updates status history', async () => {
    await mountDashboard();
    const reason = container.querySelector('#wird-transition-reason');
    await act(async () => setControlValue(reason, 'Confirmed flushing update on official portal.'));
    clickButtonByText(container, /Record stage transition/i);
    expect(container.textContent).toContain('Confirmed flushing update on official portal.');
    expect(container.textContent).toContain('Partial restoration');
  });

  it('blocks PII/credentials in observation and note forms while accepting safe entries', async () => {
    await mountDashboard();
    clickButtonByText(container, /2\. Official vs Observations vs Notes/i);

    const obsSummary = container.querySelector('#wird-obs-summary');
    await act(async () => setControlValue(obsSummary, 'My OTP is 998877 and water stopped.'));
    clickButtonByText(container, /Add unverified observation/i);
    expect(container.textContent).toContain('blocked for privacy');

    const noteInput = container.querySelector('#wird-private-note');
    await act(async () => setControlValue(noteInput, 'Remember Aadhaar 1234 5678 9012'));
    clickButtonByText(container, /Save private note/i);
    expect([...container.querySelectorAll('[role="alert"]')].some((el) => el.textContent.includes('blocked for privacy'))).toBe(true);

    await act(async () => setControlValue(obsSummary, 'Low pressure observed during morning slot.'));
    clickButtonByText(container, /Add unverified observation/i);
    expect(container.textContent).toContain('Low pressure observed during morning slot.');
  });

  it('creates local correction drafts, advances draft status, and toggles checklist', async () => {
    await mountDashboard();
    clickButtonByText(container, /4\. Checklist, Corrections & Export/i);

    const checkbox = container.querySelector('.wird-check-item input[type="checkbox"]');
    act(() => {
      checkbox.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(container.textContent).toContain('1/7 (14%)');

    const summary = container.querySelector('#wird-corr-summary');
    await act(async () => setControlValue(summary, 'Official verification date is older than 90 days on this template.'));
    clickButtonByText(container, /Create local correction draft/i);
    expect(container.textContent).toContain('Official verification date is older than 90 days on this template.');
    expect(container.textContent).toContain('Local draft only');

    clickButtonByText(container, /Mark as Ready for official portal/i);
    expect(container.textContent).toContain('Ready for official portal');
  });
});
