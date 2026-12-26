// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import route from '../../learn/routes/office-accessibility-visit-coordinator.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function setFieldValue(el, value) {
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

function clickButtonContaining(text) {
  const btn = all('button').find((b) => b.textContent.includes(text));
  if (!btn) throw new Error(`Button containing "${text}" not found`);
  act(() => {
    btn.click();
  });
  return btn;
}

function selectCheckboxByLabel(labelSubstring) {
  const label = all('label').find((l) => l.textContent.includes(labelSubstring));
  if (!label) throw new Error(`Checkbox label "${labelSubstring}" not found`);
  const input = label.querySelector('input[type="checkbox"]');
  act(() => {
    input.click();
  });
  return input;
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Coordinator } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Coordinator referenceDate="2026-12-26" />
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

describe('OfficeAccessibilityCoordinator UI (#5507)', () => {
  it('supports keyboard tab navigation, screen-reader landmarks, high contrast, and plain language', () => {
    const tabs = all('[role="tab"]');
    expect(tabs).toHaveLength(4);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    // Keyboard ArrowRight advances tab
    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    // Every input/select/textarea has an associated label
    for (const field of all('input, select, textarea')) {
      expect(field.labels.length).toBeGreaterThan(0);
    }

    // High contrast toggle
    const hcBtn = find('[data-testid="toggle-high-contrast"]');
    expect(hcBtn.getAttribute('aria-pressed')).toBe('false');
    act(() => {
      hcBtn.click();
    });
    expect(hcBtn.getAttribute('aria-pressed')).toBe('true');
    expect(find('[data-testid="office-accessibility-coordinator"]').className).toContain(
      'oac-root--high-contrast',
    );

    // Plain language toggle
    const plainBtn = find('[data-testid="toggle-plain-language"]');
    act(() => {
      plainBtn.click();
    });
    expect(plainBtn.getAttribute('aria-pressed')).toBe('true');
    expect(find('h1').textContent).toContain('Plan an Accessible Government Office Visit');
  });

  it('handles partially accessible buildings, temporary lift outages, appointment-only counters, language assistance, and unverified photo reports', () => {
    // 1. Partially accessible building (default selected)
    const saketDetails = find('[data-testid="selected-office-details"]');
    expect(saketDetails.textContent).toContain('Legally required accommodation');
    expect(saketDetails.textContent).toContain('Voluntarily reported amenity');
    expect(saketDetails.textContent).toContain('Unknown / not verified');

    // 2. Temporary lift outage (Pune RTO)
    const puneCard = find('[data-testid="office-card-pune-rto-lift-outage"]');
    act(() => {
      puneCard.querySelector('button').click();
    });
    expect(find('[data-testid="selected-office-details"]').textContent).toContain(
      'Active Temporary Lift Outage',
    );

    // Move to Needs & Checklist and pick lift + toilet needs (without diagnosis)
    act(() => {
      find('#oac-tab-needs').click();
    });
    selectCheckboxByLabel('Working lift or ground-floor service alternative');
    selectCheckboxByLabel('Accessible toilet on an accessible floor');
    expect(find('[data-testid="visit-checklist-panel"]').textContent).toContain(
      'Temporary lift outage alert',
    );

    // 3. Appointment-only counter (Bengaluru PSK)
    act(() => {
      find('#oac-tab-catalogue').click();
    });
    const pskCard = find('[data-testid="office-card-bengaluru-psk-appointment-only"]');
    act(() => {
      pskCard.querySelector('button').click();
    });
    act(() => {
      find('#oac-tab-needs').click();
    });
    selectCheckboxByLabel('Accompanying helper entry & advance slot coordination');
    setFieldValue(find('#oac-slot-window'), '11:30 AM slot');
    act(() => {
      find('#oac-tab-request').click();
    });
    expect(find('[data-testid="advance-request-preview"]').textContent).toContain(
      'Appointment / Slot Window: 11:30 AM slot',
    );

    // 4. Language assistance (Chennai Zone V)
    act(() => {
      find('#oac-tab-catalogue').click();
    });
    const chennaiCard = find('[data-testid="office-card-chennai-rippon-language-assistance"]');
    act(() => {
      chennaiCard.querySelector('button').click();
    });
    act(() => {
      find('#oac-tab-needs').click();
    });
    selectCheckboxByLabel('Spoken-language helpdesk assistance');
    setFieldValue(find('#oac-preferred-language'), 'Tamil');
    expect(find('[data-testid="visit-checklist-panel"]').textContent).toContain('Tamil');

    // 5. Unverified / photo-only report (Jaipur Tehsil)
    act(() => {
      find('#oac-tab-catalogue').click();
    });
    const jaipurCard = find('[data-testid="office-card-jaipur-tehsil-unverified-photo"]');
    act(() => {
      jaipurCard.querySelector('button').click();
    });
    expect(find('[data-testid="selected-office-details"]').textContent).toContain(
      'Photograph Non-Inference Policy',
    );
    expect(find('[data-testid="feature-card-ramps"]').textContent).toContain(
      'Unknown / not verified',
    );
  });

  it('rejects staff/visitor PII in facility feedback and records photo-only feedback as unverified', () => {
    act(() => {
      find('#oac-tab-feedback').click();
    });

    setFieldValue(
      find('#oac-corr-note'),
      'Officer Rajesh Kumar blocked the lift and Visitor Name: Priya waited.',
    );
    clickButtonContaining('Log Facility Correction for Review');
    expect(find('[role="alert"]').textContent).toContain('staff names');

    setFieldValue(find('#oac-corr-basis'), 'photograph_only');
    setFieldValue(
      find('#oac-corr-note'),
      'Exterior photo submitted showing ground-floor entrance pathway.',
    );
    clickButtonContaining('Log Facility Correction for Review');

    const logPanel = find('[data-testid="correction-workflow-log"]');
    expect(logPanel.textContent).toContain('Photo-only: accessibility not inferred');
    expect(logPanel.textContent).toContain('pending_official_verification');
    expect(logPanel.textContent).toContain('unknown');

    clickButtonContaining('Mark Triaged for Verification');
    expect(logPanel.textContent).toContain('triaged_pending_verification');
  });
});
