// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/family-maintenance-application-route-explainer.js';
import { clearExplainerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function all(selector) {
  return [...host.querySelectorAll(selector)];
}

function clickButton(labelIncludes) {
  const btn = all('button').find((el) => el.textContent.includes(labelIncludes));
  expect(btn).toBeTruthy();
  act(() => {
    btn.click();
  });
}

function setField(element, value) {
  const proto =
    element.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : element.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
    element.dispatchEvent(
      new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }),
    );
    element.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

beforeEach(async () => {
  clearExplainerState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/family-maintenance-application-route-explainer']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await waitFor(() => {
    expect(
      screen.getByRole('heading', {
        name: /Family Maintenance Application Route and Document Preparation Explainer/i,
      }),
    ).toBeTruthy();
  });
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (host) host.remove();
  vi.restoreAllMocks();
});

describe('FamilyMaintenanceExplainer UI (#3303)', () => {
  it('auto-discovers route via LearnRoutes without writing to localStorage on initial mount', () => {
    expect(route[0].path).toBe('family-maintenance-application-route-explainer');
    expect(localStorage.length).toBe(0);
    expect(host.textContent).toContain('SAFETY NOTICE: COERCION, THREATS, OR URGENT PROTECTION NEEDS');
    expect(host.textContent).toContain('NO AMOUNT OR OUTCOME PREDICTION');
    expect(host.textContent).toContain('112');
    expect(host.textContent).toContain('181');
    expect(host.textContent).toContain('1098');
    expect(host.textContent).toContain('14567');
    expect(host.textContent).toContain('15100');
  });

  it('distinguishes statutory routes, forum jurisdictions, and safety alerts interactively', () => {
    setField(host.querySelector('#fmre-claimant-role'), 'parent_senior');
    setField(host.querySelector('#fmre-case-posture'), 'property_transfer_neglect');
    setField(host.querySelector('#fmre-coercion-risk'), 'immediate_danger_or_eviction');

    expect(host.textContent).toContain('Priority Safety Notice:');
    expect(host.textContent).toContain('Maintenance Tribunal');
    expect(host.textContent).toContain('MWPSC Act Section 12 election rule');

    setField(host.querySelector('#fmre-claimant-role'), 'spouse_husband');
    setField(host.querySelector('#fmre-personal-law'), 'hindu_buddhist_sikh_jain');
    setField(host.querySelector('#fmre-case-posture'), 'ancillary_matrimonial');
    expect(host.textContent).toContain('Hindu Marriage Act, 1955');
    expect(host.textContent).toContain('BNSS Section 144 covers wives, children, and parents—not husbands');

    setField(host.querySelector('#fmre-forum-search'), 'SDM');
    expect(host.textContent).toContain('Maintenance Tribunal (SDO / SDM)');
    expect(host.textContent).not.toContain('District Court / Competent Civil Court');
  });

  it('explains documents to ask about and non-prediction factors without any amount calculator', () => {
    clickButton('2. Documents to Ask About & Limits');
    expect(host.textContent).toContain('Rajnesh v. Neha');
    expect(host.textContent).toContain('Why Maintenance Amounts & Outcomes Are Not Predicted Here');
    expect(all('#fmre-panel-documents_boundaries input[type="number"]')).toHaveLength(0);
  });

  it('persists checklist locally on user action, enforces PII/prediction guards, exports files, and clears safely', () => {
    const blobs = [];
    const NativeURL = URL;
    class FakeURL extends NativeURL {
      static createObjectURL(blob) {
        blobs.push(blob);
        return 'blob:fmre-test';
      }
      static revokeObjectURL() {}
    }
    vi.stubGlobal('URL', FakeURL);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    clickButton('3. Neutral Checklist & Question Sheet');
    const checkboxes = all('#fmre-panel-checklist_sheet input[type="checkbox"]');
    expect(checkboxes).toHaveLength(12);
    act(() => {
      checkboxes[0].click();
      checkboxes[2].click();
    });
    expect(host.textContent).toContain('(2/12 · 17%)');
    expect(localStorage.length).toBe(1);

    setField(host.querySelector('#fmre-draft-district'), 'Pune District, Maharashtra');
    setField(
      host.querySelector('#fmre-draft-facts'),
      'Guaranteed ₹25,000 maintenance every month.',
    );
    clickButton('Generate Question Sheet');
    expect(host.textContent).toContain('Do not state predicted rupee amounts');

    setField(
      host.querySelector('#fmre-draft-facts'),
      'Contact citizen@example.org for copy.',
    );
    clickButton('Generate Question Sheet');
    expect(host.textContent).toContain('Email address');

    setField(
      host.querySelector('#fmre-draft-facts'),
      'Separated since 2025; caring for one minor child; no prior case.',
    );
    setField(
      host.querySelector('#fmre-draft-questions'),
      'Does a notified Family Court hear BNSS Sec. 144 here?',
    );
    clickButton('Generate Question Sheet');

    const pre = host.querySelector('.fmre-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain(
      'FAMILY MAINTENANCE LEGAL-AID CONSULTATION & DOCUMENT INQUIRY SHEET',
    );
    expect(pre.textContent).toContain('Pune District, Maharashtra');

    clickButton('Export Checklist & Links (CSV)');
    clickButton('Download Question Sheet (TXT)');
    expect(blobs.length).toBe(2);

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('filters verified official legal-aid links and supports keyboard tab navigation', () => {
    clickButton('4. Official Legal-Aid & Statute Links');
    setField(host.querySelector('#fmre-res-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo]');
    expect(host.textContent).toContain('NALSA — Free Legal Aid');

    const portalLinks = all('#fmre-panel-legal_aid_links a[target="_blank"]');
    expect(portalLinks.length).toBeGreaterThanOrEqual(10);
    portalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.hostname).toMatch(/(?:\.(?:gov|nic)\.in|^www\.tele-law\.in)$/);
    });

    setField(host.querySelector('#fmre-res-provenance'), 'illustrative_demo');
    expect(host.textContent).toContain('[Illustrative Demo]');

    const firstTab = host.querySelector('#fmre-tab-routes_jurisdiction');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#fmre-tab-documents_boundaries').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#fmre-tab-documents_boundaries')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#fmre-tab-legal_aid_links').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#fmre-tab-legal_aid_links')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#fmre-tab-routes_jurisdiction').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
