// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/maternity-benefit-claim-employer-compliance-guide.js';
import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';
import { clearGuideState } from './storage.js';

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
  clearGuideState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/maternity-benefit-claim-employer-compliance-guide']}>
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
  vi.restoreAllMocks();
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearGuideState('workspace');
  localStorage.clear();
});

describe('MaternityBenefitGuide UI & LearnRoutes integration', () => {
  it('mounts cleanly via LearnRoutes with single H1, verified HTTPS links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('maternity-benefit-claim-employer-compliance-guide');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('NO FINAL LEGAL ELIGIBILITY DETERMINATION');
    expect(host.textContent).toContain('15100 (NALSA Free Legal Aid Helpline');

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

  it('separates laws and employer categories, flags POSH separation, and loads illustrative demo without persisting', () => {
    setField(host.querySelector('#mbg-employer-category'), 'esi_covered_or_transition');
    setField(host.querySelector('#mbg-esi-status'), 'yes');
    setField(host.querySelector('#mbg-posh-overlap'), 'yes');

    expect(host.textContent).toContain('ESIC Route (CoSS Ch. IV');
    expect(host.textContent).toContain('CO-OCCURRING SEXUAL HARASSMENT FLAGGED');
    expect(host.textContent).toContain('Employees’ Insurance Court');

    clickButton('Load Example Into Explorer');
    expect(host.textContent).toContain('50+ Employees Selected');
    expect(localStorage.length).toBe(0);
  });

  it('shows eligibility, notice, rule changes, official sources, and validates informational dates', () => {
    clickButton('2. Eligibility, Notice & Rule Changes');
    expect(host.textContent).toContain('Form XI');
    expect(host.textContent).toContain('48 hours');
    expect(host.textContent).toContain('Rule 43-AA');
    expect(host.textContent).toContain('50% cap on excluded allowances');

    setField(host.querySelector('#mbg-date-edd'), '2026-02-30');
    expect(host.textContent).toContain('Expected Delivery Date must be a valid calendar date');

    setField(host.querySelector('#mbg-date-edd'), '2026-10-15');
    setField(host.querySelector('#mbg-date-proof'), '2026-10-16');
    setField(host.querySelector('#mbg-date-order'), '2026-11-01');
    expect(host.textContent).toContain('2026-08-20');
    expect(host.textContent).toContain('2026-10-18');
    expect(host.textContent).toContain('2026-12-01');
    expect(host.textContent).toContain('2026-12-31');

    setField(host.querySelector('#mbg-source-search'), 'SHe-Box');
    expect(host.textContent).toContain('SHe-Box Portal');
  });

  it('persists private checklist items only after user click, exports safe CSV, and clears local state', () => {
    clickButton('3. Private Preparation Checklist');
    expect(localStorage.length).toBe(0);

    const firstCheckbox = host.querySelector('#mbg-chk-law-sphere');
    expect(firstCheckbox).toBeTruthy();
    act(() => {
      firstCheckbox.click();
    });
    expect(host.textContent).toContain('Completion: 1/12');
    expect(localStorage.length).toBe(1);

    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const anchorClickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    clickButton('Export Checklist CSV');
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain('Exported CWE-1236-safe local CSV checklist');

    clickButton('Clear Local Data');
    expect(host.textContent).toContain('Completion: 0/12');
    expect(localStorage.length).toBe(0);
  });

  it('blocks PII and unsafe legal-determination or POSH-misrouting text and generates valid employer-request template', () => {
    clickButton('4. Employer-Request Template & Routes');

    setField(host.querySelector('#mbg-tpl-workplace'), 'Bengaluru Unit HR');
    setField(host.querySelector('#mbg-tpl-notes'), 'Call me at 9876543210');
    clickButton('Generate Employer-Request Template');
    expect(host.textContent).toContain('Remove sensitive personal, bank, or medical identifiers');

    setField(
      host.querySelector('#mbg-tpl-notes'),
      'Please file this maternity benefit claim with the POSH Internal Committee.',
    );
    clickButton('Generate Employer-Request Template');
    expect(host.textContent).toContain('keep sexual-harassment redressal and maternity-benefit claims on separate tracks');

    setField(host.querySelector('#mbg-tpl-notice-date'), '2026-09-01');
    setField(host.querySelector('#mbg-tpl-start-date'), '2026-09-15');
    setField(host.querySelector('#mbg-tpl-event-date'), '2026-10-15');
    setField(
      host.querySelector('#mbg-tpl-notes'),
      'Submitted Form XI request and awaiting written confirmation of pre-delivery payment schedule.',
    );
    clickButton('Generate Employer-Request Template');
    expect(host.textContent).toContain('MATERNITY BENEFIT & EMPLOYER-COMPLIANCE REQUEST TEMPLATE');
    expect(host.textContent).toContain('NOT A FINAL LEGAL ELIGIBILITY DETERMINATION');
    expect(host.textContent).toContain('Bengaluru Unit HR');
  });
});
