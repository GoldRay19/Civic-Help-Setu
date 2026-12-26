// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/cremation-burial-fee-audit.js';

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

function setChecked(el, checked) {
  act(() => {
    el.click();
    if (el.checked !== checked) {
      el.checked = checked;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: AuditPage } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <AuditPage referenceDate="2026-07-15" />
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

describe('CremationBurialFeeAudit UI (#5494)', () => {
  it('discloses unverified demo fee data and prevents invented contacts from appearing verified', () => {
    expect(container.textContent).toContain('Demonstration catalog — fee and contact details are unverified.');
    expect(container.textContent).toContain('Do not use these examples to decide what a real facility may charge');
    expect(container.textContent).toContain('Example Rate (INR)');
    expect(container.textContent).toContain('Unverified link');
    expect(container.textContent).not.toContain('Verified (2026-11-15)');
  });

  it('displays source provenance, validity dates, and incomplete-schedule fairness notice', () => {
    const provenance = find('[data-testid="source-provenance-card"]');
    expect(provenance.textContent).toContain('MCD/PH/CR/2025/042');
    expect(provenance.textContent).toContain('2025-04-01 to 2027-03-31');
    expect(provenance.textContent).toContain('2026-11-15');
    expect(container.textContent).toContain(
      'never treated as illegal solely because it is absent from an incomplete schedule',
    );
  });

  it('updates schedule version when switching facility class and historical service date', () => {
    setValue(find('#cba-service-date'), '2024-10-12');
    const provenance = find('[data-testid="source-provenance-card"]');
    expect(provenance.textContent).toContain('2024-R1 (Superseded)');
    expect(find('[data-testid="schedule-revision-note"]').textContent).toContain(
      'superseded by 2025-R2 (Revised)',
    );

    setValue(find('#cba-facility'), 'mcd_punjabi_bagh_wood');
    setValue(find('#cba-service-date'), '2026-05-10');
    expect(find('[data-testid="source-provenance-card"]').textContent).toContain(
      'Traditional Wood Cremation Ground',
    );
    expect(find('[data-testid="source-provenance-card"]').textContent).toContain(
      'Partial / incomplete schedule',
    );
  });

  it('supports missing receipts, bundled charges, disputed optional services, complaint logging, and redacted export', () => {
    setChecked(find('#cba-missing-receipt'), true);
    expect(find('#cba-receipt-ref').disabled).toBe(true);

    setValue(find('#cba-applicant-name'), 'Meera Sharma');
    setValue(find('#cba-deceased-name'), 'Harish Sharma');
    setValue(find('#cba-notes'), 'Applicant: Meera Sharma paid cash without slip, phone 9876543210');

    expect(find('[data-testid="privacy-redaction-alert"]').textContent).toContain(
      'automatically redacted in exported summaries by default',
    );

    const addBtn = all('button').find((b) => b.textContent.includes('Add another line item'));
    act(() => {
      addBtn.click();
    });

    const secondRow = find('[data-testid="line-item-row-1"]');
    const secondLabel = secondRow.querySelector('input[type="text"]');
    const secondAmount = secondRow.querySelector('input[type="number"]');
    const checkboxes = secondRow.querySelectorAll('input[type="checkbox"]');
    setValue(secondLabel, 'Unitemized ritual bundle');
    setValue(secondAmount, '1200');
    setChecked(checkboxes[0], true);

    expect(find('[data-testid="metric-total-billed"]').textContent).toContain('1800');
    expect(find('[data-testid="metric-unverified"]').textContent).toContain('1200');

    const saveBtn = all('button').find((b) => b.textContent.includes('Save audit case locally'));
    act(() => {
      saveBtn.click();
    });

    expect(find('[role="status"]').textContent).toContain('Saved receipt audit case');

    setValue(find('#cba-resp-ref'), 'MCD-GRV-881');
    setValue(find('#cba-resp-note'), 'Clerk acknowledged missing receipt verification request.');
    const logBtn = all('button').find((b) => b.textContent.includes('Record complaint response'));
    act(() => {
      logBtn.click();
    });

    const preview = find('[data-testid="export-summary-preview"]').textContent;
    expect(preview).toContain('Missing / No receipt issued');
    expect(preview).toContain('MCD-GRV-881');
    expect(preview).toContain('[REDACTED-NAME]');
    expect(preview).not.toContain('Meera Sharma');
    expect(preview).not.toContain('Harish Sharma');
    expect(preview).not.toContain('9876543210');

    // Add a disputed optional service line item and verify channel verification badges for LMC
    act(() => {
      addBtn.click();
    });
    const thirdRow = find('[data-testid="line-item-row-2"]');
    const thirdSelects = thirdRow.querySelectorAll('select');
    setValue(thirdRow.querySelector('input[type="text"]'), 'Private ritual fee');
    setValue(thirdSelects[1], 'optional_service');
    setValue(thirdRow.querySelector('input[type="number"]'), '500');
    setChecked(thirdRow.querySelectorAll('input[type="checkbox"]')[1], true);
    expect(container.textContent).toContain('Optional service billed without confirmed family consent');

    setValue(find('#cba-authority'), 'lmc_lucknow');
    expect(container.textContent).toContain('Unverified link');
    expect(container.textContent).not.toContain('Verified (2026-10-30)');
  });
});
