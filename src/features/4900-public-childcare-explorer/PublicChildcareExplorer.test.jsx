// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PublicChildcareExplorer from './PublicChildcareExplorer.jsx';
import { FIXTURE_REFERENCE_NOW } from './__fixtures__/publicChildcareFixtures.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (typeof localStorage !== 'undefined') localStorage.clear();
});

describe('PublicChildcareExplorer (#4900)', () => {
  it('renders facility profiles with age range, capacity, operating authority, accessibility, service scope, and freshness badges', () => {
    render(<PublicChildcareExplorer offlineOverride={true} now={FIXTURE_REFERENCE_NOW} />);

    expect(
      screen.getByText(/Public Childcare Service Quality, Capacity & Inspection Record Explorer/i)
    ).toBeTruthy();
    expect(screen.getByText(/Child Privacy Guarantee:/i)).toBeTruthy();
    expect(screen.getByText(/Official vs\. Community Separation:/i)).toBeTruthy();
    expect(screen.getAllByText(/Alambagh Sector-B Palna Anganwadi-cum-Crèche/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/25 sanctioned seats/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Age range:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Operating authority:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Accessibility:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Service scope:/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Side-by-Side Facility Comparison/i)).toBeTruthy();
  });

  it('filters by jurisdiction and accessibility and supports keyboard tab navigation', () => {
    render(<PublicChildcareExplorer offlineOverride={true} now={FIXTURE_REFERENCE_NOW} />);

    const stateSelect = screen.getByLabelText(/State \/ UT/i);
    fireEvent.change(stateSelect, { target: { value: 'Tamil Nadu' } });
    expect(screen.getByText(/Showing 1 of 6 publicly supported childcare facilities/i)).toBeTruthy();
    expect(screen.getAllByText(/Adyar Zone-XIII Public Day-Care/i).length).toBeGreaterThan(0);

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    // Official inspection records link to authority sources and separate user-submitted feedback
    expect(screen.getByText(/Official Inspection Summaries & Compliance Notices/i)).toBeTruthy();
    expect(screen.getByText(/Community Feedback \(User-Submitted & Moderated\)/i)).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(tabs[3], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('distinguishes official inspection findings from moderated community feedback and blocks child-level submissions', () => {
    render(
      <PublicChildcareExplorer
        offlineOverride={true}
        initialTab="inspections"
        now={FIXTURE_REFERENCE_NOW}
      />
    );

    const officialArticles = document.querySelectorAll('[data-origin="official_record"]');
    const communityArticles = document.querySelectorAll('[data-origin="user_submitted"]');
    expect(officialArticles.length).toBeGreaterThan(0);
    expect(communityArticles.length).toBeGreaterThan(0);
    expect(screen.getAllByText(/View Original Authority Source/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/User-Submitted · Moderated/i).length).toBeGreaterThan(0);

    // Switch to feedback tab and verify child-level privacy blocker works live
    fireEvent.click(screen.getByRole('tab', { name: /Report Correction \/ Feedback/i }));
    const textarea = screen.getByLabelText(/Facility-Level Details/i);
    fireEvent.change(textarea, {
      target: { value: "Child's name: Aarav is in the daily attendance register today" },
    });
    fireEvent.click(
      screen.getByLabelText(/I confirm this submission contains zero children's names/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Submit to Moderation Queue/i }));

    expect(screen.getByRole('alert').textContent).toMatch(/Blocked child-level or sensitive input/i);
  });

  it('routes concerns to the responsible authority and switches UI language safely', () => {
    render(
      <PublicChildcareExplorer
        offlineOverride={true}
        initialTab="pathways"
        now={FIXTURE_REFERENCE_NOW}
      />
    );

    expect(screen.getByText(/Responsible Authority & Complaint Pathway/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open Responsible Authority Portal/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /NCPCR Child Rights Portal/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Interface language/i), { target: { value: 'hi' } });
    expect(
      screen.getByText(/सार्वजनिक बाल देखभाल सेवा गुणवत्ता, क्षमता और निरीक्षण रिकॉर्ड एक्सप्लोरर/i)
    ).toBeTruthy();
  });
});
