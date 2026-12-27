// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ForestRightsHearingWorkspace from './ForestRightsHearingWorkspace.jsx';
import { clearWorkspaceState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

const find = (sel) => host.querySelector(sel);
const all = (sel) => [...host.querySelectorAll(sel)];
const byText = (sel, re) => all(sel).find((el) => re.test(el.textContent));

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

async function mountWorkspace() {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ForestRightsHearingWorkspace />
      </MemoryRouter>,
    );
  });
}

describe('ForestRightsHearingWorkspace integration (#6205)', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  afterEach(() => {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    if (host) {
      host.remove();
      host = null;
    }
    clearWorkspaceState();
  });

  it('supports the primary preparation journey and exposes no file upload inputs', async () => {
    await mountWorkspace();
    expect(find('input[type="file"]')).toBeNull();
    expect(find('h1')?.textContent).toContain('Forest Rights Claim Community Hearing');
    expect(host.textContent).toContain('Individual and Community Claims Are Not Interchangeable');

    // Open CFR checklist via pathway card button
    const openButtons = all('button').filter((b) => /Open checklist/i.test(b.textContent));
    expect(openButtons.length).toBe(3);
    act(() => openButtons[2].click());
    expect(host.textContent).toContain('Document Checklist — CFR');

    // Toggle first checkbox item
    const firstCheck = find('#chk-cfr-form-c');
    expect(firstCheck).toBeTruthy();
    act(() => firstCheck.click());
    expect(firstCheck.checked).toBe(true);
    expect(host.textContent).toContain('Completed locally: 1 /');

    // Adapt meeting template
    const agenda = find('#frhw-mt-agenda');
    setValue(agenda, 'Updated local Gram Sabha agenda');
    expect(agenda.value).toContain('Updated local Gram Sabha agenda');
  });

  it('handles failed source retrieval, unavailable state, and recovery back to national baseline', async () => {
    await mountWorkspace();
    const modeSelect = find('#frhw-source-mode');

    setValue(modeSelect, 'error');
    expect(find('[role="alert"]')?.textContent).toContain('Source retrieval failed');

    const fallbackBtn = byText('button', /Use National Framework baseline/i);
    act(() => fallbackBtn.click());
    expect(find('#frhw-jurisdiction').value).toBe('national');

    setValue(modeSelect, 'unavailable');
    expect(host.textContent).toContain('Local state source unavailable');
  });

  it('shows corrected, superseded, and stale records in Sources & Glossary tab', async () => {
    await mountWorkspace();
    setValue(find('#frhw-jurisdiction'), 'jharkhand');
    act(() => byText('[role="tab"]', /Sources & Glossary/i).click());

    expect(host.textContent).toContain('Archived Jharkhand Filing Format Reference (Superseded)');
    expect(host.textContent).toContain('src-fra-rules-2012-amendment');

    // Filter glossary
    setValue(find('#frhw-glossary-search'), 'Nistar');
    expect(host.textContent).toContain('Nistar');
  });

  it('supports keyboard navigation across workspace tabs', async () => {
    await mountWorkspace();
    const pathwaysTab = find('#frhw-tab-pathways');
    pathwaysTab.focus();

    act(() => {
      pathwaysTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#frhw-tab-checklist').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#frhw-tab-checklist').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(find('#frhw-tab-sources').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#frhw-tab-sources').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(pathwaysTab.getAttribute('aria-selected')).toBe('true');
  });

  it('redacts sensitive data on save and analyzes overlapping claim scenarios', async () => {
    await mountWorkspace();
    act(() => byText('[role="tab"]', /Dates, Notices & Overlaps/i).click());

    setValue(find('#frhw-clm-ref'), 'FRA-2026-0777');
    setValue(find('#frhw-clm-sub'), '2026-11-01');
    setValue(find('#frhw-clm-notes'), 'Claimant: Hidden Name 9876543210');
    expect(find('[role="alert"]')?.textContent).toContain('Redaction warning');

    act(() => find('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    const table = find('table');
    expect(table.textContent).toContain('FRA-****-777');
    expect(table.textContent).not.toContain('Hidden Name');
    expect(table.textContent).not.toContain('9876543210');

    // Load overlapping claims scenario
    act(() => byText('button', /Individual Plot \(IFR\) Located Within a Proposed CFR Area/i).click());
    expect(host.textContent).toContain('Separate IFR (Form A) and CFR (Form C) Claims Detected');
  });

  it('displays regional translation review notice when switching language', async () => {
    await mountWorkspace();
    setValue(find('#frhw-language'), 'hi');
    expect(host.textContent).toContain('हिन्दी शब्दावली समीक्षा हेतु चिह्नित है');
  });
});
