// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DistrictHealthReferralNetwork from './DistrictHealthReferralNetwork.jsx';
import { clearDirectoryState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  clearDirectoryState('test-ui');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  clearDirectoryState('test-ui');
  root = null;
  host = null;
});

function setControlValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function clickButtonByText(text) {
  const btn = Array.from(host.querySelectorAll('button')).find((b) =>
    b.textContent.includes(text),
  );
  expect(btn, `button "${text}"`).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('DistrictHealthReferralNetwork UI', () => {
  it('renders process-only non-triage guardrail, distinct provenance badges, and active conflicts', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <DistrictHealthReferralNetwork workspaceKey="test-ui" />
        </MemoryRouter>,
      );
    });

    expect(host.querySelector('h1')?.textContent).toContain(
      'District Government Health Programme Referral',
    );
    expect(host.textContent).toContain('Official Process Only');
    expect(host.textContent).toContain('Official Published Source');
    expect(host.textContent).toContain('Derived Analysis / Check');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      'Active Source Conflict Detected',
    );
  });

  it('filters referral routes by state and updates comparison table and timeline tabs', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <DistrictHealthReferralNetwork workspaceKey="test-ui" />
        </MemoryRouter>,
      );
    });

    const stateSelect = host.querySelector('#dhr-state');
    setControlValue(stateSelect, 'Karnataka');
    expect(host.textContent).toContain('NP-NCD Confirmation Pathway');
    expect(host.textContent).not.toContain('Maternal & Newborn Referral: Haveli');

    clickButtonByText('Compare & Diagnostics');
    expect(host.textContent).toContain('Diagnostic Service Comparison Table');

    clickButtonByText('Provenance & Timeline');
    expect(host.textContent).toContain('Source-Health Monitoring Report');
    expect(host.textContent).toContain('Missing Provenance');
  });

  it('auto-holds corrections with sensitive PHI patterns and allows reviewer triage actions', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <DistrictHealthReferralNetwork workspaceKey="test-ui" />
        </MemoryRouter>,
      );
    });

    clickButtonByText('Editorial Review & Corrections');
    setControlValue(host.querySelector('#dhr-corr-title'), 'Referral desk contact update');
    setControlValue(
      host.querySelector('#dhr-corr-summary'),
      'Caller 9876543210 shared chest pain complaint',
    );
    expect(host.textContent).toContain('Sensitive Pattern Detected');

    clickButtonByText('Submit to Review Queue');
    expect(host.querySelector('[role="status"]')?.textContent).toContain(
      'held for sensitive-disclosure review',
    );

    setControlValue(host.querySelector('#dhr-role-select'), 'reviewer');
    const verifyBtn = clickButtonByText('Verify for Update');
    expect(verifyBtn.disabled).toBe(false);
    expect(host.querySelector('[role="status"]')?.textContent).toContain('verified_for_update');
  });

  it('renders accessible exports and retention policy under Privacy & Export tab', () => {
    act(() => {
      root.render(
        <MemoryRouter>
          <DistrictHealthReferralNetwork workspaceKey="test-ui" />
        </MemoryRouter>,
      );
    });

    clickButtonByText('Privacy & Export');
    expect(host.textContent).toContain('Download Diagnostics CSV');
    expect(host.textContent).toContain('Download Directory JSON');
    expect(host.textContent).toContain('Privacy, Security & Retention Policy');
  });
});
