// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CommunityEmergencyVolunteerGuide from './CommunityEmergencyVolunteerGuide.jsx';
import GuidePageWrapper from '../../components/nsoc26-guides/CommunityEmergencyVolunteerGuide.jsx';
import guideManifest from '../../data/nsoc26-guides/community-emergency-volunteer-guide.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/nsoc26-guides/community-emergency-volunteer-guide']}>
      <CommunityEmergencyVolunteerGuide {...props} />
    </MemoryRouter>,
  );
}

describe('CommunityEmergencyVolunteerGuide', () => {
  afterEach(() => cleanup());

  it('registers with the guide catalogue manifest and renders official provenance', () => {
    expect(guideManifest.id).toBe('community-emergency-volunteer-guide');
    expect(guideManifest.pageComponent).toBe('CommunityEmergencyVolunteerGuide');

    render(
      <MemoryRouter initialEntries={['/nsoc26-guides/community-emergency-volunteer-guide']}>
        <GuidePageWrapper guide={guideManifest} />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole('heading', {
        name: /Community Emergency Volunteer Registration and Credential Verification Guide/i,
      }),
    ).toBeTruthy();
    expect(screen.getAllByText('https://aapdamitra.ndma.gov.in/').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2026-12-30').length).toBeGreaterThan(0);
    expect(screen.getByText(/Stale-data notice:/i)).toBeTruthy();
    expect(screen.getByText(/does not register volunteers/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs', () => {
    renderGuide();
    const programmesTab = screen.getByRole('tab', { name: 'Programmes' });
    programmesTab.focus();
    fireEvent.keyDown(programmesTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Verify a Claim' }).getAttribute('aria-selected')).toBe('true');

    const verifyTab = screen.getByRole('tab', { name: 'Verify a Claim' });
    fireEvent.keyDown(verifyTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Official Sources' }).getAttribute('aria-selected')).toBe('true');

    const sourcesTab = screen.getByRole('tab', { name: 'Official Sources' });
    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Programmes' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows empty state when filters match nothing and reveals expired/unverified examples explicitly', () => {
    renderGuide();
    expect(screen.queryByText(/Expired 2023–2024 Preparedness Cohort/i)).toBeNull();

    fireEvent.change(screen.getByLabelText('Search programmes or authorities'), {
      target: { value: 'does-not-exist-zzz' },
    });
    expect(screen.getByText('No matching volunteer programmes')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Reset filters' })[0]);
    fireEvent.click(screen.getByLabelText(/Show illustrative expired/i));
    expect(screen.getByText(/Expired 2023–2024 Preparedness Cohort/i)).toBeTruthy();
    expect(screen.getByText(/Unverified Social-Media "Rapid Squad" Badge/i)).toBeTruthy();
    expect(screen.getByText(/Expired — Not Active/i)).toBeTruthy();
    expect(screen.getByText(/Unverified — Not Approved/i)).toBeTruthy();
  });

  it('renders loading, error with retry, and unavailable-source states', () => {
    renderGuide();
    const modeSelect = screen.getByLabelText('Source feed state (preview)');

    fireEvent.change(modeSelect, { target: { value: 'loading' } });
    expect(screen.getByText('Loading volunteer programme guidance')).toBeTruthy();

    fireEvent.change(modeSelect, { target: { value: 'unavailable' } });
    expect(screen.getByText('Official source temporarily unavailable')).toBeTruthy();

    fireEvent.change(modeSelect, { target: { value: 'error' } });
    expect(screen.getByText(/Unable to load live volunteer guidance/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Use bundled guidance' }));
    expect(screen.getByText('Aapda Mitra & Yuva Aapda Mitra Scheme')).toBeTruthy();
  });

  it('flags expired programmes, unsupported credential claims, and chat OTP/fee red flags', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Verify a Claim' }));

    fireEvent.click(screen.getByRole('button', { name: 'Test active official' }));
    expect(screen.getByText(/Matches a Recognised Programme Framework/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Test expired programme' }));
    expect(screen.getByText(/Expired Credential Date/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Test unsupported claim' }));
    expect(screen.getByText(/Source URL Is Not an Allowlisted Official Authority/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Test chat OTP/fee red flag' }));
    expect(screen.getByText(/High-Risk Claim/i)).toBeTruthy();
  });

  it('redacts sensitive data from session-only document prep notes and brief', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Document Prep' }));

    fireEvent.click(screen.getByLabelText(/Confirm the active official onboarding notice URL/i));
    fireEvent.change(screen.getByLabelText(/Optional private questions or prep notes/i), {
      target: { value: 'Ask about ramp. Call 9876543210, Aadhaar 1234 5678 9012' },
    });

    const preview = screen.getByLabelText('Redacted preparation brief preview');
    expect(preview.textContent).toContain('Ask about ramp.');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('1234 5678 9012');

    fireEvent.click(screen.getByRole('button', { name: 'Clear session data' }));
    expect(screen.getByLabelText(/Optional private questions or prep notes/i).value).toBe('');
  });

  it('lists role boundaries, safeguarding rules, and source ownership metadata', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Boundaries & Safeguarding' }));
    expect(screen.getByText('Clinical Care, Diagnosis, or Prescriptions')).toBeTruthy();
    expect(screen.getByText(/Verify identity only via official portals/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Official Sources' }));
    expect(screen.getByText(/NDMA Community-Based Disaster Risk Reduction Division/i)).toBeTruthy();
    expect(screen.getByText(/Illustrative Example: Unreachable District Volunteer Notice Feed/i)).toBeTruthy();
  });
});
