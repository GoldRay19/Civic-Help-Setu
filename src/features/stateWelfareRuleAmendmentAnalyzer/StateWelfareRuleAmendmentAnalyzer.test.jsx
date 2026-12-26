// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import StateWelfareRuleAmendmentAnalyzer from './StateWelfareRuleAmendmentAnalyzer.jsx';
import { createInitialAnalyzerDataset } from './dataset.js';
import { ROLES } from './privacy.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

function renderPage(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <StateWelfareRuleAmendmentAnalyzer initialDataset={createInitialAnalyzerDataset()} {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

function clickButtonByText(host, match) {
  const btn = Array.from(host.querySelectorAll('button')).find((b) =>
    b.textContent.toLowerCase().includes(match.toLowerCase()),
  );
  if (!btn) throw new Error(`Button not found: ${match}`);
  act(() => {
    btn.click();
  });
  return btn;
}

describe('StateWelfareRuleAmendmentAnalyzer UI (#5600)', () => {
  it('renders conflict, stale, and unavailable source states and supports low-bandwidth mode toggle', () => {
    const host = renderPage();
    expect(host.textContent).toContain('Conflicting Notices Detected');
    expect(host.textContent).toContain('Source Unavailable');
    expect(host.textContent).toContain('Stale Data (>180 days)');
    expect(host.querySelector('.swra-low-bandwidth')).toBeNull();

    clickButtonByText(host, 'Low-Bandwidth View: OFF');
    expect(host.querySelector('.swra-low-bandwidth')).not.toBeNull();
    expect(host.textContent).toContain('Compact Low-Bandwidth Digest');
  });

  it('switches to rule version comparison citing both rule versions and last-verified dates', () => {
    const host = renderPage();
    clickButtonByText(host, '2. Rule Version Diff');
    expect(host.textContent).toContain('Prior Version: v1.0.0 (2024)');
    expect(host.textContent).toContain('Amended Version: v2.0.0 (2026)');
    expect(host.textContent).toContain('GR-SGY-2024/CR-41/SJSA');
    expect(host.textContent).toContain('GR-SGY-2026/CR-118/SJSA');
    expect(host.textContent).toContain('Immutable Rule Change History');
  });

  it('evaluates applicant transition, effective-date logic, and cross-state jurisdiction boundary', () => {
    const host = renderPage();
    clickButtonByText(host, '3. Applicant Transition');
    expect(host.textContent).toContain('ON_OR_BEFORE_CUTOFF');
    expect(host.textContent).toContain('Processed Under Prior Rules');

    const stateSelect = host.querySelector('#swra-trans-state');
    act(() => {
      stateSelect.value = 'DL';
      stateSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Outside Scheme / Amendment Jurisdiction Boundary');
  });

  it('redacts sensitive identifiers in community submissions without mutating official records', () => {
    const host = renderPage({ defaultRole: ROLES.EDITOR });
    clickButtonByText(host, '5. Editorial & Community');

    const textarea = host.querySelector('#swra-comm-summary');
    const form = textarea.closest('form');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(textarea, 'Smt. Meena Devi 9876543210 reported notice update at district desk.');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(host.textContent).toContain('Sensitive identifiers automatically redacted');
    expect(host.textContent).not.toContain('9876543210');
    expect(host.textContent).not.toContain('Meena Devi');
  });

  it('displays source health table and runs ingestion adapter demo for Editor role', () => {
    const host = renderPage({ defaultRole: ROLES.EDITOR });
    clickButtonByText(host, '4. Source Health & Ingestion');
    expect(host.textContent).toContain('UP-WCD-NPCI-ANNEX-2026-19');

    clickButtonByText(host, 'Run Sample Gazette & Portal Rule Ingestion');
    expect(host.textContent).toContain('Accepted 2 record(s)');
    expect(host.textContent).toContain('rejected 1 invalid record(s)');
  });
});
