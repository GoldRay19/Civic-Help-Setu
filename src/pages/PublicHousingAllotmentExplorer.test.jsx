// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicHousingAllotmentExplorer from './PublicHousingAllotmentExplorer.jsx';
import { USER_NOTE_BADGE_LABEL } from '../services/publicHousingAllotmentService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function renderExplorer(props = {}) {
  const storage = props.storage || createMemoryStorage();
  return render(
    <MemoryRouter>
      <PublicHousingAllotmentExplorer
        storage={storage}
        actor={props.actor !== undefined ? props.actor : null}
        {...props}
      />
    </MemoryRouter>
  );
}

describe('PublicHousingAllotmentExplorer UI & Accessibility (#6130)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders independent disclaimer, separated jurisdiction tiers, and freshness badges', () => {
    renderExplorer();
    expect(screen.getByText(/independent civic-information platform/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'National' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'State / UT' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'District' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Municipal / ULB' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Housing Agency / Authority' })).toBeTruthy();
    expect(screen.getAllByText(/Stale — Needs Re-check/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Conflicting Sources/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Source Unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Superseded \(History Only\)/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tablist navigation with ArrowRight/ArrowLeft/Home/End', () => {
    renderExplorer();
    const tabNotices = screen.getByRole('tab', { name: /1\. Official Notices/i });
    const tabJourney = screen.getByRole('tab', { name: /2\. Guided Citizen Journey/i });
    const tabGov = screen.getByRole('tab', { name: /5\. Suggest & Review/i });

    tabNotices.focus();
    fireEvent.keyDown(tabNotices, { key: 'ArrowRight' });
    expect(tabJourney.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabJourney, { key: 'End' });
    expect(tabGov.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabGov, { key: 'Home' });
    expect(tabNotices.getAttribute('aria-selected')).toBe('true');
  });

  it('handles loading, empty, offline, error, and retry states', () => {
    const { rerender } = renderExplorer({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading public housing reference records/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <PublicHousingAllotmentExplorer storage={createMemoryStorage()} actor={null} initialStatus="offline" />
      </MemoryRouter>
    );
    expect(screen.getByText(/Offline mode/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <PublicHousingAllotmentExplorer storage={createMemoryStorage()} actor={null} initialStatus="error" />
      </MemoryRouter>
    );
    expect(screen.getByText(/Unable to load latest records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.queryByText(/Unable to load latest records/i)).toBeNull();
  });

  it('shows empty state on unmatched search and restores results on reset', () => {
    renderExplorer();
    const search = screen.getByLabelText(/Search authority, notice code, or region/i);
    fireEvent.change(search, { target: { value: 'zzznomatch999' } });
    expect(screen.getByText(/No matching housing allotment records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(screen.getByRole('heading', { name: 'National' })).toBeTruthy();
  });

  it('blocks sensitive data in personal notes and badges valid notes as non-official', () => {
    renderExplorer();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Guided Citizen Journey/i }));

    const noteInput = screen.getByLabelText(/Factual personal note/i);
    fireEvent.change(noteInput, { target: { value: 'Aadhaar 1234 5678 9012 otp:123456' } });
    expect(screen.getByText(/Privacy block:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Add Personal Note/i }));
    expect(screen.getByText(/Blocked to protect your privacy/i)).toBeTruthy();

    fireEvent.change(noteInput, { target: { value: 'Provisional list differs from receipt.' } });
    fireEvent.change(screen.getByLabelText(/Masked reference suffix/i), { target: { value: '4821' } });
    fireEvent.click(screen.getByRole('button', { name: /Add Personal Note/i }));

    expect(screen.getByText(/Provisional list differs from receipt\./i)).toBeTruthy();
    expect(screen.getAllByText(USER_NOTE_BADGE_LABEL).length).toBeGreaterThanOrEqual(2);
  });

  it('gates Print Summary and Copy Summary behind review confirmation checkbox', () => {
    renderExplorer();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Printable Summary/i }));

    const printBtn = screen.getByRole('button', { name: 'Print Summary' });
    const copyBtn = screen.getByRole('button', { name: 'Copy Summary' });
    expect(printBtn.disabled).toBe(true);
    expect(copyBtn.disabled).toBe(true);

    const confirmBox = screen.getByRole('checkbox', { name: /I confirm I checked this summary/i });
    fireEvent.click(confirmBox);
    expect(printBtn.disabled).toBe(false);
    expect(copyBtn.disabled).toBe(false);
  });

  it('hides reviewer controls for citizens and enables moderation + audit history for admins', () => {
    const { rerender } = renderExplorer({ actor: { id: 'cit-1', role: 'citizen' } });
    fireEvent.click(screen.getByRole('tab', { name: /5\. Suggest & Review/i }));
    expect(screen.getByText(/require an authorized reviewer\/admin role/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <PublicHousingAllotmentExplorer
          storage={createMemoryStorage()}
          actor={{ id: 'adm-1', role: 'admin' }}
        />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /Record Reviewer Decision/i })).toBeTruthy();
  });
});
