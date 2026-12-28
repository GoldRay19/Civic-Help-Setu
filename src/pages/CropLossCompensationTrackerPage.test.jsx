// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CropLossCompensationTrackerPage from './CropLossCompensationTrackerPage.jsx';
import { CropLossCompensationStore } from '../services/cropLossCompensationService.js';
import {
  CROP_LOSS_COMPENSATION_STORAGE_KEY,
  saveCropLossWorkspaceState,
  setCropLossStorageConsent,
} from '../services/cropLossCompensationStorage.js';
import { ROUTE_PATTERNS, routeOf } from '../utils/diagnostics.js';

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

function renderTracker(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  const store = props.store || new CropLossCompensationStore();
  const storage = props.storage || createMemoryStorage();
  act(() => {
    root.render(
      <CropLossCompensationTrackerPage
        store={store}
        storage={storage}
        initialState="Maharashtra"
        initialDistrict="Nagpur"
        initialSeason="KHARIF"
        initialSeasonYear="2026-27"
        initialReferenceDate="2026-12-28"
        {...props}
      />
    );
  });
  return { store, storage };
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

describe('CropLossCompensationTrackerPage integration (#3805)', () => {
  it('wires routes in App.jsx, ROUTE_PATTERNS, Services, Navbar, and RouteMetadata and distinguishes guidance from submission or legal advice', () => {
    expect(ROUTE_PATTERNS).toContain('/crop-loss-compensation-tracker');
    expect(ROUTE_PATTERNS).toContain('/crop-loss-evidence-tracker');
    expect(ROUTE_PATTERNS).toContain('/multi-agency-crop-claim-tracker');
    expect(routeOf('/crop-loss-compensation-tracker')).toBe('/crop-loss-compensation-tracker');
    expect(routeOf('/crop-loss-evidence-tracker')).toBe('/crop-loss-evidence-tracker');
    expect(routeOf('/multi-agency-crop-claim-tracker')).toBe('/multi-agency-crop-claim-tracker');

    const appSource = readFileSync(resolve(globalThis.process.cwd(), 'src/App.jsx'), 'utf8');
    const servicesSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/pages/Services.jsx'),
      'utf8'
    );
    const navbarSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/components/Navbar.jsx'),
      'utf8'
    );
    const metadataSource = readFileSync(
      resolve(globalThis.process.cwd(), 'src/components/RouteMetadata.jsx'),
      'utf8'
    );

    expect(appSource).toContain('/crop-loss-compensation-tracker');
    expect(appSource).toContain('CropLossCompensationTrackerPage');
    expect(servicesSource).toContain('/crop-loss-compensation-tracker');
    expect(navbarSource).toContain('/crop-loss-compensation-tracker');
    expect(metadataSource).toContain('crop-loss-compensation-tracker');

    renderTracker();

    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(host.textContent).toContain('Informational Guidance Only:');
    expect(host.textContent).toContain('does NOT submit');
    expect(host.textContent).toContain('does NOT provide legal advice');
    expect(host.textContent).toContain('Privacy Guardrail:');

    const resultBox = host.querySelector('[data-testid="case-classification-result"]');
    expect(resultBox.textContent).toContain('Crop Insurance: Individual Farm / Post-Harvest Pathway');

    // Toggle disaster relief question -> Dual-Track Multi-Agency Inventory
    const checkboxes = host.querySelectorAll('.clct-triage-item input[type="checkbox"]');
    act(() => {
      checkboxes[1].click();
    });
    expect(resultBox.textContent).toContain('Dual-Track Multi-Agency Inventory');
  });

  it('separates Crop Insurance vs Disaster Relief vs State Relief and renders Central, State, Local, changed-rule, and edge-case states', () => {
    renderTracker();

    act(() => {
      host.querySelector('#clct-tab-routes_rules').click();
    });

    expect(host.querySelector('[data-testid="insurance-route-card"]').textContent).toContain('PMFBY');
    expect(host.querySelector('[data-testid="disaster-route-card"]').textContent).toContain(
      'SDRF / NDRF'
    );
    expect(host.querySelector('[data-testid="state-relief-route-card"]')).toBeTruthy();
    expect(host.querySelector('[data-testid="central-rules-list"]').textContent).toContain(
      'PMFBY Revamped Operational Guidelines'
    );
    expect(host.querySelector('[data-testid="state-rules-list"]').textContent).toContain(
      'Maharashtra Crop Insurance Season Notification'
    );
    expect(host.querySelector('[data-testid="changed-rule-alerts"]').textContent).toContain(
      'Superseded by v2 Amendment'
    );

    // Switch district to Nashik -> conflicting local circulars hidden
    const districtInput = host.querySelector('input[aria-label="District"]');
    act(() => {
      setInputValue(districtInput, 'Nashik');
    });
    expect(host.querySelector('[data-testid="human-verification-banner"]')).toBeTruthy();
    const localList = host.querySelector('[data-testid="local-rules-list"]');
    expect(localList.textContent).toContain('CONFLICTING');
    expect(localList.textContent).toContain('UNAVAILABLE — human verification');

    // Switch state to Uttar Pradesh + Varanasi -> stale link hidden
    const stateSelect = host.querySelector('select[aria-label="State or Union Territory"]');
    act(() => {
      setInputValue(stateSelect, 'Uttar Pradesh');
      setInputValue(districtInput, 'Varanasi');
    });
    expect(host.querySelector('[data-testid="local-rules-list"]').textContent).toContain(
      'STALE_LINK'
    );

    // Switch state to Assam -> missing state rule flagged cleanly
    act(() => {
      setInputValue(stateSelect, 'Assam');
      setInputValue(districtInput, '');
    });
    expect(host.querySelector('[data-testid="state-rules-list"]').textContent).toContain('UNKNOWN:');

    // Switch state to Tamil Nadu -> unavailable PDF & expiring-soon warnings
    act(() => {
      setInputValue(stateSelect, 'Tamil Nadu');
    });
    expect(host.querySelector('[data-testid="state-rules-list"]').textContent).toContain(
      'UNAVAILABLE'
    );
    expect(host.querySelector('[data-testid="state-rules-list"]').textContent).toContain(
      'EXPIRING_SOON'
    );
  });

  it('supports crop-loss inventory, evidence ledger, chronology, printable summary, private-note gating, and consent/recovery flows', () => {
    const storage = createMemoryStorage();
    const { store } = renderTracker({ storage });

    // Enable consent first
    act(() => {
      host.querySelector('.clct-consent-box button').click();
    });

    // Tab 3: Inventory & Evidence
    act(() => {
      host.querySelector('#clct-tab-inventory_checklist').click();
    });

    const checklistBoxes = host.querySelectorAll('.clct-checklist-item input[type="checkbox"]');
    act(() => {
      checklistBoxes[0].click();
    });
    expect(host.querySelector('[data-testid="checklist-progress-card"]').textContent).toContain(
      '1 /'
    );

    const invForm = host.querySelector('#clct-panel-inventory_checklist form:first-of-type');
    const cropInput = invForm.querySelector('input[placeholder*="Soybean"]');
    const areaInput = invForm.querySelector('input[inputMode="decimal"]');
    const lossDateInput = invForm.querySelector('input[type="date"]');
    act(() => {
      setInputValue(cropInput, 'Soybean');
      setInputValue(areaInput, '2.0');
      setInputValue(lossDateInput, '2026-09-14');
      invForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="crop-inventory-list"]').textContent).toContain('Soybean');

    // Tab 4: Chronology & Private Notes
    act(() => {
      host.querySelector('#clct-tab-chronology').click();
    });
    const appForm = host.querySelector('#clct-panel-chronology form:first-of-type');
    const refInput = appForm.querySelector('input[placeholder*="PMFBY-MH"]');
    const authInput = appForm.querySelector('input[placeholder*="Notified Insurer"]');
    const filedDate = appForm.querySelector('input[type="date"]');
    act(() => {
      setInputValue(refInput, 'PMFBY-MH-2026-881');
      setInputValue(authInput, 'District Agriculture Office Nagpur');
      setInputValue(filedDate, '2026-09-16');
      appForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    const noteTextarea = host.querySelector('textarea[placeholder*="Taluka Agriculture Officer"]');
    const noteForm = noteTextarea.closest('form');
    act(() => {
      setInputValue(noteTextarea, 'Device-only private note: meet circle officer Tuesday');
      noteForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(host.querySelector('[data-testid="chronology-list"]').textContent).toContain(
      'PMFBY-MH-2026-881'
    );

    // Tab 5: Printable Summary (private notes excluded by default, included on opt-in)
    act(() => {
      host.querySelector('#clct-tab-summary').click();
    });
    const sheet = host.querySelector('[data-testid="printable-summary-sheet"]');
    expect(sheet.textContent).toContain('Soybean');
    expect(sheet.textContent).toContain('PMFBY-MH-2026-881');
    expect(sheet.textContent).not.toContain('meet circle officer Tuesday');

    const includeNotesToggle = host.querySelector('.clct-inline-check input[type="checkbox"]');
    act(() => {
      includeNotesToggle.click();
    });
    expect(sheet.textContent).toContain('meet circle officer Tuesday');
    expect(store.exportWorkspaceState().cropLossInventory).toHaveLength(1);
  });

  it('handles multilingual switching, plain-language & low-bandwidth modes, keyboard tab navigation, corrupted draft recovery, and review queue', () => {
    const storage = createMemoryStorage();
    setCropLossStorageConsent(true, storage, 'guest');
    saveCropLossWorkspaceState(
      { cropLossInventory: [{ id: 'inv-1', cropName: 'Cotton', channel: 'CROP_INSURANCE_PMFBY', season: 'KHARIF', seasonYear: '2026-27', cropStage: 'STANDING', perilType: 'HAILSTORM', status: 'RECORDED_LOCALLY' }] },
      { storage, actorId: 'guest' }
    );

    renderTracker({ storage });
    expect(host.querySelector('[data-testid="draft-recovery-banner"]')).toBeTruthy();

    // Multilingual switching + Plain-Language + Low-Bandwidth
    const langSelect = host.querySelector('select[aria-label="Language"]');
    act(() => {
      setInputValue(langSelect, 'hi');
    });
    expect(host.querySelector('h1').textContent).toContain('कृषि फसल-क्षति');

    act(() => {
      setInputValue(langSelect, 'bn');
    });
    expect(host.querySelector('h1').textContent).toContain('কৃষি ফসল-ক্ষতি');

    act(() => {
      setInputValue(langSelect, 'ta');
    });
    expect(host.querySelector('h1').textContent).toContain('வேளாண் பயிர் இழப்பு');

    act(() => {
      setInputValue(langSelect, 'en');
    });

    const toolbarCheckboxes = host.querySelectorAll('.clct-toolbar input[type="checkbox"]');
    act(() => {
      toolbarCheckboxes[0].click();
      toolbarCheckboxes[1].click();
    });
    expect(host.querySelector('main.clct-low-bandwidth')).toBeTruthy();

    // Keyboard tab navigation
    const firstTab = host.querySelector('#clct-tab-journey');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#clct-tab-routes_rules').getAttribute('aria-selected')).toBe('true');

    act(() => {
      host
        .querySelector('#clct-tab-routes_rules')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#clct-tab-glossary_review').getAttribute('aria-selected')).toBe(
      'true'
    );

    // Tab 6: Human Review Queue role gating & submission
    const reviewTextarea = host.querySelector(
      '#clct-panel-glossary_review textarea[placeholder*="missing state circular"]'
    );
    const reviewForm = reviewTextarea.closest('form');
    act(() => {
      setInputValue(reviewTextarea, 'Need current Rabi notification PDF URL for Nagpur');
      reviewForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[data-testid="review-queue-list"]').textContent).toContain(
      'Need current Rabi notification PDF URL'
    );

    // Unmount and test corrupted draft + loading states
    act(() => {
      root.unmount();
    });
    host.remove();
    storage.setItem(CROP_LOSS_COMPENSATION_STORAGE_KEY, '{broken-json');
    renderTracker({ storage });
    expect(host.querySelector('[data-testid="draft-corrupted-banner"]')).toBeTruthy();

    act(() => {
      root.unmount();
    });
    host.remove();
    renderTracker({ initialLoading: true });
    expect(host.querySelector('[data-testid="clct-loading-state"]')).toBeTruthy();

    // SSR static markup check
    const html = renderToStaticMarkup(
      <CropLossCompensationTrackerPage
        store={new CropLossCompensationStore()}
        storage={null}
        initialReferenceDate="2026-12-28"
      />
    );
    expect(html).toContain('Agricultural Crop-Loss Compensation Evidence');
    expect(html).toContain('Informational Guidance Only');
  });
});
