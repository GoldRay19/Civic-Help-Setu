// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProbationAftercareReferralNavigator from './ProbationAftercareReferralNavigator.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderNavigator() {
  return render(
    <MemoryRouter>
      <ProbationAftercareReferralNavigator />
    </MemoryRouter>,
  );
}

describe('ProbationAftercareReferralNavigator UI', () => {
  it('routes urgent safety concerns to official 24x7 support numbers', async () => {
    const user = userEvent.setup();
    renderNavigator();

    expect(screen.getByText(/Not a Court Order or Official Referral/i)).toBeTruthy();
    const crisisBox = screen.getByLabelText(/Severe emotional distress, crisis, or fear of self-harm/i);
    await user.click(crisisBox);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('14416');
    expect(alert.textContent).toContain('Tele-MANAS');
    expect(alert.textContent).toContain('112');
  });

  it('shows unavailable services and automatic pan-India remote fallbacks', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.selectOptions(screen.getByLabelText(/Current \/ Staying District/i), 'kalahandi-od');
    await user.selectOptions(screen.getByLabelText(/Support Type/i), 'aftercare');
    await user.click(screen.getByRole('tab', { name: /2\. Service Directory/i }));

    expect(await screen.findByText(/Unavailable service notice/i)).toBeTruthy();
    expect(screen.getByTestId('service-card-svc-aftercare-kalahandi-unavailable')).toBeTruthy();
    expect(screen.getByText(/Pan-India Remote Fallback Support/i)).toBeTruthy();
    expect(screen.getByTestId('service-card-svc-counselling-telemanas')).toBeTruthy();
  });

  it('handles cross-jurisdiction referrals and blocks sensitive identifiers in briefs', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.selectOptions(screen.getByLabelText(/Home \/ Ordering District/i), 'pune-mh');
    await user.selectOptions(screen.getByLabelText(/Current \/ Staying District/i), 'bengaluru-urban-ka');

    expect(screen.getByText(/Inter-State Referral \(Different States \/ UTs\)/i)).toBeTruthy();
    expect(screen.getByText(/Do NOT assume probation or aftercare transfers automatically/i)).toBeTruthy();

    const noteField = screen.getByLabelText(/Optional general question/i);
    await user.type(noteField, 'Call me at 9876543210 for FIR/2026/7788');
    await user.click(screen.getByRole('button', { name: /Build Redacted Referral Brief/i }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/blocked for your privacy/i);
    expect(alert.textContent).not.toContain('9876543210');
    expect(alert.textContent).not.toContain('FIR/2026/7788');

    await user.clear(noteField);
    await user.type(noteField, 'Checking inter-state DPO transfer office hours.');
    await user.click(screen.getByRole('button', { name: /Build Redacted Referral Brief/i }));

    const preview = await screen.findByLabelText(/Redacted referral brief preview/i);
    expect(preview.textContent).toContain('Inter-State Referral');
    expect(preview.textContent).toContain('Submitted to any office: NO');
  });

  it('supports accessible Hindi language toggle, keyboard tabs, and Quick Clear', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(screen.getByText(/परिवीक्षा और पश्चात-देखभाल जन सेवा रेफ़रल नेविगेटर/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/भाषा/i), 'en');
    const firstTab = screen.getByRole('tab', { name: /1\. Guided Referral/i });
    firstTab.focus();
    await user.keyboard('{End}');
    expect(screen.getByRole('heading', { name: /Plain-Language Glossary/i })).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Current \/ Staying District/i), 'kalahandi-od');
    await user.click(screen.getByRole('button', { name: /Quick Clear \/ Safe Exit/i }));
    expect(screen.getByLabelText(/Current \/ Staying District/i).value).toBe('new-delhi-dl');
  });
});
