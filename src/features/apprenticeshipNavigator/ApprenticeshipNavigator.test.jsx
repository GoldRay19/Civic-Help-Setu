// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/apprenticeship-contract-stipend-grievance-navigator.js';
import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';
import { clearNavigatorState } from './storage.js';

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
  clearNavigatorState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/apprenticeship-contract-stipend-grievance-navigator']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await waitFor(() => {
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearNavigatorState('workspace');
  localStorage.clear();
});

describe('ApprenticeshipNavigator UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('apprenticeship-contract-stipend-grievance-navigator');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Not Every Workplace Trainee Is Legally an Apprentice');
    expect(host.textContent).toContain('15100 (NALSA Free Legal Aid Helpline)');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.rel).toContain('noreferrer');
      const hostname = link.hostname.toLowerCase();
      const allowed = ALLOWED_AUTHORITY_HOSTS.some(
        (h) => hostname === h || hostname.endsWith(`.${h}`),
      );
      expect(allowed).toBe(true);
    });

    expect(all('input,select,textarea').every((el) => el.labels && el.labels.length > 0)).toBe(
      true,
    );
    expect(localStorage.length).toBe(0);
  });

  it('distinguishes apprentices from regular employees and unregistered trainees without implying every trainee is an apprentice', () => {
    expect(host.textContent).toContain('Regular Employee / Contract Worker');
    expect(host.textContent).toContain('Company Trainee / Unregistered Intern / Probationer');

    setField(host.querySelector('#acn-status-portal'), 'unregistered_written_offer');
    setField(host.querySelector('#acn-status-role'), 'apprentice_designated_optional');
    setField(host.querySelector('#acn-status-training'), 'production_work_no_curriculum');
    expect(host.textContent).toContain('NOT Automatically an Apprentice');
    expect(host.textContent).toContain('Critical Mismatch');

    setField(host.querySelector('#acn-jurisdiction-select'), 'other_state_ut');
    expect(host.textContent).toContain('never substitute another state');
  });

  it('links to official portals and G.S.R. 610(E) current rules and flags stipend/hours discrepancies', () => {
    clickButton('2. Official Portals, Stipend & Training Rules');
    expect(host.innerHTML).toContain('https://www.apprenticeshipindia.gov.in/');
    expect(host.innerHTML).toContain('https://nats.education.gov.in/');
    expect(host.textContent).toContain('₹12,300');

    setField(host.querySelector('#acn-filter-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('DEMO-NAPS-2026-041');

    setField(host.querySelector('#acn-chk-tier'), 'iti_certificate');
    setField(host.querySelector('#acn-chk-stipend'), '6500');
    setField(host.querySelector('#acn-chk-payday'), 'after_10');
    setField(host.querySelector('#acn-chk-leave-deduct'), 'yes');
    setField(host.querySelector('#acn-chk-hours'), '54');
    expect(host.textContent).toContain('Flagged 4 potential contract/stipend/training discrepancy item(s)');
  });

  it('tracks discrepancy checklist, filters escalation contacts, blocks unsafe claims/PII, and builds brief', () => {
    clickButton('3. Discrepancy Checklist & Escalation Contacts');
    const checkboxes = all('#acn-panel-checklist_escalation input[type="checkbox"]');
    expect(checkboxes.length).toBe(14);
    act(() => {
      checkboxes[0].click();
      checkboxes[3].click();
    });
    expect(host.textContent).toContain('(2/14 · 14%)');
    expect(localStorage.length).toBe(1);

    setField(host.querySelector('#acn-esc-category'), 'non_apprentice_labour');
    expect(host.textContent).toContain('SAMADHAN Portal');

    clickButton('Use Checked References in Brief Builder');
    setField(host.querySelector('#acn-draft-context'), 'Electrician Apprentice, Pune Unit');
    act(() => {
      host.querySelector('#acn-ground-stipend_below_minimum_floor').click();
    });

    // Block blanket trainee assumption
    setField(
      host.querySelector('#acn-draft-summary'),
      'All workplace trainees are legally an apprentice automatically under the Act.',
    );
    clickButton('Generate Grievance Brief');
    expect(host.textContent).toContain('Do not assert that every workplace trainee');

    // Block PII
    setField(
      host.querySelector('#acn-draft-summary'),
      'My approved contract stipend is delayed; contact me at 9876543210.',
    );
    clickButton('Generate Grievance Brief');
    expect(host.textContent).toContain('phone');

    // Succeed with factual summary
    setField(
      host.querySelector('#acn-draft-summary'),
      'Approved NAPS contract lists ITI electrician tier, attendance approved, but paid ₹7,000 past the 10th.',
    );
    clickButton('Generate Grievance Brief');

    const pre = host.querySelector('.acn-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain(
      'APPRENTICESHIP CONTRACT, STIPEND & TRAINING GRIEVANCE PREPARATION BRIEF',
    );
    expect(pre.textContent).toContain('G.S.R. 610(E)');

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('supports keyboard ArrowRight / ArrowLeft / Home / End navigation across tabs', () => {
    const tab1 = host.querySelector('#acn-tab-status_distinction');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#acn-tab-portals_rules').getAttribute('aria-selected')).toBe('true');
    act(() => {
      host
        .querySelector('#acn-tab-portals_rules')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#acn-tab-brief_builder').getAttribute('aria-selected')).toBe('true');
    act(() => {
      host
        .querySelector('#acn-tab-brief_builder')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#acn-tab-status_distinction').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
