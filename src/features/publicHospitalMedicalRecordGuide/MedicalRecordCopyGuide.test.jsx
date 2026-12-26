// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/public-hospital-medical-record-guide.js';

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

function clickButton(textFragment) {
  const btn = all('button').find((b) => b.textContent.includes(textFragment));
  expect(btn, `Expected button containing "${textFragment}"`).toBeTruthy();
  act(() => {
    btn.click();
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: GuidePage } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <GuidePage referenceDate="2026-08-15" />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
});

describe('MedicalRecordCopyGuide UI (#5493)', () => {
  it('renders emergency disclaimer, privacy notice, and policy distinction without file or credential inputs', () => {
    expect(find('[data-testid="emergency-care-disclaimer"]').textContent).toContain(
      'not for urgent clinical decisions',
    );
    expect(find('[data-testid="privacy-first-notice"]').textContent).toContain(
      'Do not upload complete medical files',
    );
    expect(find('[data-testid="distinction-general"]').textContent).toContain('General Guidance');
    expect(find('[data-testid="distinction-facility"]').textContent).toContain('Facility-Specific Policy');
    expect(find('[data-testid="distinction-rights"]').textContent).toContain('NMC Code of Medical Ethics');
    expect(find('[data-testid="source-provenance"]').textContent).toContain('Issuing authority: National Medical Commission');
    expect(find('[data-testid="source-provenance"]').textContent).toContain('Last verified: 2026-12-26');
    expect(find('[data-testid="verified-channels-list"]').textContent).toContain('Facility-specific channel unavailable');
    expect(container.textContent).toContain('Follow-up preparation (no default deadline)');
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(container.querySelector('input[type="password"]')).toBeNull();
  });

  it('supports minor, deceased, representative, and facility transfer scenarios without assuming authority', () => {
    setValue(find('#mrg-scenario'), 'minor_parent_guardian');
    expect(find('[data-testid="no-assumed-authority-notice"]').textContent).toContain(
      'accepted parent or guardian authority vary',
    );

    setValue(find('#mrg-scenario'), 'deceased_legal_heir');
    expect(find('[data-testid="no-assumed-authority-notice"]').textContent).toContain(
      'does not determine who may receive a deceased person’s records',
    );

    setValue(find('#mrg-scenario'), 'authorized_representative');
    expect(find('[data-testid="no-assumed-authority-notice"]').textContent).toContain(
      'cannot decide whether a representative is authorized',
    );

    setValue(find('#mrg-scenario'), 'facility_transfer');
    expect(find('[data-testid="facility-transfer-fields"]')).toBeTruthy();
    setValue(find('#mrg-from-facility'), 'District Hospital North');
    setValue(find('#mrg-to-facility'), 'State Medical College');
    setValue(find('#mrg-transfer-date'), '2026-08-05');

    clickButton('4. Request Outline & Redaction');
    expect(find('[data-testid="plain-language-outline"]').textContent).toContain(
      'Facility transfer record check',
    );
  });

  it('tracks partial copies, missing pages, follow-up history, and default export redaction', () => {
    setValue(find('#mrg-cat-status-discharge_summaries'), 'partial_copy_issued');
    setValue(find('#mrg-cat-expected-discharge_summaries'), '4');
    setValue(find('#mrg-cat-received-discharge_summaries'), '2');
    setValue(find('#mrg-cat-missing-note-discharge_summaries'), 'Missing pages 3-4');

    clickButton('Save request tracker locally');
    expect(find('[data-testid="status-banner"]').textContent).toContain('Saved medical record request tracker');

    clickButton('3. Delay & Follow-Up Tracker');
    setValue(find('#mrg-ack-num'), 'MRD/2026/505');
    setValue(find('#mrg-fu-ref'), 'MS-FU-12');
    setValue(find('#mrg-fu-status'), 'partial_copy_issued');
    setValue(find('#mrg-fu-missing'), '2');
    setValue(find('#mrg-fu-summary'), 'MRD promised remaining discharge pages in 48 hours.');
    clickButton('Record follow-up entry');

    expect(find('[data-testid="follow-up-history-list"]').textContent).toContain('MS-FU-12');
    expect(find('[data-testid="delay-assessment-box"]').textContent).toContain('Partial copy recorded');

    clickButton('4. Request Outline & Redaction');
    setValue(find('#mrg-patient-label'), 'Suresh Iyer');
    setValue(find('#mrg-requester-label'), 'Kavita Iyer');

    const preview = find('[data-testid="export-summary-preview"]').textContent;
    expect(preview).toContain('Redaction Applied: YES');
    expect(preview).not.toContain('Suresh Iyer');
    expect(preview).not.toContain('Kavita Iyer');
    expect(preview).not.toContain('MRD/2026/505');
  });
});
