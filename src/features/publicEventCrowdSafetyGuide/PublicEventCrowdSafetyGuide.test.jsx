// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicEventCrowdSafetyGuide from './PublicEventCrowdSafetyGuide.jsx';
import { clearGuideState } from './storage.js';

afterEach(() => {
  cleanup();
  clearGuideState();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <PublicEventCrowdSafetyGuide {...props} />
    </MemoryRouter>
  );
}

describe('PublicEventCrowdSafetyGuide UI', () => {
  it('renders independent notice, emergency banner, and provenance box', () => {
    renderGuide();
    expect(
      screen.getByRole('heading', {
        name: /Public Event Crowd Safety Permission and Complaint Guide/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/NOT affiliated with any government agency/i)).toBeTruthy();
    expect(screen.getByText(/Call 112/i)).toBeTruthy();
    expect(screen.getByText(/Source Provenance/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, End, Home)', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Plan/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /2\. Safety & Access/i }).getAttribute('aria-selected')
    ).toBe('true');

    const secondTab = screen.getByRole('tab', { name: /2\. Safety & Access/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(
      screen.getByRole('tab', { name: /8\. Glossary/i }).getAttribute('aria-selected')
    ).toBe('true');

    const lastTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(
      screen.getByRole('tab', { name: /1\. Route & Plan/i }).getAttribute('aria-selected')
    ).toBe('true');
  });

  it('updates warnings when switching to outdated or conflicting jurisdictions', () => {
    renderGuide();
    const select = screen.getByLabelText(/State \/ UT \/ Jurisdiction/i);

    fireEvent.change(select, { target: { value: 'delhi_nct' } });
    expect(screen.getByText(/overdue for re-verification/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'uttar_pradesh' } });
    expect(screen.getByText(/Police Commissionerate or DM\/ADM district/i)).toBeTruthy();
  });

  it('validates invalid crowd count and date inputs inline', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Estimated Peak Crowd Size/i), {
      target: { value: '-10' },
    });
    expect(screen.getByText(/whole number between 1 and 1,000,000/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Planned Event Date/i), {
      target: { value: '2026-02-31' },
    });
    expect(screen.getByText(/valid calendar date in YYYY-MM-DD/i)).toBeTruthy();
  });

  it('triggers urgent emergency alert for active crowd crush complaints', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/What do you need help with/i), {
      target: { value: 'safety_complaint' },
    });
    fireEvent.change(screen.getByLabelText(/Safety Concern Type/i), {
      target: { value: 'immediate_crush_or_stampede' },
    });
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => el.textContent.includes('Immediate Life-Safety Danger'))).toBe(
      true
    );
  });

  it('renders loading, empty, and error states cleanly and recovers', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: /Preview Loading State/i }));
    expect(screen.getByText(/Loading crowd safety guidance/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Empty State/i }));
    expect(screen.getByText(/No matching guidance selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Error State/i }));
    expect(screen.getByText(/Unable to display local view/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Return to Guide/i })[0]);
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('enforces consent before saving local drafts and supports language switch', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(screen.getByText(/Opt-in consent is required/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Allow saving my non-sensitive checklist/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(screen.getByText(/Draft saved locally with automatic redaction/i)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: /Language/i }), {
      target: { value: 'hi' },
    });
    expect(
      screen.getByRole('heading', {
        name: /सार्वजनिक कार्यक्रम भीड़ सुरक्षा अनुमति और शिकायत मार्गदर्शिका/i,
      })
    ).toBeTruthy();
  });
});
