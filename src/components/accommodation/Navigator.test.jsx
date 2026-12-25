// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Navigator from './Navigator';
import { chronology, stages } from './pathways';

afterEach(cleanup);
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('separates jurisdictions and pauses escalation when policy conflicts', () => {
  render(<Navigator />);
  expect(screen.getByText('Human review needed')).toBeTruthy();
  choose('Employer context', 'central');
  expect(screen.getByText(/under central jurisdiction/)).toBeTruthy();
  choose('Employer context', 'state');
  expect(screen.queryByText(/under central jurisdiction/)).toBeNull();
  expect(screen.getByText('State and UT commissioner directory').href).toContain('ccpd.nic.in');
  fireEvent.click(screen.getByLabelText(/Policy or jurisdiction/));
  expect(screen.queryByText('Employer grievance route')).toBeNull();
  expect(screen.getByText('Human review needed')).toBeTruthy();
});

it('offers all stages and alternative formats without free text or uploads', () => {
  render(<Navigator />);
  choose('Communication preference', '1');
  expect(stages).toHaveLength(6);
  stages.forEach(([, phrase], i) => {
    choose('Planning stage', String(i));
    expect(screen.getByText(/My preferred communication/).textContent).toContain(phrase);
    expect(screen.getByText(/My preferred communication/).textContent).toContain('large print');
  });
  expect(document.querySelector('textarea,input[type=text],input[type=file]')).toBeNull();
});

it('orders events and omits unrelated fields', () => {
  const row = { date: '2026-02-02', stage: 1, record: 1, name: 'private' };
  expect(chronology([row, { ...row, date: '2026-01-01' }])).toBe(
    '2026-01-01 — Acknowledgement — Receipt\n2026-02-02 — Acknowledgement — Receipt');
});

it('prevents duplicates and requires fresh consent after edits', () => {
  render(<Navigator />);
  const add = date => {
    choose('Event date', date);
    fireEvent.click(screen.getByText('Add event'));
  };
  add('2025-01-01');
  add('2025-01-01');
  expect(screen.getByText(/already listed/)).toBeTruthy();
  expect(screen.queryByText('Download chronology')).toBeNull();
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(decodeURIComponent(screen.getByText('Download chronology').href)).toContain('2025-01-01 — Request');
  add('2025-01-02');
  expect(screen.queryByText('Download chronology')).toBeNull();
  fireEvent.click(screen.getByText('Clear chronology'));
  expect(screen.queryByRole('listitem')).toBeNull();
});
