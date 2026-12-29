// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicLandEncroachmentRecordLookup from './PublicLandEncroachmentRecordLookup.jsx';
import { STORAGE_KEY } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PublicLandEncroachmentRecordLookup {...props} />
    </MemoryRouter>,
  );
}

describe('PublicLandEncroachmentRecordLookup UI & accessibility (#6953)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-impersonation notice, emergency callout, and jurisdiction alerts', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a Government Service or Legal Determination/i)).toBeTruthy();
    expect(screen.getByText(/112 \(National Emergency\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ UT jurisdiction/i), {
      target: { value: 'DL' },
    });
    expect(screen.getByText(/Source freshness \/ data-quality alert for Delhi/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Public land category/i), {
      target: { value: 'central_corridor' },
    });
    expect(
      screen.getByRole('heading', { level: 2, name: /Central Land Custodian/i }),
    ).toBeTruthy();
  });

  it('supports keyboard tablist navigation and Hindi language switch', () => {
    renderWorkspace();
    const tab1 = screen.getByRole('tab', { name: /1\. Guided Pathway/i });
    const tab2 = screen.getByRole('tab', { name: /2\. Records & Sources/i });
    const tab5 = screen.getByRole('tab', { name: /5\. Escalation & Glossary/i });

    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    expect(tab5.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab5, { key: 'Home' });
    expect(tab1.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/^Language$/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सार्वजनिक भूमि');
  });

  it('renders loading, offline, error/retry, and corrupt storage recovery states', () => {
    renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading land record pathway/i)).toBeTruthy();

    cleanup();
    renderWorkspace({ simulateOffline: true });
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();

    cleanup();
    window.localStorage.setItem(STORAGE_KEY, '{broken-json');
    renderWorkspace();
    expect(screen.getByText(/Corrupted local workspace data cleared safely/i)).toBeTruthy();

    cleanup();
    renderWorkspace({ simulateLoadError: true });
    expect(screen.getByText(/Could not load public land pathway catalog/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading catalog/i }));
    expect(screen.getByText(/Step 1: Select jurisdiction/i)).toBeTruthy();
  });

  it('handles source search empty state and filter reset', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'nonexistent-source-xyz' },
    });
    expect(screen.getByText(/No matching source records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getAllByText(/CPGRAMS/i).length).toBeGreaterThan(0);
  });

  it('validates tracker notes, redacts sensitive details, and builds redacted correction drafts', () => {
    renderWorkspace({ initialTab: 'tracker' });
    expect(screen.getByText(/No local tracking notes saved yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked reference code/i), {
      target: { value: '1234 5678 9012' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local tracking note/i }));
    expect(screen.getByText(/Remove sensitive details before saving/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked reference code/i), {
      target: { value: 'REV-****-401' },
    });
    fireEvent.change(screen.getByLabelText(/Short factual title/i), {
      target: { value: 'Survey extract requested' },
    });
    fireEvent.change(screen.getByLabelText(/Factual progress notes/i), {
      target: { value: 'owner: Private Name, phone 9876543210, pending Tehsil review.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local tracking note/i }));

    expect(screen.getAllByText(/REV-\*\*\*\*-401/).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/User-entered • Not officially confirmed/i).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/Private Name/)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.change(screen.getByLabelText(/What changed or needs review/i), {
      target: { value: 'Portal link moved; email reporter@example.com for details.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted correction draft/i }));
    expect(screen.getByText(/Correction draft prepared locally/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-EMAIL\]/)).toBeTruthy();
    expect(screen.queryByText(/reporter@example\.com/)).toBeNull();
  });

  it('persists checklist toggles and generates an offline summary packet', () => {
    renderWorkspace({ initialTab: 'documents' });
    const checkbox = screen.getByLabelText(/Latest RoR \/ 7-12/i);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Generate offline summary packet/i }));
    expect(screen.getByText(/Printable \/ Offline Pathway Summary/i)).toBeTruthy();
    expect(screen.getByText(/NOT A GOVERNMENT SERVICE, LEGAL DETERMINATION/i)).toBeTruthy();
  });
});
