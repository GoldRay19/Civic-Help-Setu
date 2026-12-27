// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import route from '../../learn/routes/crz-classification-development-notice-explainer.js';
import { clearExplainerState } from './storage.js';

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
  clearExplainerState('workspace');
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter initialEntries={['/learn/crz-classification-development-notice-explainer']}>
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
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  root = null;
  host = null;
  clearExplainerState('workspace');
  localStorage.clear();
});

describe('CrzClassificationExplainer UI & LearnRoutes integration (#3312)', () => {
  it('mounts via LearnRoutes with single H1, verified official links, labelled controls, and zero initial localStorage writes', () => {
    expect(route[0].path).toBe('crz-classification-development-notice-explainer');
    expect(all('h1')).toHaveLength(1);
    expect(host.textContent).toContain('No Parcel-Level Legal Determinations');
    expect(host.textContent).toContain('Active Cyclone, Storm Surge, or Coastal Flooding Alert');

    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.hostname).toMatch(/\.(gov|nic|res)\.in$/);
      expect(link.rel).toContain('noreferrer');
    });

    expect(all('input,select,textarea').every((el) => el.labels && el.labels.length > 0)).toBe(
      true,
    );
    expect(localStorage.length).toBe(0);
  });

  it('explains CRZ categories and CZMP map scale / 2011-vs-2019 limits', () => {
    clickButton('CRZ-IIIA — Rural Coastal Areas');
    expect(host.textContent).toContain('2,161 persons per sq km');
    expect(host.textContent).toContain('50 metres from HTL');

    setField(host.querySelector('#crze-czmp-edition'), 'interim_2011');
    setField(host.querySelector('#crze-survey-year'), '2016');
    expect(host.textContent).toContain('0.5 mm boundary line spans 12.5 m');
    expect(host.textContent).toContain('200 m NDZ in CRZ-III');
    expect(host.textContent).toContain('Parcel-level determination supported: No');
  });

  it('provides location-sensitive official source links without parcel-level legal determinations', () => {
    clickButton('2. Location & Official Sources');
    setField(host.querySelector('#crze-state-select'), 'kerala');
    expect(host.textContent).toContain('Kerala Coastal Zone Management Authority (KCZMA)');
    expect(
      all('#crze-panel-location_sources a[target="_blank"]').some((a) =>
        a.href.startsWith('https://www.keralaczma.gov.in'),
      ),
    ).toBe(true);
    expect(host.textContent).toContain('Why This Is Not a Parcel-Level Legal Determination');

    setField(host.querySelector('#crze-locality-note'), 'Vypeen harbour email test@example.org');
    expect(host.textContent).toContain('[REDACTED-EMAIL]');
  });

  it('distinguishes draft proposals, approved plans, and final permissions and filters examples', () => {
    clickButton('3. Draft vs Approved vs Final');

    act(() => {
      host.querySelector('#crze-sig-czmp').click();
    });
    expect(host.textContent).toContain('Approved Plan (MoEF&CC-Approved CZMP)');
    expect(host.textContent).toContain('NOT permission to build');

    act(() => {
      host.querySelector('#crze-sig-czmp').click();
      host.querySelector('#crze-sig-clearance').click();
    });
    expect(host.textContent).toContain('Final Permission / Prior CRZ Clearance Order');

    setField(host.querySelector('#crze-notice-provenance'), 'official_portal');
    expect(host.textContent).not.toContain('[Illustrative Demo]');
    expect(host.textContent).toContain('CRZ Notification, 2019');

    setField(host.querySelector('#crze-notice-provenance'), 'illustrative_demo');
    expect(host.textContent).toContain('[Illustrative Demo]');
  });

  it('tracks checklist progress, enforces PII/safety guards, exports files, and clears local draft', () => {
    const blobs = [];
    const NativeURL = URL;
    class FakeURL extends NativeURL {
      static createObjectURL(blob) {
        blobs.push(blob);
        return 'blob:crze-test';
      }
      static revokeObjectURL() {}
    }
    vi.stubGlobal('URL', FakeURL);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    clickButton('4. Notice Response Checklist');
    const checkboxes = all('#crze-panel-checklist_brief input[type="checkbox"]');
    expect(checkboxes).toHaveLength(10);
    act(() => {
      checkboxes[0].click();
      checkboxes[3].click();
    });
    expect(host.textContent).toContain('(2/10 · 20%)');
    expect(localStorage.length).toBe(1);

    setField(host.querySelector('#crze-draft-notice-ref'), 'MCZMA/CZMP-2019/Sheet MH-41');
    setField(
      host.querySelector('#crze-draft-observations'),
      'Plot is legally exempt from CRZ without clearance.',
    );
    clickButton('Generate Response Brief');
    expect(host.textContent).toContain('Do not assert parcel-level legal determinations');

    setField(
      host.querySelector('#crze-draft-observations'),
      'Reach test@example.org about mangrove buffer.',
    );
    clickButton('Generate Response Brief');
    expect(host.textContent).toContain('email');

    setField(
      host.querySelector('#crze-draft-observations'),
      'Published 1:25,000 sheet omits traditional boat-landing access path near Ward 4.',
    );
    setField(
      host.querySelector('#crze-draft-questions'),
      'Please clarify whether 1:4,000 cadastral overlay is available for inspection.',
    );
    clickButton('Generate Response Brief');

    const pre = host.querySelector('.crze-pre');
    expect(pre).toBeTruthy();
    expect(pre.textContent).toContain('CRZ PUBLIC-NOTICE RESPONSE & AUTHORITY CLARIFICATION BRIEF');
    expect(pre.textContent).toContain('MCZMA/CZMP-2019/Sheet MH-41');

    clickButton('Export Checklist & Sources (CSV)');
    clickButton('Download Brief (TXT)');
    expect(blobs.length).toBe(2);

    clickButton('Clear Local Draft');
    expect(localStorage.length).toBe(0);
  });

  it('filters authority directory and supports keyboard arrow/Home/End navigation across tabs', () => {
    clickButton('5. Authority Directory');
    setField(host.querySelector('#crze-authority-search'), 'public hearings');
    expect(host.textContent).toContain('State Pollution Control Boards');
    expect(host.textContent).not.toContain('National Green Tribunal');

    const dirLinks = all('#crze-panel-authority_directory a[target="_blank"]');
    expect(dirLinks.length).toBeGreaterThan(0);
    dirLinks.forEach((link) => {
      expect(link.protocol).toBe('https:');
      expect(link.hostname).toMatch(/\.(gov|nic|res)\.in$/);
    });

    const firstTab = host.querySelector('#crze-tab-categories_maps');
    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#crze-tab-location_sources').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#crze-tab-location_sources')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#crze-tab-authority_directory').getAttribute('aria-selected')).toBe(
      'true',
    );
    act(() => {
      host
        .querySelector('#crze-tab-authority_directory')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#crze-tab-categories_maps').getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
