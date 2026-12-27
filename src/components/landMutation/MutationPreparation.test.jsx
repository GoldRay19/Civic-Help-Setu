// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import MutationPreparation from './MutationPreparation';

afterEach(() => {
  cleanup();
  localStorage.removeItem('civic-setu:land-preparation:v1');
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function choose(state = 'Maharashtra', type = 'gift') {
  fireEvent.change(screen.getByLabelText('Worksheet state or territory'), { target: { value: state } });
  fireEvent.change(screen.getByLabelText('Worksheet request type'), { target: { value: type } });
}

describe('land record preparation worksheet', () => {
  it('prepares a source-linked checklist, timeline and editable draft', () => {
    render(<MutationPreparation />);
    choose();
    expect(screen.getByText(/Local terminology: Ferfar/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Mahabhulekh/ })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Registered gift deed copy, if available'));
    fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'receipt' } });
    fireEvent.change(screen.getByLabelText('Event date'), { target: { value: '2026-07-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add event' }));
    expect(screen.getByText(/2026-07-01 · Application receipt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare neutral follow-up' }));
    expect(screen.getByLabelText('Review and edit before sharing').value).toContain('gift request');
    expect(screen.getByText(/No request has been sent/)).toBeTruthy();
  });

  it('requires consent for local save, restores and deletes only structured data', () => {
    render(<MutationPreparation />);
    choose('Karnataka', 'inheritance');
    expect(screen.getByText(/Local routing is unverified/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save worksheet' }).disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I consent to saving/));
    fireEvent.click(screen.getByRole('button', { name: 'Save worksheet' }));
    expect(JSON.parse(localStorage.getItem('civic-setu:land-preparation:v1')).state).toBe('Karnataka');
    choose('Uttar Pradesh', 'title');
    expect(screen.getByText(/title dispute needs independent legal advice/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume saved worksheet' }));
    expect(screen.getByLabelText('Worksheet state or territory').value).toBe('Karnataka');
    fireEvent.click(screen.getByRole('button', { name: 'Delete saved worksheet' }));
    expect(localStorage.getItem('civic-setu:land-preparation:v1')).toBeNull();
  });

  it('handles unavailable storage and resets checklist when the scope changes', () => {
    render(<MutationPreparation />);
    choose();
    fireEvent.click(screen.getByLabelText('Registered gift deed copy, if available'));
    choose('Uttar Pradesh', 'sale');
    expect(screen.getByLabelText('Registered sale deed copy, if available').checked).toBe(false);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => { throw new Error('unavailable'); });
    fireEvent.click(screen.getByRole('button', { name: 'Delete saved worksheet' }));
    expect(screen.getByText(/Device storage is unavailable/)).toBeTruthy();
  });
});

it('checks inheritance dependencies, missing records and changed jurisdiction', async () => {
  vi.setSystemTime(new Date('2026-12-28T00:00:00Z'));
  render(<MutationPreparation />);
  choose('Assam', 'inheritance');
  expect(await screen.findByText(/consent if other next of kin/)).toBeTruthy();
  expect(screen.getByText(/leave it unchecked/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Compare area and units/));
  fireEvent.change(screen.getByLabelText('Event type'), { target: { value: 'receipt' } });
  fireEvent.change(screen.getByLabelText('Event date'), { target: { value: '2024-02-29' } });
  fireEvent.click(screen.getByText('Add event'));
  expect(screen.getByText(/Acknowledgement dated/)).toBeTruthy();
  choose('Delhi', 'gift');
  expect(screen.getByText(/proclamation/)).toBeTruthy();
  expect(screen.getByLabelText(/Compare area and units/).checked).toBe(false);
  expect(screen.queryByText(/Acknowledgement dated/)).toBeNull();
  expect(screen.queryByText(/Jamabandi means/)).toBeNull();
});

it('recovers a corrected source while suppressing the old instructions', async () => {
  const [base] = (await import('../../data/mutationDependencies')).default;
  const current = { ...base, version: 2, verified: new Date().toISOString().slice(0, 10),
    status: 'corrected', overview: 'Updated routing', cases: {} };
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue([base, current]);
  render(<MutationPreparation load={load} />);
  choose('Assam', 'sale');
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText('Updated routing')).toBeTruthy();
  expect(screen.getByText(/superseded/)).toBeTruthy();
  expect(screen.queryByText(/Jamabandi means/)).toBeNull();
});
