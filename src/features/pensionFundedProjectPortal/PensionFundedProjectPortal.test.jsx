// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import PensionFundedProjectPortal from './PensionFundedProjectPortal.jsx';
import { clearPortalState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  clearPortalState('workspace');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  clearPortalState('workspace');
  root = null;
  host = null;
});

function setNativeValue(element, value) {
  const proto =
    element.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : element.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor.set.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('PensionFundedProjectPortal UI (#5627)', () => {
  it('renders explorer, distinct fund stages, provenance, contradictions, and version history diff', async () => {
    await act(async () => {
      root.render(<PensionFundedProjectPortal />);
    });
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('Public Government Pension Funded Project Disclosure');
    expect(host.textContent).toContain('NOT proof of misuse');
    expect(host.textContent).toContain('Version History (1 archived revision');

    const vnsBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Varanasi Pensioner Geriatric Daycare'),
    );
    expect(vnsBtn).toBeTruthy();
    await act(async () => {
      vnsBtn.click();
    });
    expect(host.textContent).toContain('Open Contradictions');
  });

  it('switches to comparison table and source health ingestion validator tabs', async () => {
    await act(async () => {
      root.render(<PensionFundedProjectPortal />);
    });
    const compareTab = Array.from(host.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent.includes('Comparison Table'),
    );
    await act(async () => {
      compareTab.click();
    });
    expect(host.querySelector('table')).toBeTruthy();

    const healthTab = Array.from(host.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent.includes('Source Health & Ingestion'),
    );
    await act(async () => {
      healthTab.click();
    });
    const dryRunBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Validate batch (dry run)'),
    );
    await act(async () => {
      dryRunBtn.click();
    });
    expect(host.textContent).toContain('Dry-run summary:');
  });

  it('auto-redacts PII on correction submission and supports role-gated editorial triage', async () => {
    await act(async () => {
      root.render(<PensionFundedProjectPortal />);
    });
    const editorialTab = Array.from(host.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent.includes('Editorial Review & Corrections'),
    );
    await act(async () => {
      editorialTab.click();
    });

    const summaryArea = host.querySelector('#pfpp-corr-summary');
    await act(async () => {
      setNativeValue(summaryArea, 'Mismatch reported by contact@example.com for PPO-MH-123456');
    });
    const form = host.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('automatically redacted');

    const roleSelect = host.querySelector('#pfpp-role-select');
    await act(async () => {
      setNativeValue(roleSelect, 'reviewer');
    });
    expect(host.textContent).toContain('[REDACTED_EMAIL]');
    expect(host.textContent).toContain('[REDACTED_PPO]');
  });
});
