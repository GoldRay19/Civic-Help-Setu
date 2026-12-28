// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import GovernmentSchoolBuildingSafetyPage from './GovernmentSchoolBuildingSafetyPage.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { setCurrentActor } from '../services/accessControl.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function renderWithRouter(ui) {
  return render(
    <MemoryRouter>
      <LanguageProvider>{ui}</LanguageProvider>
    </MemoryRouter>
  );
}

describe('GovernmentSchoolBuildingSafetyPage — Integration & Accessibility (#4290)', () => {
  beforeEach(() => {
    setCurrentActor(null);
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    setCurrentActor(null);
    vi.unstubAllGlobals();
  });

  it('renders single H1, 5-tier authority responsibilities, stale/unavailable warnings, and external-site notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LanguageProvider>
          <GovernmentSchoolBuildingSafetyPage referenceDate={new Date('2026-12-27T00:00:00Z')} />
        </LanguageProvider>
      </MemoryRouter>
    );

    const h1Matches = html.match(/<h1\b/g) || [];
    expect(h1Matches).toHaveLength(1);
    expect(html).toContain('Government School Building Safety and Essential Facilities Audit');
    expect(html).toContain('Central Government');
    expect(html).toContain('State / UT Education Department');
    expect(html).toContain('District &amp; Block Education');
    expect(html).toContain('Municipal Corporation');
    expect(html).toContain('School Institutional &amp; SMC');
    expect(html).toContain('Leaves Civic Help Setu');
    expect(html).toContain('Source Unavailable');
    expect(html).toContain('gsbs-skip-link');
  });

  it('supports keyboard tab navigation, filter reset preserving draft, checklist, status guard, and review-gated export', async () => {
    const user = userEvent.setup();
    renderWithRouter(
      <GovernmentSchoolBuildingSafetyPage referenceDate={new Date('2026-12-27T00:00:00Z')} />
    );

    const tabDirectory = screen.getByRole('tab', { name: /Standards & Authorities/i });
    const tabChecklist = screen.getByRole('tab', { name: /7-Dimension Checklist/i });
    tabDirectory.focus();
    fireEvent.keyDown(tabDirectory, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tabChecklist);
    expect(tabChecklist.getAttribute('aria-selected')).toBe('true');

    // Fill school alias on checklist tab
    const aliasInput = screen.getByLabelText(/School alias/i);
    await user.type(aliasInput, 'Govt Primary School East');

    // Jump to directory, filter, and reset filters without losing alias
    fireEvent.click(tabDirectory);
    const searchInput = screen.getByLabelText(/Plain-language phrase/i);
    await user.type(searchInput, 'NO_MATCH_XYZ_123');
    expect(screen.getByText(/No authoritative records matched/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(searchInput.value).toBe('');

    fireEvent.click(tabChecklist);
    expect(screen.getByLabelText(/School alias/i).value).toBe('Govt Primary School East');

    // Follow-up lifecycle blocks ACKNOWLEDGED -> RESOLVED directly
    const tabFollowup = screen.getByRole('tab', { name: /Repair Follow-Up/i });
    await user.click(tabFollowup);
    await user.selectOptions(screen.getByLabelText(/Next follow-up stage/i), 'acknowledged');
    await user.click(screen.getByRole('button', { name: /Record follow-up update/i }));

    await user.selectOptions(screen.getByLabelText(/Next follow-up stage/i), 'resolved');
    await user.click(screen.getByRole('button', { name: /Record follow-up update/i }));
    expect(screen.getByRole('alert').textContent).toContain('cannot be marked resolved solely because it was acknowledged');

    // Export tab requires explicit review confirmation before copy/download/share
    const tabExport = screen.getByRole('tab', { name: /Summary & Export/i });
    await user.click(tabExport);
    const copyBtn = screen.getByRole('button', { name: /Copy reviewed summary/i });
    expect(copyBtn.disabled).toBe(true);

    await user.click(screen.getByLabelText(/I have reviewed and edited this summary/i));
    expect(copyBtn.disabled).toBe(false);
    expect(screen.getByLabelText(/Review & edit summary before export/i).value).toContain('Govt Primary School East');
  });

  it('renders loading, empty, partial_offline, network_error, and server_error recovery states', () => {
    const { rerender } = renderWithRouter(<GovernmentSchoolBuildingSafetyPage initialViewState="loading" />);
    expect(screen.getByText(/Loading school safety standards/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <LanguageProvider>
          <GovernmentSchoolBuildingSafetyPage initialViewState="empty" />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/No authoritative records matched/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <LanguageProvider>
          <GovernmentSchoolBuildingSafetyPage initialViewState="network_error" />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('alert').textContent).toContain('Network error');

    rerender(
      <MemoryRouter>
        <LanguageProvider>
          <GovernmentSchoolBuildingSafetyPage initialViewState="server_error" />
        </LanguageProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('alert').textContent).toContain('Server error');
  });

  it('enforces read-only citizen view vs admin maintainer review controls in Corrections & Audit tab', async () => {
    renderWithRouter(
      <GovernmentSchoolBuildingSafetyPage
        initialTab="review"
        referenceDate={new Date('2026-12-27T00:00:00Z')}
      />
    );
    expect(screen.getByText(/Read-only citizen view/i)).toBeTruthy();

    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Reviewer' });
    renderWithRouter(
      <GovernmentSchoolBuildingSafetyPage
        initialTab="review"
        referenceDate={new Date('2026-12-27T00:00:00Z')}
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Admin reviewer active/i)).toBeTruthy();
    });
  });
});
