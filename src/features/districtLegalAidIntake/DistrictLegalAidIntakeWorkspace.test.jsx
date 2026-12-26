// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import DistrictLegalAidIntakeWorkspace from './DistrictLegalAidIntakeWorkspace.jsx';
import route from '../../learn/routes/district-legal-aid-intake-workspace.js';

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
    find(`#dlai-tab-${tabId}`).click();
  });
}

function renderWorkspace(props = {}) {
  if (root) act(() => root.unmount());
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <DistrictLegalAidIntakeWorkspace {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('DistrictLegalAidIntakeWorkspace interactive flows (#5449)', () => {
  it('loads via auto-discovered route and supports keyboard tab navigation', async () => {
    const { default: Loaded } = await route[0].load();
    root = createRoot(container);
    act(() => {
      root.render(
        <MemoryRouter>
          <Loaded />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Non-determination notice');
    expect(container.textContent).toContain('Privacy & safety reminder');

    const firstTab = find('#dlai-tab-process');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#dlai-tab-sources').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#dlai-tab-sources').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(find('#dlai-tab-export').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#dlai-tab-export').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(find('#dlai-tab-process').getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdiction, displays source flags, and handles empty filter states', () => {
    renderWorkspace();
    const jurSelect = find('#dlai-jurisdiction-select');
    setValue(jurSelect, 'kl');
    expect(container.textContent).toContain('Kerala (KeLSA)');

    clickTab('sources');
    expect(container.textContent).toContain('Unavailable');
    expect(container.textContent).toContain('https://kerala.nalsa.gov.in/contact-us/');

    setValue(find('#dlai-source-search'), 'no-matching-source-xyz');
    expect(container.textContent).toContain('No source records match your current search or filter.');
    act(() => {
      find('.dlai-empty button').click();
    });
    expect(container.textContent).toContain('KeLSA');
  });

  it('redacts sensitive inputs, warns on non-neutral wording, and separates official vs observation vs private notes', () => {
    renderWorkspace();
    clickTab('continuity');

    expect(container.textContent).toContain('Official Record / Cited Data');
    expect(container.textContent).toContain('Resident Observation');
    expect(container.textContent).toContain('Private Note · Local Only');

    const obsInput = find('#dlai-obs-input');
    setValue(obsInput, 'The officer was corrupt officer; call 9876543210 or otp 556677');
    expect(container.textContent).toContain('Sensitive identifier detected');
    expect(container.textContent).toContain('Neutral wording reminder');

    act(() => {
      obsInput.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).not.toContain('9876543210');
    expect(container.textContent).not.toContain('556677');
    expect(container.textContent).toContain('[REDACTED-OTP]');

    clickTab('export');
    const preview = find('#dlai-export-preview');
    expect(preview.value).toContain('Masked by default');
    expect(preview.value).not.toContain('0482');
    expect(preview.value).toContain('Excluded by default');
  });

  it('renders loading, empty, error, and unavailable-source states cleanly', () => {
    renderWorkspace({ initialStatus: 'loading' });
    expect(find('[role="status"][aria-busy="true"]')).toBeTruthy();
    expect(container.textContent).toContain('Loading legal aid intake guidance');

    renderWorkspace({ initialCases: [], storageKey: 'empty-test' });
    expect(container.textContent).toContain('No intake records yet');
    act(() => {
      all('.dlai-empty button')[0].click();
    });
    expect(container.textContent).toContain('New Legal Aid Intake Readiness Draft');

    renderWorkspace({ initialError: 'Simulated fetch failure', storageKey: 'error-test' });
    expect(find('[role="alert"]').textContent).toContain('Simulated fetch failure');

    renderWorkspace({ storageKey: 'unavail-test' });
    const simButton = all('.dlai-toolbar-actions button').find((b) =>
      b.textContent.includes('Simulate unavailable source'),
    );
    act(() => {
      simButton.click();
    });
    expect(container.textContent).toContain('Unavailable-source mode active');
  });
});
