// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import ChildProtectionServiceReferral from './ChildProtectionServiceReferral.jsx';

describe('ChildProtectionServiceReferral interactive workspace', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders emergency-first scope boundary, storage disclosure, and single h1', () => {
    const { container } = render(<ChildProtectionServiceReferral referenceDate="2026-12-29" />);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Emergency: 112/i)).toBeTruthy();
    expect(screen.getByText(/Child Helpline: 1098/i)).toBeTruthy();
    expect(screen.getByText(/no server uploads, no cookies/i)).toBeTruthy();
    expect(screen.getByText(/not a legal determination/i)).toBeTruthy();
  });

  it('supports keyboard navigation across workflow tabs (ArrowRight, ArrowLeft, End, Home)', () => {
    render(<ChildProtectionServiceReferral referenceDate="2026-12-29" />);
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);
    tabs[0].focus();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'ArrowLeft' });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('updates guidance dynamically for jurisdiction, local-body, conflict, incomplete, and fallback selections', () => {
    render(<ChildProtectionServiceReferral referenceDate="2026-12-29" />);
    const profileSelect = screen.getByLabelText(/State \/ UT \/ Central profile/i);
    const localBodySelect = screen.getByLabelText(/Local-body \/ setting/i);
    const categorySelect = screen.getByLabelText(/Referral situation/i);

    fireEvent.change(profileSelect, { target: { value: 'ka-state' } });
    expect(screen.getByText(/Incomplete Official Link Notice \(Karnataka\)/i)).toBeTruthy();

    fireEvent.change(localBodySelect, { target: { value: 'rural-panchayat' } });
    expect(screen.getByText(/Village-Level \(VLCPC\)/i)).toBeTruthy();

    fireEvent.change(categorySelect, { target: { value: 'adoption-dm-oversight' } });
    expect(screen.getByText(/Conflicting Rule Versions: Civil Court vs DM\/ADM/i)).toBeTruthy();

    fireEvent.change(profileSelect, { target: { value: 'other-unverified' } });
    expect(screen.getByText(/Rules Not Pre-Loaded for This Jurisdiction/i)).toBeTruthy();
  });

  it('handles checklist progress, empty search states, status decoder, and source loading/empty states', () => {
    render(<ChildProtectionServiceReferral referenceDate="2026-12-29" />);

    fireEvent.click(screen.getByRole('tab', { name: /Authorities/i }));
    fireEvent.click(screen.getByRole('button', { name: 'District' }));
    expect(screen.getByText(/Child Welfare Committee \(CWC\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of 16 items/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search checklist items/i), {
      target: { value: 'nonexistent-query-xyz' },
    });
    expect(screen.getByText(/No checklist items match your current filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show all checklist items/i }));
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(5);

    fireEvent.click(screen.getByRole('tab', { name: /Stages & Status/i }));
    fireEvent.change(screen.getByLabelText(/Search official status terms/i), {
      target: { value: 'unmatched-term-999' },
    });
    expect(screen.getByText(/No status explanations match/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'no-matching-source-abc' },
    });
    expect(screen.getByText(/No official sources match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    fireEvent.click(screen.getByRole('button', { name: /Re-check source freshness/i }));
    expect(screen.getByText(/Checking official source freshness timestamps/i)).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.getByText(/Evaluated \d+ catalog entries locally/i)).toBeTruthy();
  });

  it('handles offline, runtime error, validation, privacy redaction, public preview exclusion, and report template', async () => {
    render(
      <ChildProtectionServiceReferral
        referenceDate="2026-12-29"
        initialError="Temporary preview error"
      />,
    );

    expect(screen.getByText(/Temporary preview error/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Dismiss error/i }));
    expect(screen.queryByText(/Temporary preview error/i)).toBeNull();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/Offline mode detected/i)).toBeTruthy();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/Offline mode detected/i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Follow-Up & Report/i }));

    fireEvent.change(screen.getByLabelText(/Current process stage/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Masked local reference label/i), {
      target: { value: '9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate session-only packet/i }));
    expect(screen.getByText(/Select the current referral or follow-up stage/i)).toBeTruthy();
    expect(screen.getByText(/Remove phone numbers, Aadhaar\/ID digits/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Current process stage/i), {
      target: { value: 'case-safe-followup' },
    });
    fireEvent.change(screen.getByLabelText(/Masked local reference label/i), {
      target: { value: 'REF-MH-2026-XX04' },
    });
    fireEvent.change(screen.getByLabelText(/Non-identifying follow-up note/i), {
      target: { value: 'Child: Sensitive Name, Aadhaar 1234 5678 9012, verified portal' },
    });
    expect(screen.getByText(/Privacy protection triggered/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Generate session-only packet/i }));
    const pres = screen.getAllByText(/Redacted session-only follow-up packet/i);
    expect(pres.length).toBeGreaterThan(0);
    const packetSection = pres[0].closest('section');
    expect(packetSection.textContent).toContain('REF-MH-2026-XX04');
    expect(packetSection.textContent).not.toContain('Sensitive Name');
    expect(packetSection.textContent).not.toContain('1234 5678 9012');

    const publicPreview = screen.getByLabelText(/Public-safe view exclusion preview/i);
    expect(publicPreview.textContent).not.toContain('REF-MH-2026-XX04');
    expect(publicPreview.textContent).not.toContain('Sensitive Name');
    expect(publicPreview.textContent).not.toContain('1234 5678 9012');

    const issueLink = screen.getByRole('link', { name: /Open GitHub issue form/i });
    expect(issueLink.getAttribute('href')).toBe('https://github.com/GoldRay19/Civic-Help-Setu/issues/new');
  });
});
