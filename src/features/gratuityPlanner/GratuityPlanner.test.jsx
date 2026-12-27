// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/gratuity-eligibility-calculation-complaint-planner.js';
import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';
import { clearPlannerState } from './storage.js';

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
  clearPlannerState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/gratuity-eligibility-calculation-complaint-planner']}>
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
  clearPlannerState('workspace');
  localStorage.clear();
});

describe('GratuityPlanner UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('gratuity-eligibility-calculation-complaint-planner');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('INDICATIVE ESTIMATE');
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

  it('explains current service-period and wage-input law and filters official portals vs illustrative demos', () => {
    expect(host.textContent).toContain('4 years + 240 days');
    expect(host.textContent).toContain('190 days');
    expect(host.textContent).toContain('50% Allowance Exclusion Cap');
    expect(host.textContent).toContain('Fixed-Term Employees (FTE — 1 Year Pro-Rata Rule)');

    setField(host.querySelector('#grp-filter-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo] 18-Month Fixed-Term Employee');

    setField(host.querySelector('#grp-jurisdiction-select'), 'other_state_ut');
    expect(host.textContent).toContain("never substitute another state's portal");
  });

  it('shows indicative calculation only when supported and routes unsupported/disputed cases to Competent Authority and legal aid', () => {
    clickButton('2. Eligibility & Indicative Calculator');

    // Default supported scenario: 5 yrs 7 mos (=6 counted yrs), Basic+DA 30000, Excluded 20000 -> (30000 * 15 * 6) / 26 = 103846
    expect(host.textContent).toContain('INDICATIVE ESTIMATE ONLY');
    expect(host.textContent).toContain('₹1,03,846');

    // Unsupported wage structure (piece-rated) must hide calculation and direct to SAMADHAN / NALSA
    setField(host.querySelector('#grp-calc-wage-structure'), 'piece_rated');
    expect(host.textContent).toContain('CALCULATION WITHHELD');
    expect(host.textContent).not.toContain('₹1,03,846');
    expect(host.innerHTML).toContain('https://samadhan.labour.gov.in/');
    expect(host.innerHTML).toContain('https://nalsa.gov.in/');

    // Restore monthly rated and trigger misconduct forfeiture allegation
    setField(host.querySelector('#grp-calc-wage-structure'), 'monthly_rated_standard');
    setField(host.querySelector('#grp-calc-separation-reason'), 'misconduct_forfeiture_alleged');
    expect(host.textContent).toContain('CALCULATION WITHHELD');
    expect(host.textContent).toContain('Section 53(6)');
  });

  it('provides statutory forms, timeline helper, 14-item checklist, blocks unsafe claims/PII, and generates brief', () => {
    clickButton('3. Forms, Authorities & Deadline Checklist');
    expect(host.textContent).toContain('Form IV (Social Security (Central) Rules, 2026)');
    expect(host.textContent).toContain('Form VI (Social Security (Central) Rules, 2026)');
    expect(host.textContent).toContain('Form N (Payment of Gratuity (Central) Rules, 1972 Rule 10)');

    setField(host.querySelector('#grp-tl-separation-date'), '2026-10-01');
    expect(host.textContent).toContain('2026-10-31');

    const checkboxes = all('#grp-panel-forms_deadlines input[type="checkbox"]');
    expect(checkboxes).toHaveLength(14);
    act(() => {
      checkboxes[0].click();
      checkboxes[5].click();
    });
    expect(host.textContent).toContain('(2/14 · 14%)');
    expect(localStorage.length).toBe(1);

    clickButton('Use Checked Items in Complaint Brief');
    setField(host.querySelector('#grp-draft-context'), 'Quality Analyst, IT Services, Pune');
    act(() => {
      host.querySelector('#grp-ground-delayed_past_30_days').click();
    });

    // Reject unsafe binding claim
    setField(
      host.querySelector('#grp-draft-summary'),
      'Civic Help Setu legally awards gratuity and proves criminal fraud by the company.',
    );
    clickButton('Generate Complaint Brief');
    expect(host.textContent).toContain('without asserting binding adjudication');

    // Reject PII
    setField(
      host.querySelector('#grp-draft-summary'),
      'Submitted Form IV after 6 years service; call 9876543210 for status.',
    );
    clickButton('Generate Complaint Brief');
    expect(host.textContent).toContain('phone');

    // Succeed with clean factual chronology
    setField(
      host.querySelector('#grp-draft-summary'),
      'Completed 5 years 7 months service; submitted Form IV on 05 Oct 2026; employer has not issued Form V or paid past 30 days.',
    );
    clickButton('Generate Complaint Brief');

    const pre = host.querySelector('.grp-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain(
      'GRATUITY CLAIM, DELAY INTEREST & COMPETENT AUTHORITY PREPARATION BRIEF',
    );
    expect(pre.textContent).toContain('https://samadhan.labour.gov.in/');

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('supports keyboard ArrowRight / ArrowLeft / Home / End navigation across tabs', () => {
    const tab1 = host.querySelector('#grp-tab-law_concepts');
    act(() => {
      tab1.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#grp-tab-eligibility_calc').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#grp-tab-eligibility_calc')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#grp-tab-complaint_brief').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#grp-tab-complaint_brief')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#grp-tab-law_concepts').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
