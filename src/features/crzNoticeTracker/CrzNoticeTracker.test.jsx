// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import route from '../../learn/routes/crz-notice-participation-tracker';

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

function clickTab(tabId) {
  act(() => {
    find(`#crz-tab-${tabId}`).click();
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: CrzNoticeTracker } = await route[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <CrzNoticeTracker />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  root = null;
  container = null;
});

describe('CrzNoticeTracker UI (#5476)', () => {
  it('shows non-inference disclaimer, duplicate project name warning, provenance metadata, and record distinction', () => {
    expect(find('.crz-callout--fixture').textContent).toContain('Synthetic sample data — not a real CRZ notice');
    expect(find('.crz-callout--fixture').textContent).toContain('fictional test fixtures');
    expect(find('.crz-storage-status').textContent).toContain('if storage is blocked');
    const nonInference = find('.crz-callout--non-inference').textContent;
    expect(nonInference).toContain('Never infer environmental approval');
    expect(nonInference).toContain('undetermined_from_single_notice');

    const duplicate = find('.crz-callout--duplicate').textContent;
    expect(duplicate).toContain('Duplicate Project Name Alert');
    expect(duplicate).toContain('MCZMA/PORTS/CRZ-DEL/2026/902');

    const meta = find('.crz-meta-card').textContent;
    expect(meta).toContain('2026-10-01');
    expect(meta).toContain('2026-11-25');
    expect(meta).toContain('Extended from 2026-10-31');
    expect(meta).toContain('SPCB/CRZ/2026/418-C');
    expect(meta).toContain('CRZ-MH-RATNAGIRI');
    expect(meta).toContain('2026-12-20T09:30:00Z');

    const counts = find('.crz-category-counts').textContent;
    expect(counts).toContain('Draft notification: 1');
    expect(counts).toContain('Project document: 2');
    expect(counts).toContain('Final decision: 0');
    expect(counts).toContain('Public comment: 1');
  });

  it('supports multilingual plain-language summaries and filtering by record category', () => {
    setValue(find('#crz-language-select'), 'hi');
    expect(find('.crz-callout--fixture').textContent).toContain('काल्पनिक नमूना डेटा');
    expect(find('h1').textContent).toContain('सार्वजनिक CRZ नोटिस');
    expect(find('.crz-summary-box').textContent).toContain('मिरकरवाड़ा बंदरगाह');

    setValue(find('#crz-language-select'), 'en');
    setValue(find('#crz-category-filter'), 'project_document');
    const cards = all('.crz-doc-card');
    expect(cards).toHaveLength(2);
    expect(cards[0].textContent).toContain('Replaced by:');
    expect(cards[1].textContent).toContain('Replaces:');
  });

  it('displays multiple hearing locations, reschedules, corrigenda, and extensions in Updates tab', () => {
    clickTab('updates');
    const panel = find('#crz-panel-updates').textContent;
    expect(panel).toContain('Multiple active hearing locations scheduled (2)');
    expect(panel).toContain('Mirkarwada Harbour Fisherfolk Shed');
    expect(panel).toContain('Rescheduled / Superseded');
    expect(panel).toContain('Corrigendum 418-A');
    expect(panel).toContain('Comment deadline extended to 2026-11-25');
  });

  it('organizes concerns across domains, keeps duplicate project drafts isolated, and exports redacted packets without private notes', async () => {
    const blobs = [];
    const NativeURL = URL;
    class FakeURL extends NativeURL {
      static createObjectURL(blob) {
        blobs.push(blob);
        return 'blob:crz-test';
      }
      static revokeObjectURL() {}
    }
    vi.stubGlobal('URL', FakeURL);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    clickTab('concerns');
    setValue(find('#crz-concern-domain'), 'livelihood');
    setValue(find('#crz-concern-observation'), 'Net drying yard narrowed near Plot 112/B.');
    setValue(find('#crz-concern-request'), 'Preserve monsoon boat berthing access.');
    act(() => {
      find('#crz-panel-concerns form button[type="submit"]').click();
    });
    expect(find('.crz-domain-grid').textContent).toContain('Net drying yard narrowed near Plot 112/B.');

    // Add hearing-ready evidence item
    setValue(find('#crz-evidence-title'), 'Sheet MH-41 mooring check');
    setValue(find('#crz-evidence-ref'), 'CZMP Sheet MH-41 p.4');
    setValue(find('#crz-evidence-privacy'), 'redacted_for_hearing');
    act(() => {
      all('#crz-panel-concerns form button[type="submit"]')[1].click();
    });
    expect(find('.crz-evidence-list').textContent).toContain('Sheet MH-41 mooring check');

    // Save versioned draft and export redacted packet
    clickTab('draft');
    setValue(find('#crz-draft-summary'), 'Verify Plot 112/B access; email test@example.org');
    setValue(find('#crz-draft-action'), 'Conduct joint site inspection.');
    setValue(find('#crz-draft-private-notes'), 'PRIVATE_COORDINATOR_PHONE_9876543210');
    act(() => {
      find('#crz-panel-draft form button[type="submit"]').click();
    });
    expect(find('.crz-version-list').textContent).toContain('v1 · Initial community comment');

    const exportTxtBtn = all('#crz-panel-draft button').find((b) =>
      b.textContent.includes('(TXT)'),
    );
    act(() => {
      exportTxtBtn.click();
    });
    expect(blobs.length).toBeGreaterThanOrEqual(1);
    const exportedText = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsText(blobs[0]);
    });
    expect(exportedText).toContain('Anonymous / Identity Protected');
    expect(exportedText).not.toContain('PRIVATE_COORDINATOR_PHONE');
    expect(exportedText).not.toContain('test@example.org');

    // Switch to duplicate project name docket and verify drafts/concerns do not leak across dockets
    setValue(find('#crz-notice-select'), 'crz-ratnagiri-jetty-p2');
    expect(find('#crz-panel-draft').textContent).toContain('No saved draft versions for this docket yet.');
  });
});
