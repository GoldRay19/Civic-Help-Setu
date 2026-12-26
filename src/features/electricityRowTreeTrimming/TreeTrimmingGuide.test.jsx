// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import routes from '../../learn/routes/electricity-row-tree-trimming-guide';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

const find = (selector) => container.querySelector(selector);
const all = (selector) => [...container.querySelectorAll(selector)];

function clickButton(label) {
  const button = all('button').find((btn) => btn.textContent.trim() === label);
  expect(button, `Expected button "${label}"`).toBeTruthy();
  act(() => button.click());
}

function setControlValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

beforeEach(async () => {
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  const { default: Guide } = await routes[0].load();
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <Guide />
      </MemoryRouter>,
    );
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('TreeTrimmingGuide component (#5501)', () => {
  it('mounts from learn route registry with accessible heading, labels, keyboard table regions, and safe external links', () => {
    expect(routes[0].path).toBe('electricity-row-tree-trimming-guide');
    expect(all('h1').length).toBe(1);
    expect(find('section[lang="en"]')).toBeTruthy();

    // Every input, select, and textarea must be programmatically labeled.
    for (const el of all('input, select, textarea')) {
      const hasLabel = (el.labels && el.labels.length > 0) || Boolean(el.getAttribute('aria-label'));
      expect(hasLabel, `Unlabeled control: ${el.outerHTML}`).toBe(true);
    }

    // Scrollable tracker tables must expose keyboard focus and accessible region labels.
    const scrollRegions = all('.ert-table-scroll');
    expect(scrollRegions).toHaveLength(2);
    for (const region of scrollRegions) {
      expect(region.getAttribute('tabindex')).toBe('0');
      expect(region.getAttribute('role')).toBe('region');
      expect(region.getAttribute('aria-label')).toBeTruthy();
    }

    // All external links use HTTPS and safe rel attributes.
    const externalLinks = all('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThanOrEqual(6);
    for (const link of externalLinks) {
      expect(link.href.startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }

    // Official source metadata, permission locator, and complaint channels visible on page.
    const text = container.textContent;
    expect(text).toContain('Jurisdiction');
    expect(text).toContain('Effective date');
    expect(text).toContain('Verification status');
    expect(text).toContain('How to locate Tree Authority permissions & public consultation records');
    expect(text).toContain('Official Complaint & Grievance Channels by Issue Type');
    expect(text).toContain('https://www.indiacode.nic.in/handle/123456789/15362');
    expect(text).toContain('https://powermin.gov.in/en/content/transmission');
    expect(text).toContain('https://cea.nic.in/wp-content/uploads/notification/2023/06/CEA_Safety_Regulations_2023.pdf');
    expect(text).toContain('https://forest.delhi.gov.in/');
  });

  it('displays critical non-obstruction alert for emergency hazard scenarios', () => {
    clickButton('Emergency hazard repair');
    const banner = find('.ert-safety-banner');
    expect(banner.getAttribute('role')).toBe('alert');
    expect(banner.classList.contains('ert-safety-critical')).toBe(true);
    expect(banner.textContent).toContain('Never obstruct emergency repairs or hazardous work');
    expect(find('#ert-results').textContent).toContain('Emergency / hazardous work — do not obstruct');
    expect(find('#ert-results').textContent).toContain('Emergency or life-safety work may proceed under safety rules');
  });

  it('refuses to conclude authorized or unauthorized when permit record is missing and shows transmission RoW compensation context', () => {
    clickButton('Missing permit record');
    const resultsText = find('#ert-results').textContent;
    expect(resultsText).toContain('never concludes that tree trimming or removal is authorized or unauthorized');
    expect(resultsText).toContain('Cannot determine authorization — relevant permit record is missing');
    expect(resultsText).toContain('Missing permit record');
    expect(resultsText).toContain('Selected jurisdiction provenance');
    expect(container.textContent).toContain('200% of land value for the tower base');
  });

  it('surfaces changed work dates and incomplete tree inventories', () => {
    clickButton('Changed work date');
    expect(find('#ert-results').textContent).toContain('Work date changed from published notice');
    expect(find('#ert-results').textContent).toContain('2026-12-20 · 2026-12-27');

    clickButton('Incomplete tree inventory');
    expect(find('#ert-results').textContent).toContain('Incomplete tree inventory');
    expect(find('#ert-results').textContent).toContain('notice=5 · observed=9');
  });

  it('handles multiple agencies and tracks utility and local authority responses separately', () => {
    clickButton('Multiple agencies involved');
    expect(find('#ert-results').textContent).toContain('Multiple agencies involved — track separately');

    const tables = all('table.ert-table');
    expect(tables.length).toBe(2);

    clickButton('Add utility response entry');
    expect(all('table.ert-table')[0].querySelectorAll('tbody tr').length).toBe(2);
    expect(all('table.ert-table')[1].querySelectorAll('tbody tr').length).toBe(1);

    clickButton('Add local authority response entry');
    expect(all('table.ert-table')[1].querySelectorAll('tbody tr').length).toBe(2);
  });

  it('masks private property location details live and in the redacted summary preview and writes no storage', () => {
    const areaTextarea = all('textarea')[0];
    setControlValue(areaTextarea, 'Near House No. 18A, GPS 28.6139, 77.2090, contact 9876543210');
    expect(container.textContent).toContain('Private marker(s) detected');

    clickButton('Review notice & generate query notes');

    const summaryText = find('.ert-pre').textContent;
    expect(summaryText).toContain('[REDACTED-PRIVATE-REF]');
    expect(summaryText).toContain('[REDACTED-COORDS]');
    expect(summaryText).toContain('[REDACTED-PHONE]');
    expect(summaryText).not.toContain('18A');
    expect(summaryText).not.toContain('28.6139');
    expect(summaryText).not.toContain('9876543210');

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('supports multilingual switching across English, Hindi, and Marathi including source cards and table headers', () => {
    const langSelect = find('#ert-lang');
    setControlValue(langSelect, 'hi');
    expect(find('section.ert-guide').getAttribute('lang')).toBe('hi');
    expect(find('h1').textContent).toContain('सार्वजनिक विद्युत राइट-ऑफ-वे');
    expect(container.textContent).toContain('विद्युत अधिनियम, 2003');
    expect(all('table.ert-table th').at(-1).textContent).toBe('कार्रवाई');

    setControlValue(langSelect, 'mr');
    expect(find('section.ert-guide').getAttribute('lang')).toBe('mr');
    expect(find('h1').textContent).toContain('सार्वजनिक वीज राईट-ऑफ-वे');
    expect(container.textContent).toContain('विद्युत कायदा, 2003');
    expect(all('table.ert-table th').at(-1).textContent).toBe('कृती');

    setControlValue(langSelect, 'en');
    expect(find('section.ert-guide').getAttribute('lang')).toBe('en');
    expect(all('table.ert-table th').at(-1).textContent).toBe('Action');
  });

  it('toggles and resets checklist items and clears form state', () => {
    const checklistSection = all('fieldset').find((fs) =>
      fs.textContent.includes('Documents to request'),
    );
    const firstBox = checklistSection.querySelector('input[type="checkbox"]');
    act(() => firstBox.click());
    expect(checklistSection.querySelector('[role="status"]').textContent).toContain('1 / 10');

    clickButton('Reset checklist');
    expect(firstBox.checked).toBe(false);
    expect(checklistSection.querySelector('[role="status"]').textContent).toContain('0 / 10');

    clickButton('Missing permit record');
    expect(find('#ert-results')).toBeTruthy();
    clickButton('Clear form');
    expect(find('#ert-results')).toBeNull();
  });
});
