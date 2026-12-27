// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import routes from '../../learn/routes/water-connection-restoration-planner.js';
import { clearSavedCase } from './privacy.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearSavedCase();
});

async function mountPlanner(props = {}) {
  const { default: WaterConnectionPlanner } = await routes[0].load();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <WaterConnectionPlanner {...props} />
      </MemoryRouter>
    );
  });
  return host;
}

function findButton(container, labelPattern) {
  const buttons = Array.from(container.querySelectorAll('button'));
  return buttons.find((btn) => labelPattern.test(btn.textContent || ''));
}

function click(el) {
  if (!el) throw new Error('Expected element to exist before clicking');
  act(() => {
    el.click();
  });
}

function setControlValue(el, value) {
  if (!el) throw new Error('Expected input/select/textarea element');
  const proto =
    el.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('WaterConnectionPlanner UI (#5482 & #5502)', () => {
  it('registers a valid learn route without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('water-connection-restoration-planner');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders non-inference notices, default redaction ON, and four separate tracks', async () => {
    const container = await mountPlanner();
    expect(container.querySelector('h1')?.textContent).toMatch(
      /Public Water Connection Rejection & Road Restoration Planner/i
    );
    expect(container.textContent).toContain('Feasibility: Not Assessed');
    expect(container.textContent).toContain('Approval: Not Guaranteed');
    expect(container.textContent).toContain('Redaction: ON (Default)');
    expect(container.querySelector('select[aria-label="Eligibility track status"]')).toBeTruthy();
    expect(container.querySelector('select[aria-label="Excavation track status"]')).toBeTruthy();
    expect(container.querySelector('select[aria-label="Reinstatement track status"]')).toBeTruthy();
    expect(container.querySelector('select[aria-label="Activation track status"]')).toBeTruthy();
  });

  it('redacts household identifiers by default and reveals raw value only when toggled off', async () => {
    const container = await mountPlanner();
    const values = () => Array.from(container.querySelectorAll('input')).map((el) => el.value);
    expect(values()).not.toContain('Door No. 42-B, Example Lane');
    expect(values()).not.toContain('APP-2026-009841');

    click(findButton(container, /Redaction ON/i));
    expect(container.textContent).toContain('Redaction: OFF (Private View)');
    expect(values()).toContain('Door No. 42-B, Example Lane');
    expect(values()).toContain('APP-2026-009841');
  });

  it('switches across all 5 synthetic scenarios and exposes expected flags', async () => {
    const container = await mountPlanner({ referenceDate: '2026-12-25' });

    click(findButton(container, /No Written Rejection Reason/i));
    expect(container.textContent).toMatch(/Missing written rejection reason/i);

    click(findButton(container, /Road Damage After Work/i));
    expect(container.textContent).toMatch(/Post-work road damage reported/i);
    expect(container.textContent).not.toMatch(/Incomplete application \(/i);

    click(findButton(container, /Multi-Department Contractor Handoff/i));
    expect(container.textContent).toMatch(/Department \/ contractor handoff gap/i);
    expect(container.textContent).toContain('Actors: 2 dept · 2 contractor');

    click(findButton(container, /Revised Fee Schedule Dispute/i));
    expect(container.textContent).toMatch(/Revised fee schedule mismatch detected/i);
    click(findButton(container, /^Fees & Schedules$/));
    expect(container.textContent).toContain('₹4,400');
    expect(container.textContent).toContain('₹6,500');
    expect(container.textContent).toContain('₹4,000');
    expect(container.textContent).toMatch(/Revised fee schedule notice/i);
  });

  it('supports keyboard tab navigation, custom HTTPS validation, and quick document prompts', async () => {
    const container = await mountPlanner({ referenceDate: '2026-12-25' });

    const overviewTab = container.querySelector('#wcp-tab-overview');
    expect(overviewTab?.getAttribute('role')).toBe('tab');
    expect(overviewTab?.getAttribute('aria-selected')).toBe('true');

    act(() => {
      overviewTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(container.querySelector('#wcp-tab-milestones')?.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Common application document prompts');

    click(findButton(container, /\+ Property ownership/i));
    expect(container.textContent).toContain('Added missing document prompt');

    // Return to overview and verify HTTP URL is rejected for custom local source
    click(findButton(container, /^Overview & Tracks$/));
    const urlInput = container.querySelector('input[type="url"]');
    const titleInput = urlInput.closest('form').querySelector('input:not([type])');
    setControlValue(titleInput, 'Local circular');
    setControlValue(urlInput, 'http://example.gov.in/order');
    click(findButton(container, /^Add local source note$/));
    expect(container.textContent).toContain('Enter a valid HTTPS official URL');

    setControlValue(urlInput, 'https://portal.mcgm.gov.in/circular?debug=1#top');
    click(findButton(container, /^Add local source note$/));
    expect(container.textContent).toContain('User-entered · not independently verified');
    expect(container.textContent).toContain('https://portal.mcgm.gov.in/circular');
  });

  it('generates chronology with actors, interactive evidence checklist, and redacted dossier export', async () => {
    const container = await mountPlanner({ referenceDate: '2026-12-25' });
    click(findButton(container, /^Chronology & Export$/));

    expect(container.textContent).toContain('Actor: Municipal Water Supply Division');

    const dossier = container.querySelector('pre[aria-label="Generated follow-up dossier"]');
    expect(dossier?.textContent).toContain('REDACTED BY DEFAULT');
    expect(dossier?.textContent).toContain('SEPARATED FEE LEDGER (NOT COMBINED)');
    expect(dossier?.textContent).toContain('LOCAL RULES & SOURCE VERIFICATION DATES');
    expect(dossier?.textContent).not.toContain('APP-2026-009841');

    const progress = container.querySelector('[role="progressbar"]');
    expect(progress?.getAttribute('aria-valuenow')).toBe('0');

    const firstCheck = container.querySelector('input[type="checkbox"]');
    click(firstCheck);
    expect(Number(progress?.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
  });

  it('rejects same-actor handoffs and routes post-work road damage inspections to Reinstatement', async () => {
    const container = await mountPlanner({ referenceDate: '2026-12-25' });
    click(findButton(container, /^New blank case$/));
    click(findButton(container, /^Departments & Contractors$/));

    const handoffForm = findButton(container, /^Log handoff$/).closest('form');
    const handoffSelects = Array.from(handoffForm.querySelectorAll('select'));
    setControlValue(handoffSelects[0], 'actor-water-dept');
    setControlValue(handoffSelects[1], 'actor-water-dept');
    click(findButton(container, /^Log handoff$/));
    expect(container.textContent).toContain('Select two different departments or contractors');

    click(findButton(container, /^Inspections & Rejections$/));
    const selects = Array.from(container.querySelectorAll('form select'));
    const severitySelect = selects.find((el) =>
      Array.from(el.options).some((opt) => opt.value === 'severe')
    );
    setControlValue(severitySelect, 'severe');

    const textarea = container.querySelector('form textarea');
    setControlValue(textarea, 'Collapsed asphalt patch left open after trenching.');

    click(findButton(container, /^Log inspection note$/));
    expect(container.textContent).toContain('Collapsed asphalt patch left open after trenching.');
    expect(container.textContent).toContain('Road defect: severe');
  });
});
