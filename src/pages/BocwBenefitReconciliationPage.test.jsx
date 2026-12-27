// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import BocwBenefitReconciliationPage from './BocwBenefitReconciliationPage';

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

function renderPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<BocwBenefitReconciliationPage storage={storage} {...props} />);
  });
  return { storage };
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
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

describe('BocwBenefitReconciliationPage integration (#3781, #3801 extension)', () => {
  it('renders accessible form with single h1, no mandatory file upload, and explicit non-guarantee banner', () => {
    renderPage();

    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.querySelectorAll('input[type="file"]')).toHaveLength(0);
    expect(host.querySelector('[data-testid="no-guarantee-banner"]').textContent).toContain(
      'No Automatic Approval Prediction or Legal Guarantee'
    );
    expect(host.querySelector('[data-testid="no-upload-banner"]').textContent).toContain(
      'No Mandatory Sensitive-Data Upload'
    );

    const summary = host.querySelector('[data-testid="reconciliation-summary"]');
    expect(summary.textContent).toContain('CONDITIONS_ALIGNED_FOR_BOARD_REVIEW');
    expect(summary.textContent).toContain('Approval prediction: NOT_PERMITTED');
  });

  it('reconciles expired registration and incomplete work-history evidence in the UI', () => {
    renderPage();

    const regInput = host.querySelector('#bocw-reg-date');
    const renewalInput = host.querySelector('#bocw-renewal-date');
    act(() => {
      setControlValue(regInput, '2022-01-01');
      setControlValue(renewalInput, '2024-01-01');
    });

    const summary = host.querySelector('[data-testid="reconciliation-summary"]');
    expect(summary.textContent).toContain('EXPIRED_REGISTRATION');

    // Renew to valid date, then drop days worked below 90 -> INCOMPLETE_WORK_HISTORY_EVIDENCE
    const daysInput = host.querySelector('#bocw-days-worked');
    act(() => {
      setControlValue(renewalInput, '2026-06-15');
      setControlValue(daysInput, '45');
    });

    expect(summary.textContent).toContain('INCOMPLETE_WORK_HISTORY_EVIDENCE');
    expect(summary.textContent).toContain('45 days');
  });

  it('surfaces state benefit catalogue across all 5 categories, circular flags, 4 checklists, and grievance evidence log', () => {
    renderPage();

    // Tab 2: Benefits & Circulars
    act(() => {
      host.querySelector('#bocw-tab-benefits').click();
    });
    const catalogueText = host.querySelector('[data-testid="state-benefits-catalogue"]').textContent;
    expect(catalogueText).toContain('EDUCATION');
    expect(catalogueText).toContain('MATERNITY');
    expect(catalogueText).toContain('ACCIDENT');
    expect(catalogueText).toContain('HOUSING');
    expect(catalogueText).toContain('PENSION');
    expect(host.querySelector('[data-testid="circular-catalogue"]').textContent).toContain(
      'OVERLAPPING'
    );

    // Tab 3: Checklists (4 stages)
    act(() => {
      host.querySelector('#bocw-tab-checklists').click();
    });
    expect(host.querySelector('[data-testid="checklist-application"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="checklist-renewal"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="checklist-rejection"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="checklist-appeal"]')).not.toBeNull();

    // Tab 4: Evidence Log & Chronology (blocks sensitive PII, accepts masked ref)
    act(() => {
      host.querySelector('#bocw-tab-evidence').click();
    });
    const titleInput = host.querySelector('#ev-title');
    const form = host.querySelector('form[aria-label="Add grievance evidence log entry"]');

    act(() => {
      setControlValue(titleInput, 'Notice with Aadhaar 1234 5678 9012');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="evidence-error"]').textContent).toContain('AADHAAR');

    act(() => {
      setControlValue(titleInput, 'Submitted masked renewal receipt');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="printable-chronology"]').textContent).toContain(
      'Submitted masked renewal receipt'
    );
  });

  it('supports multilingual switching, plain-language mode, low-bandwidth mode, and keyboard tab navigation', () => {
    renderPage();

    const langSelect = host.querySelector('#bocw-lang-select');
    act(() => {
      setControlValue(langSelect, 'hi');
    });
    expect(host.querySelector('h1').textContent).toContain('निर्माण श्रमिक कल्याण बोर्ड');

    const firstTab = host.querySelector('#bocw-tab-reconcile');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#bocw-tab-benefits').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host.querySelector('#bocw-lowbw-toggle').click();
    });
    expect(host.querySelector('.bocw-page--low-bw')).not.toBeNull();
  });

  it('shows district context without inventing a local route and prepares private source review drafts', () => {
    renderPage();
    act(() => setControlValue(host.querySelector('#bocw-district-input'), 'Lucknow'));
    expect(host.querySelector('[data-testid="bocw-authority-scope"]').textContent).toContain('Lucknow');
    expect(host.querySelector('[data-testid="bocw-authority-scope"]').textContent).toContain('official route not mapped');

    act(() => host.querySelector('#bocw-tab-review').click());
    const record = host.querySelector('#bocw-review-record');
    const note = host.querySelector('#bocw-review-notes');
    const form = host.querySelector('form[aria-label="Prepare a private BOCW source correction note"]');
    act(() => {
      setControlValue(record, 'up-education-sant-ravidas');
      setControlValue(note, 'Please confirm the latest education scheme notice.');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="source-review-worklist"]').textContent).toContain('Local draft');
    expect(host.querySelector('[data-testid="source-review-worklist"]').textContent).toContain('not submitted or reviewed');
  });

  it('blocks sensitive source-review notes and displays a recoverable form error', () => {
    renderPage({ initialTab: 'review' });
    const record = host.querySelector('#bocw-review-record');
    const note = host.querySelector('#bocw-review-notes');
    const form = host.querySelector('form[aria-label="Prepare a private BOCW source correction note"]');
    act(() => {
      setControlValue(record, 'up-education-sant-ravidas');
      setControlValue(note, 'Worker Aadhaar 1234 5678 9012 needs review.');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="source-review-error"]').textContent).toContain('AADHAAR');
    expect(host.querySelector('[data-testid="source-review-empty"]')).not.toBeNull();
  });

  it('shows a visible source-staleness warning when the configured review date is beyond the freshness window', () => {
    renderPage({ initialTab: 'benefits', referenceDate: '2027-08-01' });
    expect(host.querySelector('[data-testid="board-source-staleness"]')).not.toBeNull();
    expect(host.querySelector('[data-testid^="catalogue-freshness-"]')).not.toBeNull();
    expect(host.querySelector('[data-testid^="catalogue-freshness-"]').textContent).toContain('Source verification is stale');
    expect(host.querySelector('[data-testid="circular-catalogue"]').textContent).toContain('Last verified:');
  });

  it('renders guided citizen journey, progressbars, 5-level jurisdiction scope, cess tab, glossary, and required/optional evidence badges', () => {
    renderPage();
    expect(host.querySelector('[data-testid="guided-journey"]')).not.toBeNull();
    expect(host.querySelector('[role="progressbar"]')).not.toBeNull();
    const scopeText = host.querySelector('[data-testid="bocw-authority-scope"]').textContent;
    expect(scopeText).toContain('Municipal / local cess authority');
    expect(scopeText).toContain('Facilitating agencies & portals');

    act(() => host.querySelector('#bocw-tab-cess').click());
    expect(host.querySelector('[data-testid="cess-jurisdiction-grid"]').children).toHaveLength(5);
    expect(host.querySelector('[data-testid="official-grievance-routes"]').textContent).toContain('CPGRAMS');
    expect(host.querySelector('[data-testid="bocw-glossary"]').textContent).toContain('Welfare Cess');

    act(() => host.querySelector('#bocw-tab-checklists').click());
    const checklistText = host.querySelector('[data-testid="checklist-application"]').textContent;
    expect(checklistText).toContain('Required');
    expect(checklistText).toContain('Optional');
  });

  it('handles benefits filter empty state, amendment history, duplicate evidence blocking, user-entered badges, and reviewer notes', () => {
    renderPage({ initialTab: 'benefits' });
    expect(host.querySelector('[data-testid="amendment-history-up-maternity-shishu-hitlabh"]')).not.toBeNull();
    act(() => setControlValue(host.querySelector('#bocw-review-filter'), 'verified'));
    expect(host.querySelector('[data-testid="benefits-filter-empty"]')).not.toBeNull();

    // Evidence duplicate detection + user-entered badge
    act(() => host.querySelector('#bocw-tab-evidence').click());
    const titleInput = host.querySelector('#ev-title');
    const form = host.querySelector('form[aria-label="Add grievance evidence log entry"]');
    act(() => {
      setControlValue(titleInput, 'Logged masked receipt');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="evidence-log-list"]').textContent).toContain('User-entered');
    act(() => {
      setControlValue(titleInput, 'Logged masked receipt');
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="evidence-error"]').textContent).toContain('Duplicate');

    // Local reviewer note & change history
    act(() => host.querySelector('#bocw-tab-review').click());
    const reviewForm = host.querySelector('form[aria-label="Prepare a private BOCW source correction note"]');
    act(() => {
      setControlValue(host.querySelector('#bocw-review-record'), 'up-education-sant-ravidas');
      setControlValue(host.querySelector('#bocw-review-notes'), 'Verify latest state circular number.');
      reviewForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    const noteInput = host.querySelector('.bocw-inline-note-form input');
    act(() => {
      setControlValue(noteInput, 'Checked notice date locally.');
      host.querySelector('.bocw-inline-note-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="source-review-worklist"]').textContent).toContain('Checked notice date locally.');
    expect(host.querySelector('[data-testid="source-review-worklist"]').textContent).toContain('Change history (2)');
  });

  it('displays offline banner and corrupted draft recovery controls', () => {
    const storage = createMemoryStorage();
    storage.setItem('chs_bocw_benefit_reconciliation_v1', '{broken-json');
    renderPage({ storage });
    expect(host.querySelector('[data-testid="draft-corrupted-notice"]')).not.toBeNull();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(host.querySelector('[data-testid="offline-banner"]')).not.toBeNull();
  });
});
