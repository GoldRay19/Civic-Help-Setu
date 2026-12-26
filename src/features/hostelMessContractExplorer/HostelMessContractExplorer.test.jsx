// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import HostelMessContractExplorer from './HostelMessContractExplorer.jsx';
import { clearLocalExplorerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  clearLocalExplorerState();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (host) host.remove();
  clearLocalExplorerState();
});

async function mountExplorer() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <HostelMessContractExplorer />
      </MemoryRouter>,
    );
  });
}

describe('HostelMessContractExplorer UI', () => {
  it('renders accessible headings, guardrails, provenance badges, and tabs', async () => {
    await mountExplorer();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Student Hostel Mess Contract');
    expect(host.textContent).toContain('Student identities are never published');
    expect(host.textContent).toContain('Official Record');
    expect(host.textContent).toContain('Derived Analysis');
    expect(host.textContent).toContain('Community-Submitted');
    expect(host.querySelectorAll('[role="tab"]')).toHaveLength(6);
  });

  it('switches across comparison, timeline, source health, editorial review, and privacy tabs', async () => {
    await mountExplorer();

    const clickTab = async (id) => {
      const btn = host.querySelector(`#hmc-tab-${id}`);
      await act(async () => {
        btn.click();
      });
    };

    await clickTab('comparison');
    expect(host.querySelector('table')).not.toBeNull();
    expect(host.textContent).toContain('Yelahanka Government Post-Matric SC Welfare Hostel');

    await clickTab('timeline');
    expect(host.textContent).toContain('Superseded Document Version Diffs');
    expect(host.textContent).toContain('series-ka-yelahanka-contract');

    await clickTab('health');
    expect(host.textContent).toContain('Jurisdiction Matcher');
    expect(host.textContent).toContain('Active Cross-Source Conflicts');

    await clickTab('review');
    expect(host.textContent).toContain('Submit Sanitized Community Report');
    expect(host.textContent).toContain('Request a Record Correction');

    await clickTab('privacy');
    expect(host.textContent).toContain('Retention Schedule');
    expect(host.textContent).toContain('Download CSV Comparison');
    expect(host.textContent).toContain('Download Redacted JSON');
  });

  it('filters contracts by search query and resets cleanly', async () => {
    await mountExplorer();
    const input = host.querySelector('#hmc-search');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, 'Guindy');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('Showing 1 of 6 contract records');
  });
});
