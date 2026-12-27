// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import DamSafetyHub from './DamSafetyHub.jsx';
import { SAMPLE_DAM_SAFETY_NOTICES } from './catalog.js';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

function setNativeValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function renderHub(props = {}) {
  const storage = props.storage || createMemoryStorage();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <DamSafetyHub storage={storage} {...props} />
      </MemoryRouter>,
    );
  });
  return { el: container, storage };
}

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('DamSafetyHub integration journeys (#6210)', () => {
  it('completes primary discovery journey with duplicate-name warning, multi-state basin note, emergency separation, and printable card', async () => {
    const { el } = renderHub();

    expect(el.querySelector('h1').textContent).toContain(
      'Public Dam Safety Inspection Notice',
    );
    expect(el.querySelector('#dsh-emergency-section-title')).toBeTruthy();
    expect(el.querySelector('#dsh-routine-section-title')).toBeTruthy();
    expect(el.textContent).toContain('Duplicate dam name detected across jurisdictions');
    expect(el.textContent).toContain('DAM-KA-KRI-204');
    expect(el.textContent).toContain('Multi-state river basin coordination note');
    expect(el.textContent).not.toContain('DAM-INTERNAL-999');

    // Toggle printable card preview & invoke print
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const previewBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Show plain-text preview'),
    );
    act(() => {
      previewBtn.click();
    });
    expect(el.querySelector('.dsh-print-preview').textContent).toContain(
      'DAM-MH-KRI-101',
    );

    const printBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Print emergency card'),
    );
    act(() => {
      printBtn.click();
    });
    expect(printSpy).toHaveBeenCalledTimes(1);

    // Glossary search
    const glossaryInput = el.querySelector('#dsh-glossary-search');
    act(() => {
      setNativeValue(glossaryInput, 'spillway');
    });
    expect(el.querySelectorAll('.dsh-glossary-item')).toHaveLength(1);
    expect(el.querySelector('.dsh-glossary-item').textContent).toContain(
      'Spillway Discharge',
    );
  });

  it('filters by state, basin, duplicate search, shows empty recovery, and handles history toggle', () => {
    const { el } = renderHub();

    const search = el.querySelector('#dsh-search');
    act(() => {
      setNativeValue(search, 'Surya');
    });
    // Both MH and KA duplicate-name dams match
    expect(el.querySelectorAll('.dsh-notice-item')).toHaveLength(2);

    const stateSelect = el.querySelector('#dsh-state');
    act(() => {
      setNativeValue(stateSelect, 'Karnataka');
    });
    expect(el.querySelectorAll('.dsh-notice-item')).toHaveLength(1);
    expect(el.querySelector('.dsh-notice-item').textContent).toContain(
      'DAM-KA-KRI-204',
    );

    // Trigger empty state and recover via Reset filters
    act(() => {
      setNativeValue(search, 'nonexistent-dam-xyz');
    });
    expect(el.textContent).toContain('No dam safety notices match these filters');

    const resetBtn = Array.from(el.querySelectorAll('.dsh-state-box button')).find(
      (b) => b.textContent.includes('Reset filters'),
    );
    act(() => {
      resetBtn.click();
    });
    expect(el.querySelectorAll('.dsh-notice-item').length).toBeGreaterThan(2);
  });

  it('handles failed source retrieval and recovers on retry', async () => {
    const loadNoticesFn = vi
      .fn()
      .mockRejectedValueOnce(new Error('Simulated network timeout'))
      .mockResolvedValueOnce(SAMPLE_DAM_SAFETY_NOTICES);

    const { el } = renderHub({ loadNoticesFn });

    const offlineBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Test offline fallback'),
    );
    await act(async () => {
      offlineBtn.click();
    });

    expect(el.querySelector('[role="alert"]').textContent).toContain(
      'Could not retrieve dam safety notices',
    );
    expect(el.textContent).toContain('Simulated network timeout');

    const retryBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry loading notices'),
    );
    await act(async () => {
      retryBtn.click();
    });

    expect(el.querySelectorAll('.dsh-notice-item').length).toBeGreaterThan(0);
    expect(el.textContent).not.toContain('Simulated network timeout');
  });

  it('navigates corrected/superseded notice chains and displays withdrawn & conflict alerts', () => {
    const { el } = renderHub();

    // Select superseded R1 notice and navigate to corrected R2 notice
    const r1Btn = Array.from(el.querySelectorAll('.dsh-notice-item')).find((b) =>
      b.textContent.includes('DS-MH-2026-108-R1'),
    );
    act(() => {
      r1Btn.click();
    });
    expect(el.textContent).toContain('Superseded notice');

    const jumpBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('View superseding notice: DS-MH-2026-108-R2'),
    );
    act(() => {
      jumpBtn.click();
    });
    expect(el.textContent).toContain('Source URL changed');
    expect(el.textContent).toContain('https://jalshakti-dowr.gov.in/');

    // Select withdrawn notice
    const withdrawnBtn = Array.from(el.querySelectorAll('.dsh-notice-item')).find(
      (b) => b.textContent.includes('DS-UP-2026-203'),
    );
    act(() => {
      withdrawnBtn.click();
    });
    expect(el.textContent).toContain('Notice withdrawn by issuing authority');
    expect(el.textContent).toContain('clerical date mismatch');

    // Select conflicting active notice
    const conflictBtn = Array.from(el.querySelectorAll('.dsh-notice-item')).find(
      (b) => b.textContent.includes('DS-UP-2026-202'),
    );
    act(() => {
      conflictBtn.click();
    });
    expect(el.textContent).toContain(
      'Conflicting active notices flagged for this Dam ID',
    );
  });

  it('switches language to Hindi, toggles low-bandwidth mode, and redacts sensitive local review flags', () => {
    const { el, storage } = renderHub();

    const langSelect = el.querySelector('#dsh-language-select');
    act(() => {
      setNativeValue(langSelect, 'hi');
    });
    expect(el.querySelector('h1').textContent).toContain(
      'सार्वजनिक बांध सुरक्षा निरीक्षण सूचना',
    );

    const lowBwBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('लो-बैंडविड्थ टेक्स्ट मोड'),
    );
    act(() => {
      lowBwBtn.click();
    });
    expect(
      el.querySelector('.dsh-workspace').classList.contains('dsh-low-bandwidth'),
    ).toBe(true);

    // Save local review flag containing PII and SCADA detail
    const noteArea = el.querySelector('#dsh-flag-note');
    act(() => {
      setNativeValue(
        noteArea,
        'Officer phone 9876543210 and SCADA password exposed',
      );
    });
    const form = el.querySelector('.dsh-flag-form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(saved).toHaveLength(1);
    expect(saved[0].note).not.toContain('9876543210');
    expect(saved[0].note).toContain('[phone redacted]');
    expect(saved[0].note).toContain('[control-system detail omitted for safety]');
  });
});
