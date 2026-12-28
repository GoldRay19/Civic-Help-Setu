// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DisasterHouseholdDamageClaimGuide from './DisasterHouseholdDamageClaimGuide.jsx';
import { clearDraft } from './storage.js';

afterEach(() => {
  cleanup();
  clearDraft();
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <DisasterHouseholdDamageClaimGuide {...props} />
    </MemoryRouter>,
  );
}

describe('DisasterHouseholdDamageClaimGuide UI', () => {
  it('separates immediate emergency help from formal damage claims and disclaims affiliation', () => {
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Disaster Relief Household Damage Assessment & Claim Guide',
    );
    expect(screen.getByText(/\[EMERGENCY — CALL 112\]/)).toBeTruthy();
    expect(screen.getByText(/\[INFORMATION ONLY — NO GUARANTEE\]/)).toBeTruthy();
    expect(screen.getByText(/No live claim, inspection, or DBT payout status/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, jurisdiction switching, and Hindi toggle', () => {
    renderGuide();

    const stateSelect = screen.getByLabelText('State / Union Territory');
    fireEvent.change(stateSelect, { target: { value: 'delhi' } });
    expect(screen.getAllByText(/\[OUTDATED\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'आपदा राहत घरेलू क्षति आकलन और दावा मार्गदर्शिका',
    );

    const routeTab = screen.getByRole('tab', { name: /1\. मार्ग/ });
    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Evidence & Document Checklist' })).toBeTruthy();
  });

  it('handles source search empty state, reset, and correction form validation/success', () => {
    renderGuide();

    fireEvent.click(screen.getByRole('tab', { name: /5\. Official Sources/ }));
    const searchInput = screen.getByLabelText('Search sources');
    fireEvent.change(searchInput, { target: { value: 'no_match_zzz' } });
    expect(screen.getByText('No matching sources found')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset source filters' }));
    expect(
      screen.getAllByText(/MHA Disaster Management Division \(NDMIndia\)/).length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Correction/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate Unsent Local Draft' }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText('Affected State / UT / District'), {
      target: { value: 'Odisha — Balasore' },
    });
    fireEvent.change(screen.getByLabelText(/Factual correction summary/i), {
      target: { value: 'District portal circular updated with new survey notice date.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Unsent Local Draft' }));
    expect(screen.getByText(/\[SUCCESS\] Local unsent correction draft ready/)).toBeTruthy();
  });

  it('renders loading, empty, and error preview states cleanly', () => {
    renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText('Loading disaster relief workflow')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Empty' }));
    expect(screen.getByText('No local scenario selected')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Error' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restore offline guide' }));
    expect(screen.getByLabelText('State / Union Territory')).toBeTruthy();
  });
});
