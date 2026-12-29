// @vitest-environment jsdom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GroundwaterExtractionComplianceGuide from './GroundwaterExtractionComplianceGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <GroundwaterExtractionComplianceGuide {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('GroundwaterExtractionComplianceGuide UI & Accessibility (#6876)', () => {
  it('renders H1, disclaimers, privacy notice, and default zero localStorage writes', () => {
    renderGuide();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Groundwater Extraction Permission & Borewell Compliance Guide/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Not a government service or legal determination/i)).toBeTruthy();
    expect(screen.getByText(/Session-only by default/i)).toBeTruthy();
    expect(screen.getAllByText(/Official source/i).length).toBeGreaterThan(0);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports keyboard navigation across tabs (ArrowRight, ArrowLeft, End, Home)', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Authority & Decision/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /2\. Document Prep/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const reportTab = screen.getByRole('tab', { name: /6\. Report Gap/i });
    expect(reportTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(reportTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowLeft' });
    expect(reportTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates routing across Maharashtra/Pune conflict, Tamil Nadu/Chennai override, and unlisted fallback', () => {
    renderGuide();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'maharashtra' } });
    expect(screen.getAllByText(/S\.O\. 3289\(E\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Conflicting \/ overlapping notice check/i).length).toBeGreaterThan(0);

    fireEvent.change(stateSelect, { target: { value: 'tamil_nadu' } });
    expect(screen.getAllByText(/CMWSSB/i).length).toBeGreaterThan(0);

    fireEvent.change(stateSelect, { target: { value: 'other_unlisted' } });
    expect(screen.getByText(/Incomplete Coverage — Verify Locally/i)).toBeTruthy();
  });

  it('shows emergency 112 banner for abandoned borewell closure and validates daily volume', () => {
    renderGuide();
    const activitySelect = screen.getByLabelText(/What are you trying to do/i);
    fireEvent.change(activitySelect, { target: { value: 'abandoned_borewell_closure' } });
    expect(screen.getByText(/Call 112/i)).toBeTruthy();

    const volumeInput = screen.getByLabelText(/Estimated daily extraction/i);
    fireEvent.change(volumeInput, { target: { value: '-25' } });
    expect(screen.getByText(/non-negative number/i)).toBeTruthy();
  });

  it('manages document checklist progress, privacy shield alert, and opt-in localStorage toggle', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Document Prep/i }));

    const readyButtons = screen.getAllByRole('button', { name: 'Ready' });
    fireEvent.click(readyButtons[0]);
    expect(screen.getByText(/^1 \/ \d+ ready/i)).toBeTruthy();

    const noteInput = screen.getByLabelText(/Private reminders/i);
    fireEvent.change(noteInput, { target: { value: 'Call 9876543210 for update' } });
    expect(screen.getByText(/Privacy shield redacted/i)).toBeTruthy();

    const optInBox = screen.getByRole('checkbox', { name: /opt-in localStorage/i });
    fireEvent.click(optInBox);
    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    expect(savedRaw).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Clear draft & reset/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('filters Official Sources directory, exposes stale/unavailable badges, and renders empty state with reset', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Official Sources/i }));
    expect(screen.getAllByText(/Outdated \/ Stale/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable — Use fallback/i).length).toBeGreaterThan(0);

    const searchInput = screen.getByLabelText(/Search authorities/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent-query-xyz' } });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.queryByText(/No matching source records/i)).toBeNull();
  });

  it('validates and sanitizes public correction reports without leaking private notes', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Document Prep/i }));
    fireEvent.change(screen.getByLabelText(/Private reminders/i), {
      target: { value: 'PRIVATE_LOCAL_NOTE_XYZ' },
    });

    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Gap/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate sanitized correction report/i }));
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What changed or looks wrong/i), {
      target: {
        value: 'Notice URL changed on portal; reach 9876543210 for screenshot copy.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate sanitized correction report/i }));
    const payloadText = screen.getByText(/public_sanitized_report/i).textContent;
    expect(payloadText).not.toContain('PRIVATE_LOCAL_NOTE_XYZ');
    expect(payloadText).not.toContain('9876543210');
  });

  it('renders loading, offline, and error states plus bilingual Hindi toggle', () => {
    const { unmount } = renderGuide({ initialStatus: 'loading' });
    expect(screen.getByText(/Checking catalog & source records/i)).toBeTruthy();
    unmount();

    const errRender = renderGuide({ initialStatus: 'error', sources: [] });
    expect(screen.getByText(/Unable to load reference guide/i)).toBeTruthy();
    errRender.unmount();

    renderGuide({ offline: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी में देखें/i }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /भूजल निकासी अनुमति एवं बोरवेल अनुपालन मार्गदर्शिका/i,
      }),
    ).toBeTruthy();
  });

  it('contains no unsafe DOM/HTML APIs or navigator.geolocation calls in source files', () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const sourceFiles = fs
      .readdirSync(dir)
      .filter((name) => /\.(js|jsx)$/.test(name) && !name.includes('.test.'));
    const bannedPatterns = [
      'dangerouslySetInnerHTML',
      '.innerHTML',
      '.outerHTML',
      'document.write',
      'insertAdjacentHTML',
      'createContextualFragment',
      'navigator.geolocation',
    ];
    for (const file of sourceFiles) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      for (const pattern of bannedPatterns) {
        expect(text.includes(pattern)).toBe(false);
      }
    }
  });
});
