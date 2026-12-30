// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateSchemeSourceComparison from './StateSchemeSourceComparison.jsx';
import { CHECKLIST_STORAGE_KEY } from './schema.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <StateSchemeSourceComparison {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('StateSchemeSourceComparison UI (#7898)', () => {
  it('renders primary comparison journey with jurisdiction labels, conflict warnings, missing docs, and no eligibility conclusion', () => {
    renderWorkspace();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/No eligibility conclusion issued/i)).toBeTruthy();
    const conflictAlert = screen.getByRole('alert');
    expect(within(conflictAlert).getByText(/Conflict warning/i)).toBeTruthy();
    expect(within(conflictAlert).getByText(/Age upper limit differs between baseline and revised records/i)).toBeTruthy();

    const table = screen.getByRole('table');
    expect(within(table).getAllByText(/Maharashtra · State scheme/i).length).toBeGreaterThan(0);
    expect(within(table).getAllByText(/Karnataka · State scheme/i).length).toBeGreaterThan(0);
    expect(within(table).getAllByText(/Tamil Nadu · State scheme/i).length).toBeGreaterThan(0);
    expect(within(table).getAllByText(/Not stated in recorded source\./i).length).toBeGreaterThan(0);
    expect(within(table).getAllByText(/Outdated \/ re-check overdue/i).length).toBeGreaterThan(0);

    // Every rendered link must be an HTTPS official .gov.in/.nic.in URL with noopener.
    const externalLinks = table.querySelectorAll('a[href]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((link) => {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/[a-z0-9.-]+\.(gov|nic|sansad)\.in\//i);
      expect(link.getAttribute('rel')).toContain('noopener');
    });

    // Guard against unsupported eligibility conclusions.
    expect(screen.queryByText(/You are eligible/i)).toBeNull();
    expect(screen.queryByText(/Guaranteed benefit/i)).toBeNull();
  });

  it('enforces 2-to-4 selection bounds, filter toggles, clear, and reset controls', () => {
    renderWorkspace();

    const wbCheckbox = screen.getByRole('checkbox', { name: /Lakshmir Bhandar/i });
    const mpCheckbox = screen.getByRole('checkbox', { name: /Ladli Behna/i });

    fireEvent.click(wbCheckbox);
    expect(screen.getByText(/4 of 4 selected/i)).toBeTruthy();
    expect(mpCheckbox.disabled).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Needs attention/i }));
    expect(screen.getByRole('rowheader', { name: /Age bracket/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear selection/i }));
    expect(screen.getByText(/Select at least 2 state schemes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load default comparison/i }));
    expect(screen.getByText(/3 of 4 selected/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs and renders change log diffs and official sources', () => {
    renderWorkspace();

    const compareTab = screen.getByRole('tab', { name: /Compare criteria/i });
    const changeLogTab = screen.getByRole('tab', { name: /Change log/i });
    const sourcesTab = screen.getByRole('tab', { name: /Official sources/i });
    const stepsTab = screen.getByRole('tab', { name: /Plain-language steps/i });

    compareTab.focus();
    fireEvent.keyDown(compareTab, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(changeLogTab);
    expect(changeLogTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/2024-06-28 → 2024-07-01/i)).toBeTruthy();
    expect(screen.getByText('Month-level date')).toBeTruthy();

    fireEvent.keyDown(changeLogTab, { key: 'End' });
    expect(document.activeElement).toBe(stepsTab);
    expect(screen.getByText(/Steps before acting on any state scheme rule/i)).toBeTruthy();

    fireEvent.keyDown(stepsTab, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(sourcesTab);
    fireEvent.click(screen.getByRole('button', { name: /Missing \/ unavailable/i }));
    expect(screen.getByText(/Detailed Government Order PDF \(unretrieved\)/i)).toBeTruthy();
    expect(screen.getByText(/Source URL unavailable or suppressed/i)).toBeTruthy();

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(document.activeElement).toBe(compareTab);
  });

  it('persists boolean checklist ticks in sessionStorage, clears cleanly, and validates local source draft notes', () => {
    renderWorkspace({ initialTab: 'steps' });

    const step1 = screen.getByRole('checkbox', { name: /1\. Pick the state schemes to compare/i });
    fireEvent.click(step1);
    expect(screen.getByText(/1 of 3 required review steps checked/i)).toBeTruthy();
    expect(JSON.parse(window.sessionStorage.getItem(CHECKLIST_STORAGE_KEY))).toEqual({
      'step-select-schemes': true,
    });

    fireEvent.click(screen.getByRole('button', { name: /Clear checklist/i }));
    expect(screen.getByText(/0 of 3 required review steps checked/i)).toBeTruthy();
    expect(window.sessionStorage.getItem(CHECKLIST_STORAGE_KEY)).toBeNull();

    // Validation failure: non-official URL, future date, and sensitive data.
    fireEvent.change(screen.getByLabelText(/Official document or portal title/i), {
      target: { value: 'Unofficial note' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://example.org/post' },
    });
    fireEvent.change(screen.getByLabelText(/Revision date \(YYYY-MM-DD\)/i), {
      target: { value: '2027-02-01' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language summary/i), {
      target: { value: 'Check Aadhaar 1234 5678 9012 for updates.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Record local source note/i }));

    expect(screen.getByText(/Only official Indian government domains/i)).toBeTruthy();
    expect(screen.getByText(/cannot be after the reference date/i)).toBeTruthy();
    expect(screen.getByText(/Remove personal or sensitive details/i)).toBeTruthy();

    // Valid local draft shows up under Change Log flagged as unofficial.
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://ladakibahin.maharashtra.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Revision date \(YYYY-MM-DD\)/i), {
      target: { value: '2026-12-10' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language summary/i), {
      target: { value: 'Portal FAQ note confirms verification step is required.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Record local source note/i }));
    expect(screen.getByText(/Saved unofficial source review note for this session only/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Change log/i }));
    expect(screen.getByText(/Not verified official policy/i)).toBeTruthy();
    expect(screen.getByText(/Portal FAQ note confirms verification step is required/i)).toBeTruthy();
  });

  it('handles loading, empty, error with retry, corrupt catalog, offline, and blocked storage states', () => {
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading scheme sources/i)).toBeTruthy();
    unmount();

    const emptyView = renderWorkspace({ initialLoadState: 'empty' });
    expect(screen.getByText(/No state schemes available/i)).toBeTruthy();
    emptyView.unmount();

    const errorView = renderWorkspace({ simulateLoadError: true });
    expect(screen.getByText(/Unable to load scheme comparison catalog/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('table')).toBeTruthy();
    errorView.unmount();

    const corruptView = renderWorkspace({ catalog: [] });
    expect(screen.getByText(/No valid scheme records are available to compare/i)).toBeTruthy();
    corruptView.unmount();

    const offlineView = renderWorkspace({ simulateOffline: true });
    expect(screen.getByText(/Offline mode/i)).toBeTruthy();
    offlineView.unmount();

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    renderWorkspace({ initialTab: 'steps' });
    fireEvent.click(screen.getByRole('checkbox', { name: /1\. Pick the state schemes to compare/i }));
    expect(screen.getByText(/Session storage unavailable/i)).toBeTruthy();
  });

  it('suppresses unsafe javascript URLs and marks non-government links unverified in the UI', () => {
    const customCatalog = [
      {
        id: 'unsafe-a',
        name: 'Scheme With Unsafe Source',
        shortName: 'Unsafe A',
        stateCode: 'MH',
        stateName: 'Maharashtra',
        jurisdictionLabel: 'Maharashtra · State scheme',
        department: 'Dept A',
        sources: [
          {
            id: 'src-xss',
            title: 'Bad link record',
            authority: 'Dept A',
            jurisdictionLabel: 'Maharashtra · State scheme',
            url: 'javascript:alert(1)',
            lastVerifiedAt: '2026-12-30',
            status: 'verified',
          },
        ],
        criteria: {
          residency: { value: 'State resident', status: 'verified', sourceIds: ['src-xss'] },
        },
        conflicts: [],
        revisions: [],
      },
      {
        id: 'unofficial-b',
        name: 'Scheme With Unofficial Link',
        shortName: 'Unofficial B',
        stateCode: 'KA',
        stateName: 'Karnataka',
        jurisdictionLabel: 'Karnataka · State scheme',
        department: 'Dept B',
        sources: [
          {
            id: 'src-blog',
            title: 'Third-party summary',
            authority: 'Blog',
            jurisdictionLabel: 'Karnataka · State scheme',
            url: 'https://example.org/info',
            lastVerifiedAt: '2026-12-30',
            status: 'verified',
          },
        ],
        criteria: {
          residency: { value: 'State resident', status: 'verified', sourceIds: ['src-blog'] },
        },
        conflicts: [],
        revisions: [],
      },
    ];

    const { container } = renderWorkspace({
      catalog: customCatalog,
      initialSelectedIds: ['unsafe-a', 'unofficial-b'],
    });
    expect(container.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.getAllByText(/no usable official link recorded/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Non-official domain \(unverified\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/No eligibility conclusion can be made/i)).toBeTruthy();
  });
});
