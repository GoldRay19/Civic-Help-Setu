// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import DisasterReliefApplication6910 from './DisasterReliefApplication6910.jsx';
import { STORAGE_KEY } from './schema.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('Issue #6910 DisasterReliefApplication6910 UI, accessibility & states', () => {
  it('renders single h1, skip link, non-government notice, emergency links, and 4-tier comparison table', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText('Skip to main workflow content')).toBeTruthy();
    expect(screen.getByText(/Independent Civic Aid \(Not a Government Service\)/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Official 112 ERSS Portal/i }).getAttribute('href')).toBe(
      'https://112.gov.in/'
    );
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText(/Central, State\/UT, District & Local-Body Differences/i)).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Open official source/i }).length).toBeGreaterThan(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    const navTab = screen.getByRole('tab', { name: 'Guided Navigator' });
    navTab.focus();
    fireEvent.keyDown(navTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Multi-Agency Matrix' }).getAttribute('aria-selected')).toBe('true');

    const matrixTab = screen.getByRole('tab', { name: 'Multi-Agency Matrix' });
    fireEvent.keyDown(matrixTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');

    const privacyTab = screen.getByRole('tab', { name: 'Privacy & Storage' });
    fireEvent.keyDown(privacyTab, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Sources & Corrections' }).getAttribute('aria-selected')).toBe('true');

    const sourcesTab = screen.getByRole('tab', { name: 'Sources & Corrections' });
    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Navigator' }).getAttribute('aria-selected')).toBe('true');
  });

  it('updates jurisdiction guidance, shows validation error when unchecking last loss category, and reacts to decision points', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'DL' },
    });
    expect(screen.getByText(/Delhi NCT excluded from Section 41A UDMA/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Decision point: DBT \/ payment status/i), {
      target: { value: 'failed' },
    });
    expect(screen.getByText(/DBT failed or returned/i)).toBeTruthy();

    // Uncheck house_shelter, then attempt to uncheck the final category household_food
    fireEvent.click(screen.getByLabelText(/House damage \/ shelter displacement/i));
    fireEvent.click(screen.getByLabelText(/Immediate rations \/ clothing \/ utensils/i));
    expect(screen.getByRole('alert').textContent).toContain('Select at least one impact or benefit category');
  });

  it('renders loading state with aria-busy and status role', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" initialLoading />);
    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-busy')).toBe('true');
    expect(status.textContent).toContain('Loading jurisdiction rules');
  });

  it('renders offline notice when browser reports offline status', () => {
    const onLineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
    onLineSpy.mockRestore();
  });

  it('catches rendering errors in error boundary and recovers cleanly on reset', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(
      <DisasterReliefApplication6910 referenceDate="2026-12-30" forceError />
    );
    expect(screen.getByRole('alert').textContent).toContain('Unable to display Disaster Relief workflow');

    rerender(<DisasterReliefApplication6910 referenceDate="2026-12-30" forceError={false} />);
    fireEvent.click(screen.getByRole('button', { name: /Reset workflow/i }));
    expect(screen.getByRole('tab', { name: 'Guided Navigator' })).toBeTruthy();
    consoleSpy.mockRestore();
  });

  it('handles empty source and status filter states with working reset buttons', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Stages & Statuses' }));
    fireEvent.change(screen.getByLabelText(/Search status wording/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No status explanations match your filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset status filters/i }));
    expect(screen.getByText(/Pending field verification \/ Panchnama/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Corrections' }));
    fireEvent.change(screen.getByLabelText(/Search catalog/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No official sources match your current filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getByText(/Official Source Catalog & Freshness Audit/i)).toBeTruthy();
  });

  it('generates redacted correction drafts and rejects unofficial URLs', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Corrections' }));
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL reference/i), {
      target: { value: 'https://unofficial.example.com/' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what changed/i), {
      target: { value: 'Link updated on portal; call 9876543210 for details.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('allowlisted official');

    fireEvent.change(screen.getByLabelText(/Official HTTPS URL reference/i), {
      target: { value: 'https://ndmindia.mha.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const output = screen.getByText(/Local Redacted Correction Draft Ready/i).closest('.drap-draft-output');
    expect(within(output).getByText(/REDACTED-PHONE/i)).toBeTruthy();
    expect(output.textContent).not.toContain('9876543210');
  });

  it('defaults to memory-only, saves opt-in selections without notes, and deletes on revoke/clear', () => {
    render(<DisasterReliefApplication6910 referenceDate="2026-12-30" />);

    // Enter private notes first
    fireEvent.click(screen.getByRole('tab', { name: 'Documents & Export' }));
    fireEvent.change(screen.getByLabelText(/Session-only preparation notes/i), {
      target: { value: 'Private note 2345 6789 0123' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Sensitive pattern detected');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Enable consent
    fireEvent.click(screen.getByRole('tab', { name: 'Privacy & Storage' }));
    const toggle = screen.getByLabelText(/Opt in to remember non-sensitive selections/i);
    fireEvent.click(toggle);
    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).toBeTruthy();
    expect(saved).not.toContain('Private note');
    expect(saved).not.toContain('2345 6789 0123');

    // Revoke consent deletes immediately
    fireEvent.click(toggle);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/consent revoked/i)).toBeTruthy();

    // Re-enable and click Clear all local data
    fireEvent.click(toggle);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
