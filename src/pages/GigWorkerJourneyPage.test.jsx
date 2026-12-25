// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import GigWorkerJourneyPage from './GigWorkerJourneyPage';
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

function renderJourneyPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(<GigWorkerJourneyPage storage={storage} {...props} />);
  });
  return { storage };
}

function setInputValue(el, value) {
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

describe('GigWorkerJourneyPage integration (#3780)', () => {
  it('registers all route aliases in ROUTE_PATTERNS and renders accessible non-determination & privacy banners', () => {
    expect(ROUTE_PATTERNS).toContain('/gig-worker-registration-journey');
    expect(ROUTE_PATTERNS).toContain('/gig-platform-worker-journey');
    expect(ROUTE_PATTERNS).toContain('/platform-worker-social-security');

    renderJourneyPage();

    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelector('[data-testid="non-determination-banner"]').textContent).toContain(
      'does NOT decide legal eligibility'
    );
    expect(host.querySelector('[data-testid="privacy-guardrail-banner"]').textContent).toContain(
      'Local-Only Drafts'
    );
    expect(host.querySelector('input[type="file"]')).toBeNull();
  });

  it('separates central vs state frameworks, surfaces state coverage gaps, and displays stale-source warnings', () => {
    renderJourneyPage({ initialState: 'Rajasthan' });

    expect(host.querySelector('[data-testid="central-schemes-list"]').textContent).toContain(
      'CENTRAL_FRAMEWORK'
    );
    expect(host.querySelector('[data-testid="state-schemes-list"]').textContent).toContain(
      'Rajasthan Platform Based Gig Workers'
    );
    expect(host.querySelector('[data-testid="gov-vs-platform-table"]').textContent).toContain(
      'Government Statutory Welfare'
    );

    const stateSelect = host.querySelector('#gwj-state-select');

    // Telangana -> draft-only coverage gap & never claimed active
    act(() => {
      setInputValue(stateSelect, 'Telangana');
    });
    expect(host.querySelector('[data-testid="state-coverage-gap"]').textContent).toContain(
      'DRAFT_ONLY_COVERAGE_GAP'
    );
    expect(host.querySelector('[data-testid="state-schemes-list"]').textContent).toContain(
      'Not Claimed Active'
    );

    // Maharashtra -> stale-source and conflicting warnings
    act(() => {
      setInputValue(stateSelect, 'Maharashtra');
    });
    expect(host.querySelector('[data-testid="stale-source-warnings"]').textContent).toContain(
      'STALE_SOURCE'
    );

    // Goa -> no verified state board coverage gap
    act(() => {
      setInputValue(stateSelect, 'Goa');
    });
    expect(host.querySelector('[data-testid="state-coverage-gap"]').textContent).toContain(
      'NO_VERIFIED_STATE_BOARD'
    );
  });

  it('shows distinct paths for platform, independent, and mixed-work arrangements and explains all 4 stages', () => {
    renderJourneyPage();

    const radios = host.querySelectorAll('input[name="gwj-work-arrangement"]');
    const pathCard = host.querySelector('[data-testid="arrangement-path-card"]');
    expect(pathCard.textContent).toContain('Platform-Based Worker');

    act(() => {
      radios[1].click();
    });
    expect(pathCard.textContent).toContain('Independent / Non-App Gig Worker');

    act(() => {
      radios[2].click();
    });
    expect(pathCard.textContent).toContain('Mixed-Work Arrangement');

    // Switch to 4 Stages & Eligibility Evidence tab
    act(() => {
      host.querySelector('#gwj-tab-stages_evidence').click();
    });
    expect(host.querySelector('[data-testid="stage-card-registration"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="stage-card-correction"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="stage-card-renewal"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="stage-card-grievance"]')).not.toBeNull();

    const evSection = host.querySelector('[data-testid="eligibility-evidence-checklist"]');
    expect(evSection.textContent).toContain('NOT_DECIDED');
  });

  it('supports keyboard tab navigation, screen-reader attributes, offline indicator, and low-bandwidth mode', () => {
    renderJourneyPage({ initialOnline: false });

    expect(host.querySelector('[data-testid="network-status-badge"]').textContent).toContain(
      'Offline Mode'
    );

    const lowBwCheckbox = host.querySelector('input[aria-label="Low-Bandwidth Mode"]');
    act(() => {
      lowBwCheckbox.click();
    });
    expect(host.querySelector('.gwj-page').classList.contains('gwj-page--low-bandwidth')).toBe(true);
    expect(host.querySelector('[data-testid="low-bandwidth-indicator"]')).not.toBeNull();

    // Keyboard navigation from tab 1 -> tab 2 with ArrowRight, then End -> final tab
    const firstTab = host.querySelector('#gwj-tab-frameworks');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#gwj-tab-stages_evidence').getAttribute('aria-selected')).toBe('true');

    const secondTab = host.querySelector('#gwj-tab-stages_evidence');
    act(() => {
      secondTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#gwj-tab-source_review').getAttribute('aria-selected')).toBe('true');
  });

  it('supports local-only draft storage, document readiness PII blocking, manual timeline updates, and printable summary', () => {
    renderJourneyPage();

    act(() => {
      host.querySelector('#gwj-tab-readiness_timeline').click();
    });

    // Enable consent
    const consentBtn = host.querySelector('[data-testid="local-storage-consent"] button');
    act(() => {
      consentBtn.click();
    });

    // Reject PII in document note
    const noteInput = host.querySelector('input[aria-label*="Note for Aadhaar-Linked Mobile Phone"]');
    const saveNoteBtn = noteInput.closest('.gwj-doc-controls').querySelector('button');
    act(() => {
      setInputValue(noteInput, 'Aadhaar 1234 5678 9012');
    });
    act(() => {
      saveNoteBtn.click();
    });
    expect(host.querySelector('.gwj-alert--error').textContent).toContain('Sensitive personal data');

    // Add valid timeline milestone and update status manually
    const titleInput = host.querySelector('input[aria-label="Milestone title"]');
    const refInput = host.querySelector('input[aria-label="Masked receipt reference"]');
    const form = host.querySelector('.gwj-timeline-form');
    act(() => {
      setInputValue(titleInput, 'Registered on e-Shram');
      setInputValue(refInput, 'ESHRAM-XXXX-77');
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const timelineList = host.querySelector('[data-testid="timeline-entries-list"]');
    expect(timelineList.textContent).toContain('Registered on e-Shram');

    const statusSelect = timelineList.querySelector('select[aria-label="Update status for Registered on e-Shram"]');
    act(() => {
      setInputValue(statusSelect, 'resolved');
    });
    expect(statusSelect.value).toBe('resolved');

    // Verify Summary & Glossary tab
    act(() => {
      host.querySelector('#gwj-tab-summary_glossary').click();
    });
    expect(host.querySelector('[data-testid="printable-journey-summary"]').textContent).toContain(
      'ESHRAM-XXXX-77'
    );
    expect(host.querySelector('[data-testid="glossary-list"]').textContent).toContain(
      'Aggregator Cess'
    );
  });

  it('captures district context and keeps source correction drafts local, deduplicated, and explicitly unsubmitted', () => {
    const { storage } = renderJourneyPage();
    const districtInput = host.querySelector('#gwj-district-input');
    act(() => setInputValue(districtInput, 'Mysuru'));

    act(() => host.querySelector('#gwj-tab-source_review').click());
    expect(host.querySelector('#gwj-panel-source_review').textContent).toContain('not sent');

    // Enable consent in the existing private workspace so review drafts can survive reload.
    act(() => host.querySelector('#gwj-tab-readiness_timeline').click());
    act(() => host.querySelector('[data-testid="local-storage-consent"] button').click());
    act(() => host.querySelector('#gwj-tab-source_review').click());
    const noteInput = host.querySelector('textarea[aria-label="Short note (do not enter personal or sensitive details)"]');
    const form = noteInput.closest('form');
    act(() => setInputValue(noteInput, 'Official source appears older than the displayed review date.'));
    act(() => form.querySelector('button[type="submit"]').click());

    expect(host.textContent).toContain('Source review draft added locally');
    const queue = host.querySelector('[data-testid="source-review-queue"]');
    expect(queue.textContent).toContain('LOCAL DRAFT — NOT SUBMITTED');
    expect(queue.textContent).toContain('Mysuru');
    expect(queue.textContent).toContain('older than the displayed review date');
    const saved = JSON.parse(storage.getItem('chs_gig_worker_journey_v1'));
    expect(saved.actors.guest.workspaceState.selectedDistrict).toBe('Mysuru');
    expect(saved.actors.guest.workspaceState.sourceCorrectionDrafts).toHaveLength(1);

    act(() => queue.querySelector('button').click());
    expect(host.querySelector('[data-testid="source-review-queue"]').textContent).toContain(
      'No source review drafts added.'
    );
  });
});
