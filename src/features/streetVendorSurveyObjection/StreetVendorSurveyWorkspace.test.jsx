// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearCaseOffline } from './caseEngine.js';
import StreetVendorSurveyWorkspace from './StreetVendorSurveyWorkspace.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function clickButtonByText(text) {
  const buttons = Array.from(container.querySelectorAll('button'));
  const target = buttons.find((btn) => btn.textContent.includes(text));
  if (!target) throw new Error(`Button not found: ${text}`);
  act(() => {
    target.click();
  });
}

describe('StreetVendorSurveyWorkspace Component (#5480)', () => {
  beforeEach(() => {
    clearCaseOffline();
    if (window.localStorage) window.localStorage.clear();
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (container) container.remove();
    root = null;
    container = null;
  });

  it('renders SSR markup with single heading, non-adjudication disclaimer, metadata, and verified links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StreetVendorSurveyWorkspace />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Non-Adjudication Notice');
    expect(html).toContain('does not determine vending entitlement');
    expect(html).toContain('Schema v1.0.0');
    expect(html).toContain('https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('https://rtionline.gov.in/');
    expect(html).toContain('https://services.india.gov.in/');
  });

  it('loads all 5 required fictional scenarios and shows matching procedural flags', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StreetVendorSurveyWorkspace />
        </MemoryRouter>,
      );
    });

    clickButtonByText('Missing Survey Entry');
    expect(container.textContent).toContain('Missing or Incomplete Survey Entry');

    clickButtonByText('Duplicate Certificates');
    expect(container.textContent).toContain('Duplicate Certificate Reference Detected');

    clickButtonByText('Zone Revision');
    expect(container.textContent).toContain('Vending Zone Revision Recorded');
    expect(container.textContent).toContain('Relocation Notice Logged');

    clickButtonByText('Renewal Delay');
    expect(container.textContent).toContain('Recorded Renewal Delay / Expiry Follow-Up');

    clickButtonByText('Changed Committee Jurisdiction');
    expect(container.textContent).toContain('Committee Jurisdiction Change / Authority Mismatch');
  });

  it('supports multilingual switching, statutory vs. local guidance tab, checklist, timeline, and masked print summary', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StreetVendorSurveyWorkspace />
        </MemoryRouter>,
      );
    });

    // Switch language to Hindi
    const langSelect = container.querySelector('#svso-lang-select');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        'value',
      ).set;
      setter.call(langSelect, 'hi');
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.querySelector('h1').textContent).toContain('स्ट्रीट वेंडर');

    // Switch back to English for clear assertions
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLSelectElement.prototype,
        'value',
      ).set;
      setter.call(langSelect, 'en');
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // Load sample containing sensitive identity & bank values
    clickButtonByText('Missing Survey Entry');

    // Check Statutory vs Local separation tab
    clickButtonByText('Statutory vs. Local');
    expect(container.textContent).toContain('Statutory Process Guidance (Central Framework)');
    expect(container.textContent).toContain('Local Implementation Notices (Verify Locally)');
    expect(container.textContent).toContain('How to Request Survey Records');
    expect(container.textContent).toContain('This is a private user-entered note');
    expect(container.querySelectorAll('a[href="https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf"]').length).toBeGreaterThan(0);

    // Toggle checklist item
    clickButtonByText('Evidence Checklist');
    const firstCheckbox = container.querySelector('input[type="checkbox"]:not(#svso-committee-changed)');
    expect(firstCheckbox).not.toBeNull();
    await act(async () => {
      firstCheckbox.click();
    });

    // Add timeline entry
    clickButtonByText('Hearings & Updates');
    const refInput = container.querySelector('#svso-tl-ref');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set;
      setter.call(refInput, 'OBJ-NEW-999');
      refInput.dispatchEvent(new Event('input', { bubbles: true }));
      refInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('OBJ-NEW-999');

    // Check masked export preview hides raw Aadhaar, bank account, IFSC, phone, and email
    clickButtonByText('Print & Export');
    const preview = container.querySelector('.svso-preview-pre').textContent;
    expect(preview).toContain('XXXX-XXXX-7741');
    expect(preview).toContain('****2819');
    expect(preview).not.toContain('4582 9103 7741');
    expect(preview).not.toContain('391045672819');
    expect(preview).not.toContain('SBIN0004321');
    expect(preview).not.toContain('9876501234');
    expect(preview).not.toContain('vendor.a@example.org');
  });

  it('shows sourced city support and an explicit no-record state for unsupported cities', async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StreetVendorSurveyWorkspace />
        </MemoryRouter>,
      );
    });

    clickButtonByText('Statutory vs. Local');
    const cityInput = container.querySelector('#svso-city-search');
    expect(cityInput.labels[0].textContent).toContain('City or local body');
    expect(container.textContent).toContain('155305');
    expect(container.textContent).toContain('A direct TVC phone or email is not published');
    expect(container.textContent).toContain('Verified: 2026-12-25');
    expect(container.querySelector('a[href="https://mcdonline.nic.in/stvendor/web/citizen/info"]'))
      .not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      ).set;
      setter.call(cityInput, 'Pune');
      cityInput.dispatchEvent(new Event('input', { bubbles: true }));
      cityInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(container.textContent).toContain('No verified TVC or street-vendor contact is indexed');
    expect(container.querySelector('#svso-tvc-directory-entry')).toBeNull();
  });
});
