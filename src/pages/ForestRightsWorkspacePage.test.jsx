// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import ForestRightsWorkspacePage from './ForestRightsWorkspacePage';
import { ForestRightsWorkspaceStore } from '../services/forestRightsWorkspaceService';
import { ROUTE_PATTERNS } from '../utils/diagnostics';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function renderWorkspace(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new ForestRightsWorkspaceStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<ForestRightsWorkspacePage store={store} storage={storage} {...props} />);
  });
  return { store, storage };
}

function setFieldValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor.set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

describe('ForestRightsWorkspacePage integration (#3782)', () => {
  it('registers all FRA workspace routes in ROUTE_PATTERNS', () => {
    expect(ROUTE_PATTERNS).toContain('/forest-rights-workspace');
    expect(ROUTE_PATTERNS).toContain('/fra-claim-workspace');
    expect(ROUTE_PATTERNS).toContain('/gram-sabha-resolution-workspace');
  });

  it('distinguishes educational guidance from official submission, enforces privacy banner, and renders state-language hooks', () => {
    renderWorkspace({ initialState: 'Odisha' });

    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelector('[data-testid="educational-distinction-badge"]').textContent).toContain(
      'Not Official Claim Submission'
    );
    expect(host.textContent).toContain('Privacy Guardrail:');
    expect(host.textContent).toContain('Gram Sabha & Forest Rights Committee (FRC)');
    expect(host.textContent).toContain('Sub-Divisional Level Committee (SDLC)');
    expect(host.textContent).toContain('District Level Committee (DLC)');

    const hookCard = host.querySelector('[data-testid="state-language-hook"]');
    expect(hookCard.textContent).toContain('Palli Sabha');

    const stateSelect = host.querySelector('select[aria-label="State / UT Hook"]');
    act(() => {
      setFieldValue(stateSelect, 'Assam');
    });
    expect(hookCard.textContent).toContain('INCOMPLETE');
  });

  it('supports distinct IFR/CR/CFR evidence checklists, incomplete evidence states, and role-based access enforcement', () => {
    renderWorkspace({ initialRole: 'COMMUNITY_MEMBER' });

    act(() => {
      host.querySelector('#fra-tab-checklists').click();
    });

    const readiness = host.querySelector('[data-testid="evidence-completeness-card"]');
    expect(readiness.textContent).toContain('EMPTY');

    // Check 1 item -> INCOMPLETE_EVIDENCE
    const checkboxes = host.querySelectorAll('[data-testid="evidence-checklist-items"] input[type="checkbox"]');
    act(() => {
      checkboxes[0].click();
    });
    expect(readiness.textContent).toContain('INCOMPLETE_EVIDENCE');

    // Check remaining mandatory items -> PREPARATION_COMPLETE
    act(() => {
      for (let i = 1; i < checkboxes.length; i += 1) {
        checkboxes[i].click();
      }
    });
    expect(readiness.textContent).toContain('PREPARATION_COMPLETE');

    // Switch role to PUBLIC_VISITOR -> editing checklist is denied
    const roleSelect = host.querySelector('select[aria-label="Active Workspace Role"]');
    act(() => {
      setFieldValue(roleSelect, 'PUBLIC_VISITOR');
    });
    act(() => {
      host.querySelectorAll('[data-testid="evidence-checklist-items"] input[type="checkbox"]')[0].click();
    });
    expect(host.textContent).toContain('Access denied for PUBLIC_VISITOR');
  });

  it('supports minutes/resolutions, non-publication by default, manual tracker, consent, offline redacted export, and glossary', () => {
    const store = new ForestRightsWorkspaceStore();
    renderWorkspace({ store, initialRole: 'FRC_SECRETARY', initialOnline: false });

    expect(host.textContent).toContain('Offline Mode:');

    // Switch to Minutes & Resolutions tab and create a draft with private claimant & map info
    act(() => {
      host.querySelector('#fra-tab-templates').click();
    });
    act(() => {
      setFieldValue(host.querySelector('input[placeholder="e.g. GS-HAMLET-04"]'), 'GS-HAMLET-07');
      setFieldValue(
        host.querySelector('input[placeholder="Kept private locally and redacted in exports"]'),
        'Ramesh Majhi'
      );
      setFieldValue(
        host.querySelector('input[placeholder="Kept private locally and redacted in exports"]:nth-of-type(1)') ||
          host.querySelectorAll('input[placeholder="Kept private locally and redacted in exports"]')[1],
        '21.4567, 84.1234 Compartment-9'
      );
      setFieldValue(
        host.querySelector('textarea'),
        'Quorum verified and CFR draft reviewed.'
      );
    });
    act(() => {
      host.querySelector('#fra-panel-templates form button[type="submit"]').click();
    });

    const minutesList = host.querySelector('[data-testid="minutes-list"]');
    expect(minutesList.textContent).toContain('DRAFT_LOCAL');
    expect(minutesList.textContent).toContain('Published: false');

    // Switch to PUBLIC_VISITOR -> private draft must NOT be visible
    const roleSelect = host.querySelector('select[aria-label="Active Workspace Role"]');
    act(() => {
      setFieldValue(roleSelect, 'PUBLIC_VISITOR');
    });
    expect(host.querySelector('[data-testid="minutes-list"]').textContent).not.toContain('Quorum verified');

    // Switch to Tracker tab as PUBLIC_VISITOR -> restricted
    act(() => {
      host.querySelector('#fra-tab-tracker').click();
    });
    expect(host.querySelector('[data-testid="tracker-restricted-banner"]')).not.toBeNull();

    // Switch to GRAM_SABHA_COORDINATOR -> log objection & export redacted Markdown
    act(() => {
      setFieldValue(roleSelect, 'GRAM_SABHA_COORDINATOR');
    });
    act(() => {
      setFieldValue(host.querySelector('#fra-panel-tracker textarea'), 'Boundary clarification needed');
    });
    act(() => {
      host.querySelector('#fra-panel-tracker form button[type="submit"]').click();
    });
    expect(host.querySelector('[data-testid="objections-list"]').textContent).toContain('Boundary clarification needed');

    // Export redacted Markdown & search glossary
    act(() => {
      host.querySelector('#fra-tab-glossary').click();
    });
    act(() => {
      host.querySelector('[data-testid="export-controls-card"] button.fra-btn-primary').click();
    });
    const exportPreview = host.querySelector('[data-testid="export-preview"]').textContent;
    expect(exportPreview).toContain('[REDACTED-CLAIMANT-NAME]');
    expect(exportPreview).toContain('[REDACTED-MAP-COORDINATES]');
    expect(exportPreview).not.toContain('Ramesh Majhi');

    act(() => {
      setFieldValue(host.querySelector('input[aria-label="Search FRA Glossary"]'), 'CFRMC');
    });
    expect(host.querySelector('[data-testid="glossary-list"]').textContent).toContain('Section 5');
  });

  it('supports multilingual switching and keyboard tab navigation', () => {
    renderWorkspace();

    const langSelect = host.querySelector('select[aria-label="Interface Language"]');
    act(() => {
      setFieldValue(langSelect, 'hi');
    });
    expect(host.querySelector('h1').textContent).toContain('वन अधिकार अधिनियम');

    const firstTab = host.querySelector('#fra-tab-stages');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#fra-tab-checklists').getAttribute('aria-selected')).toBe('true');
  });
});
