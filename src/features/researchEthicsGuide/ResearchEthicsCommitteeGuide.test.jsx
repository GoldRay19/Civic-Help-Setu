// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ResearchEthicsCommitteeGuide from './ResearchEthicsCommitteeGuide.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (sel) => container.querySelector(sel);
const all = (sel) => [...container.querySelectorAll(sel)];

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

function click(el) {
  act(() => {
    el.click();
  });
}

function submitForm(form) {
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ResearchEthicsCommitteeGuide {...props} />
      </MemoryRouter>,
    );
  });
  await flushPromises();
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  vi.restoreAllMocks();
  root = null;
  container = null;
});

describe('ResearchEthicsCommitteeGuide integration tests (#6216)', () => {
  it('supports primary journey: institution config, pathways, checklists, query guide, local tracker, privacy guard, and glossary', async () => {
    await mount();

    expect(all('h1')).toHaveLength(1);
    expect(container.textContent).toContain('Approval Before Research');
    expect(container.textContent).toContain('Not Universal Rules or Official Approval');
    expect(container.textContent).toContain('Privacy Safeguard');

    // Meeting calendar is NOT fabricated on default template
    expect(container.textContent).toContain('Calendar status (Not published)');

    // Switch institution template
    const tplSelect = find('#reg-template-select');
    setValue(tplSelect, 'biomedical-health-sciences-template');
    expect(container.textContent).toContain('IEC-BHR');

    // Customize institution details locally
    const editBtn = all('button').find((b) => b.textContent.includes('Configure custom institution'));
    click(editBtn);
    setValue(find('#reg-cfg-inst'), 'National Public University');
    setValue(find('#reg-cfg-comm'), 'University Ethics Board');
    setValue(find('#reg-cfg-jur'), 'Karnataka, India');
    setValue(find('#reg-cfg-url'), 'https://npu.ac.in/ethics-sop');
    submitForm(find('form'));
    expect(container.textContent).toContain('National Public University');
    expect(container.textContent).toContain('University Ethics Board');
    expect(container.textContent).toContain('https://npu.ac.in/ethics-sop');

    // Pathway separation on Overview
    const amendBtn = all('.reg-pathway-btn').find((b) => b.textContent.includes('Protocol Amendment'));
    click(amendBtn);
    expect(container.textContent).toContain('Tracked-changes (redlined) version');

    // Navigate to Checklists tab and tick an item
    click(find('#reg-tab-checklists'));
    expect(container.textContent).toContain('Participant Information Sheet (PIS)');
    expect(container.textContent).toContain('Consent & Assent Materials');
    expect(container.textContent).toContain('Protocol & Governance Documents');
    const firstCheck = find('#reg-panel-checklists input[type="checkbox"]');
    click(firstCheck);
    expect(firstCheck.checked).toBe(true);

    // Navigate to Query Response tab
    click(find('#reg-tab-query'));
    expect(container.textContent).toContain('Suggested Point-by-Point Response Table Format');

    // Navigate to Local Tracker tab: track baseline + amended version
    click(find('#reg-tab-tracker'));
    setValue(find('#reg-app-ref'), 'IEC-2026-DEPT-042');
    const docForm = find('#reg-doc-version').closest('form');
    setValue(find('#reg-doc-version'), 'Protocol v1.0');
    setValue(find('#reg-doc-stage'), 'approved');
    submitForm(docForm);

    setValue(find('#reg-doc-version'), 'Protocol v1.1-amend1');
    setValue(find('#reg-doc-stage'), 'amended');
    setValue(find('#reg-doc-note'), 'Added local-language PIS');
    submitForm(docForm);
    expect(container.textContent).toContain('Amendment Version Comparison');
    expect(container.textContent).toContain('Protocol v1.0');
    expect(container.textContent).toContain('Protocol v1.1-amend1');

    // Privacy guard blocks identifiable participant data
    setValue(find('#reg-doc-version'), 'Protocol v1.2 patient name Rahul');
    submitForm(docForm);
    expect(container.textContent).toContain('Privacy check blocked this entry');

    // Add submission milestone
    const msForm = find('#reg-ms-type').closest('form');
    setValue(find('#reg-ms-type'), 'amendment_submitted');
    setValue(find('#reg-ms-date'), '2026-12-27');
    setValue(find('#reg-ms-ref'), 'AMD-2026-01');
    submitForm(msForm);
    expect(container.textContent).toContain('Amendment submitted');
    expect(container.textContent).toContain('AMD-2026-01');

    // Glossary search
    click(find('#reg-tab-glossary'));
    setValue(find('#reg-glossary-search'), 'quorum');
    expect(container.textContent).toContain('Quorum');
    expect(container.textContent).not.toContain('Protocol Deviation');
  });

  it('surfaces superseded, stale, unavailable, and explicit metadata fields in Sources & History', async () => {
    await mount();
    click(find('#reg-tab-sources'));
    const text = container.textContent;
    expect(text).toContain('Superseded');
    expect(text).toContain('Stale — re-verify');
    expect(text).toContain('Unavailable');
    expect(text).toContain('Jurisdiction');
    expect(text).toContain('Effective date');
    expect(text).toContain('Publication date');
    expect(text).toContain('Last-verified date');
    expect(text).toContain('icmr-legacy-2006-pointer');
    expect(text).toContain('Policy Version History & Review Dates');

    // Filter to superseded only
    setValue(find('#reg-src-status'), 'superseded');
    expect(find('#reg-panel-sources').textContent).toContain('ICMR Ethical Guidelines (Historical 2006 Edition Reference)');
    expect(find('#reg-panel-sources').textContent).not.toContain('University Grants Commission (UGC)');
  });

  it('renders error, empty, stale-data, unavailable-source, and loading states with recovery actions', async () => {
    await mount({ initialLoading: true });
    expect(container.textContent).toContain('Loading source metadata');
    act(() => root.unmount());
    container.remove();

    await mount({ sourceMode: 'error' });
    expect(container.textContent).toContain('Source retrieval failed');
    const retryBtn = all('button').find((b) => b.textContent.includes('Retry source retrieval'));
    expect(retryBtn).not.toBeUndefined();
    click(retryBtn);
    await flushPromises();
    expect(container.textContent).not.toContain('Source retrieval failed');
    act(() => root.unmount());
    container.remove();

    await mount({ sourceMode: 'empty' });
    expect(container.textContent).toContain('No source records available');
    act(() => root.unmount());
    container.remove();

    await mount({ sourceMode: 'stale' });
    expect(container.textContent).toContain('Stale source metadata');
    act(() => root.unmount());
    container.remove();

    await mount({ sourceMode: 'unavailable' });
    expect(container.textContent).toContain('Sources unavailable');
  });

  it('displays official meeting calendar table only when officially published with valid URL', async () => {
    await mount({
      meetingCalendarOverride: {
        status: 'officially_published',
        sourceUrl: 'https://example-university.ac.in/ethics-calendar-2027',
        lastVerifiedDate: '2026-12-27',
        sessions: [
          {
            id: 'sess-1',
            label: 'January 2027 IEC Meeting',
            submissionCutoff: '2027-01-05',
            meetingDate: '2027-01-22',
          },
        ],
      },
    });
    expect(container.textContent).toContain('Officially published calendar');
    expect(container.textContent).toContain('January 2027 IEC Meeting');
    expect(container.textContent).toContain('2027-01-22');
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', async () => {
    await mount();
    const firstTab = find('#reg-tab-overview');
    act(() => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(find('#reg-tab-checklists').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#reg-tab-checklists').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(find('#reg-tab-glossary').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#reg-tab-glossary').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(find('#reg-tab-overview').getAttribute('aria-selected')).toBe('true');

    act(() => {
      find('#reg-tab-overview').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(find('#reg-tab-glossary').getAttribute('aria-selected')).toBe('true');
  });
});
