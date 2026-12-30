// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/public-drinking-water-test-report-navigator';
import { LOCAL_AUTHORITIES, OFFICIAL_SOURCES, validateOfficialSources } from './sources.js';
import { LOCATION_CHECKLIST, PATHWAYS, buildSummaryDraft } from './guideData.js';

let root;

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

async function mountNavigator() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { default: Navigator } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Navigator />
      </MemoryRouter>,
    );
  });
  return host;
}

function setFieldValue(node, value) {
  const proto =
    node.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : node.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    if (setter) setter.call(node, value);
    else node.value = value;
    node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('official sources registry', () => {
  it('contains valid HTTPS links, metadata, and resolved authority source ids', () => {
    expect(validateOfficialSources(OFFICIAL_SOURCES, LOCAL_AUTHORITIES)).toEqual([]);
  });

  it('flags invalid URLs and broken authority references', () => {
    const issues = validateOfficialSources(
      [
        {
          id: 'bad-http',
          title: 'Bad',
          authority: 'Example',
          url: 'http://example.com',
          lastChecked: '2026-12-30',
          note: 'Invalid scheme',
        },
      ],
      [{ id: 'test-state', sourceIds: ['missing-id'] }],
    );
    expect(issues.length).toBe(2);
  });
});

describe('buildSummaryDraft', () => {
  it('labels test requests as unverified suspected concerns', () => {
    const draft = buildSummaryDraft({
      pathwayId: 'request_test',
      authorityLabel: 'NCT of Delhi',
      ward: 'Ward 9',
      locality: 'Near park standpost',
      sourceTypeLabel: 'Public street tap / standpost',
      observedDate: '2026-12-30',
      observationNote: 'Water looked cloudy after morning supply.',
      existingReportRef: '',
      locationChecks: ['loc-ward'],
      followUpChecks: [],
    });
    expect(draft).toContain('REQUEST FOR PUBLIC DRINKING-WATER QUALITY TESTING');
    expect(draft).toContain('SUSPECTED CONCERN — UNVERIFIED');
    expect(draft).toContain('Ward 9');
  });

  it('builds a separate existing-report request draft', () => {
    const draft = buildSummaryDraft({
      pathwayId: 'access_report',
      authorityLabel: 'Karnataka',
      ward: 'Ward 42',
      locality: 'Market road',
      sourceTypeLabel: 'Public street tap / standpost',
      observedDate: '2026-12-20',
      observationNote: '',
      existingReportRef: 'Report #123',
      locationChecks: [],
      followUpChecks: ['rep-fu-scope'],
    });
    expect(draft).toContain('REQUEST FOR EXISTING PUBLIC DRINKING-WATER TEST REPORT');
    expect(draft).toContain('Report #123');
    expect(draft).not.toContain('SUSPECTED CONCERN — UNVERIFIED');
  });
});

describe('PublicWaterTestReportNavigator UI', () => {
  it('exposes separate pathways for requesting a test and obtaining an existing report', async () => {
    const host = await mountNavigator();
    const requestTab = host.querySelector('#tab-request-test');
    const reportTab = host.querySelector('#tab-access-report');

    expect(requestTab.getAttribute('aria-selected')).toBe('true');
    expect(reportTab.getAttribute('aria-selected')).toBe('false');
    expect(host.querySelector('#panel-pathway').textContent).toContain(
      PATHWAYS.request_test.purpose,
    );

    act(() => reportTab.click());

    expect(requestTab.getAttribute('aria-selected')).toBe('false');
    expect(reportTab.getAttribute('aria-selected')).toBe('true');
    expect(host.querySelector('#panel-pathway').textContent).toContain(
      PATHWAYS.access_report.purpose,
    );
    expect(host.querySelector('pre.pwtr-nav__draft').textContent).toContain(
      'REQUEST FOR EXISTING PUBLIC DRINKING-WATER TEST REPORT',
    );
  });

  it('clearly distinguishes suspected concerns from verified test results and explains report fields', async () => {
    const host = await mountNavigator();
    expect(host.textContent).toContain('Suspected Concern (Unverified)');
    expect(host.textContent).toContain('Verified Test Result (Lab Report)');
    expect(host.textContent).toContain('boiling does NOT remove heavy metals');
    expect(host.textContent).toContain('Sample ID / Lab Report Number');
    expect(host.textContent).toContain('Collection Date vs Report Date');
    expect(host.textContent).toContain('Qualifiers (BDL / ND / Pending)');
  });

  it('updates checklists, draft summary, and local authority channels interactively', async () => {
    const host = await mountNavigator();
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const checkboxes = host.querySelectorAll('.pwtr-nav__checklist input[type="checkbox"]');
    expect(checkboxes.length).toBe(
      LOCATION_CHECKLIST.length + PATHWAYS.request_test.followUpChecklist.length,
    );

    act(() => checkboxes[0].click());
    setFieldValue(host.querySelector('#pwtr-ward'), 'Ward 12');
    setFieldValue(host.querySelector('#pwtr-locality'), 'Main bazaar standpost');
    setFieldValue(host.querySelector('#pwtr-observation'), 'Muddy colour observed at 7 am.');
    setFieldValue(host.querySelector('#pwtr-authority-select'), 'delhi');

    expect(host.querySelector('a[href="tel:1916"]')).toBeTruthy();
    expect(host.textContent).toContain('Delhi Jal Board (DJB)');

    const draftText = host.querySelector('pre.pwtr-nav__draft').textContent;
    expect(draftText).toContain('Authority / Area: NCT of Delhi');
    expect(draftText).toContain('Ward 12');
    expect(draftText).toContain('1 of 7 location details');

    await act(async () => {
      [...host.querySelectorAll('button')]
        .find((button) => button.textContent.includes('Copy summary'))
        .click();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="status"]').textContent).toContain('copied');

    act(() => {
      [...host.querySelectorAll('button')]
        .find((button) => button.textContent.includes('Reset'))
        .click();
    });
    expect(host.querySelector('#pwtr-ward').value).toBe('');
    expect(host.querySelector('pre.pwtr-nav__draft').textContent).toContain(
      '0 of 7 location details',
    );
  });
});
