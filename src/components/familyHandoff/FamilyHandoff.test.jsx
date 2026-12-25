// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import FamilyHandoff from './FamilyHandoff';
import { needsReview, record, services, audit } from './graph';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const date = '2026-01-01';
it('flags inconsistent instructions until human clarification', () => {
  const first = record([], date, 1, 0, 'AB12', date, 'reuse');
  const both = record(first, date, 1, 1, 'AB12', date, 'new');
  expect(needsReview(first)).toBe(false);
  expect(needsReview(both)).toBe(true);
  expect(needsReview(record(both, date, 5, 1, '', date))).toBe(false);
  expect(both).toHaveLength(2);
});
it('rejects full identifiers, duplicates and invalid dates', () => {
  expect(record([], date, 0, 1, '123456789012', date)).toBeNull();
  expect(record([], '2025-02-30', 0, 1, '', date)).toBeNull();
  const events = record([], date, 0, 1, '', date);
  expect(record(events, date, 0, 1, '', date)).toBeNull();
});
it('links the latest revision to the rule', () => {
  for (const [id,rule] of Object.entries(services)) {
    const last = audit.filter(row => row.id === id).at(-1);
    expect(last.url).toBe(rule.url);
    expect(Date.parse(last.reviewed)).toBeGreaterThan(Date.parse(rule.effective));
  }
});
it('isolates state pairs and prints in Hindi', () => {
  const print = vi.spyOn(window,'print').mockImplementation(() => expect(document.body.classList.contains('family-print')).toBe(true));
  const ui = destination => <FamilyHandoff origin="Bihar" destination={destination} language="en" />;
  const view = render(ui('Kerala'));
  fireEvent.click(screen.getByText('Family service handoffs'));
  fireEvent.click(screen.getByText('Dependant'));
  fireEvent.click(screen.getByText('Add to handoff'));
  expect(screen.getByText(/Dependant 1/)).toBeTruthy();
  view.rerender(ui('Delhi'));
  expect(screen.queryByRole('article')).toBeNull();
  view.rerender(ui('Kerala'));
  fireEvent.click(screen.getByText('हिन्दी'));
  fireEvent.click(screen.getByText('परिवार सारांश प्रिंट करें'));
  expect(print).toHaveBeenCalledOnce();
  expect(document.body.classList.contains('family-print')).toBe(false);
});
