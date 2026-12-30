// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LandslideAdvisoryTracker from './LandslideAdvisoryTracker.jsx';
import { clearTrackerState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function setValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function toggleCheckbox(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
}

function byLabel(re) {
  const match = [...container.querySelectorAll('label')].find((l) =>
    re.test((l.textContent || '').trim()),
  );
  if (!match) return null;
  const forId = match.getAttribute('for');
  if (forId) return container.querySelector(`#${forId}`);
  return match.querySelector('input, select, textarea');
}

function findButton(re) {
  return [...container.querySelectorAll('button')].find((b) =>
    re.test((b.textContent || '').trim()),
  );
}

function findTab(re) {
  return [...container.querySelectorAll('[role="tab"]')].find((t) =>
    re.test((t.textContent || '').trim()),
  );
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={['/learn/landslide-advisory-road-closure-tracker']}>
        <LandslideAdvisoryTracker {...props} />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  clearTrackerState();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearTrackerState();
});

describe('LandslideAdvisoryTracker UI, workflows, and accessibility', () => {
  it('displays alert summary, conflict warning, stale warning, and quick-dial shortcodes', async () => {
    await mount();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toMatch(/Not a Government Service/i);
    expect(container.textContent).toMatch(/Conflicting Advisories Detected/i);
    expect(container.textContent).toMatch(/Stale or expired data present/i);
    expect(container.textContent).toMatch(/No Live Feed Connected/i);
    expect(container.querySelector('a[href="tel:112"]')).not.toBeNull();
    expect(container.querySelector('a[href="tel:1077"]')).not.toBeNull();
    expect(container.querySelector('a[href="tel:1070"]')).not.toBeNull();
  });

  it('supports Low-Bandwidth Compact Mode table view and empty-state filter recovery', async () => {
    await mount();
    await act(async () => {
      findButton(/Low-Bandwidth Compact Mode/i).click();
    });
    expect(container.querySelector('table.lat-table')).not.toBeNull();

    await act(async () => {
      setValue(byLabel(/Search corridor, code, or authority/i), 'no-matching-corridor-xyz');
    });
    expect(container.textContent).toMatch(/No advisories or closures match your filters/i);

    await act(async () => {
      findButton(/Reset filters/i).click();
    });
    expect(container.querySelector('table.lat-table')).not.toBeNull();
  });

  it('supports keyboard ArrowRight/Home/End tab switching across all five tabs', async () => {
    await mount();
    const first = findTab(/Advisories & Closures/i);
    await act(async () => {
      first.focus();
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const controlTab = findTab(/Control Rooms & Relief/i);
    expect(controlTab.getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toMatch(/Live Temporary Shelter Locations/i);

    await act(async () => {
      controlTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(findTab(/Sources & Ownership/i).getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toMatch(/Download Plain-Text Summary/i);

    await act(async () => {
      findTab(/Sources & Ownership/i).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(first.getAttribute('aria-selected')).toBe('true');
  });

  it('enforces validation and publishes time-bounded local authority notice', async () => {
    await mount();
    await act(async () => {
      findTab(/Publish Notice/i).click();
    });

    await act(async () => {
      findButton(/Publish Time-Bounded Local Notice/i).click();
    });
    expect(container.querySelector('[role="alert"]').textContent).toMatch(
      /Confirm that this entry is an authorized local demo/i,
    );

    await act(async () => {
      toggleCheckbox(byLabel(/I confirm this is an authorized local demo/i));
      setValue(byLabel(/Issuing Authority Office/i), 'DDMA Chamoli');
      setValue(byLabel(/Corridor \/ Affected Stretch/i), 'Sample Link Km 5-6');
      setValue(byLabel(/Notice Title/i), 'Temporary single-lane daylight restriction');
      setValue(
        byLabel(/Notice Summary/i),
        'Verified test notice holding heavy trucks until slope inspection bulletin updates.',
      );
    });

    await act(async () => {
      findButton(/Publish Time-Bounded Local Notice/i).click();
    });
    expect(container.textContent).toMatch(/Published local time-bounded demo notice LOCAL-DEMO-/i);
  });

  it('redacts sensitive data in resident flags and separates flags from official notices', async () => {
    await mount();
    await act(async () => {
      findTab(/Flag Missing \/ Conflicting Info/i).click();
    });

    await act(async () => {
      setValue(byLabel(/Affected Road \/ Topic/i), 'Sample Gorge Link Stretch');
      setValue(
        byLabel(/What is missing or contradictory/i),
        'Notice timestamp looks stale; contact 9876543210 for local desk check.',
      );
    });
    await act(async () => {
      findButton(/Save Unverified Local Flag/i).click();
    });
    expect(container.textContent).toMatch(/sensitive values redacted/i);
    expect(container.textContent).toMatch(/Unverified local flag/i);
    expect(container.textContent).not.toContain('9876543210');

    await act(async () => {
      findButton(/Remove/i).click();
    });
    expect(container.textContent).toMatch(/No local flags recorded/i);
  });

  it('renders loading, error with retry, and unavailable-source states', async () => {
    await mount({ initialStatus: 'loading' });
    expect(container.textContent).toMatch(/Loading district advisories/i);
    act(() => root.unmount());
    container.remove();
    root = null;
    container = null;

    await mount({ initialStatus: 'unavailable' });
    expect(container.textContent).toMatch(/Official Sources Currently Unavailable/i);
    act(() => root.unmount());
    container.remove();
    root = null;
    container = null;

    const loader = vi.fn().mockResolvedValueOnce({ status: 'ready' });
    await mount({ initialStatus: 'error', loadTracker: loader });
    expect(container.querySelector('[role="alert"]').textContent).toMatch(
      /Unable to load upstream notice sources/i,
    );
    await act(async () => {
      findButton(/Retry/i).click();
    });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="tablist"]')).not.toBeNull();
  });
});
