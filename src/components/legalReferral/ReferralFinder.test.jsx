// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ReferralFinder from './ReferralFinder';
import { findProviders, national, providers, stale } from './directory';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('limits routes to relevant local services', () => {
  expect(findProviders('Kerala', 'housing', 'mediation')[0].id).toBe('kerala-adr');
  expect(findProviders('Delhi', 'family', 'counselling')[0].id).toBe('east-delhi-counselling');
  expect(findProviders('Delhi', 'liberty', 'counselling')).toEqual([]);
  expect(findProviders('other', 'work', 'aid')).toEqual([]);
  expect(findProviders('Delhi', 'invalid', 'aid')).toEqual([]);
});

it('dates and links every listing and treats unknown dates cautiously', () => {
  for (const entry of [...providers, national]) {
    expect(new URL(entry.url).protocol).toBe('https:');
    const start = Date.parse(entry.checked);
    expect(stale(entry, start)).toBe(false);
    expect(stale(entry, start + 90 * 86400000)).toBe(true);
  }
  expect(stale({})).toBe(true);
});

it('separates referral from appointment and resets on office change without storage', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem');
  render(<ReferralFinder onReport={vi.fn()} />);
  fireEvent.click(screen.getByText(/Find legal support/));
  choose('Jurisdiction', 'Delhi');
  choose('Support wanted', 'aid');
  choose('Referral status', 'Referral received');
  expect(screen.getByLabelText('Appointment status').value).toBe('Not arranged');
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  choose('Office to contact', 'delhi-clinics');
  expect(screen.getByLabelText('Referral status').value).toBe('None');
  expect(screen.getAllByRole('checkbox')[0].checked).toBe(false);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(save).not.toHaveBeenCalled();
});

it('routes stale reports to the correct entry', () => {
  const report = vi.fn();
  render(<ReferralFinder onReport={report} />);
  fireEvent.click(screen.getByText(/Find legal support/));
  choose('Jurisdiction', 'Kerala');
  fireEvent.click(screen.getByText(/Report outdated contact for Kerala/));
  expect(report).toHaveBeenCalledWith('kerala-aid');
});
