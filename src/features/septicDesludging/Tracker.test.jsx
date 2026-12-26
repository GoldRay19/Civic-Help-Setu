// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { clearSnapshot, readSnapshot } from './storage';
import Tracker from './Tracker.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  clearSnapshot();
});
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = name => fireEvent.click(screen.getByRole('button', { name }));

function fill() {
  change(/Municipality/, 'ajmer');
  change(/Operator or booking channel/, 'nagar-nigam');
  change(/Declared facility/, 'khanpura');
  change(/Actual service date/, '2024-01-01');
  change(/Service receipt reference/, 'SAMPLE-123');
}

it('keeps a private flagged history and updates a visit without creating duplicates', () => {
  render(<Tracker />);
  fill();
  change(/Disposal evidence/, 'missing');
  click('Record visit');
  expect(screen.getByText(/Flagged for Municipal Corporation Ajmer/)).toBeTruthy();
  expect(readSnapshot()).toBeNull();
  fill();
  change(/Service receipt reference/, 'sample123');
  click('Record visit');
  expect(screen.getByRole('alert').textContent).toContain('duplicate');
  click(/Update visit or add/);
  change(/Disposal evidence/, 'received');
  change(/Disposal receipt date/, '2024-01-02');
  change(/Disposal receipt reference/, 'DEMO-987');
  click('Update visit');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByText(/Disposal receipt reported/, { selector: 'p' })).toBeTruthy();
  expect(screen.queryByText(/Flagged for/)).toBeNull();
  expect(screen.getByText(/Household report/, { selector: 'pre' }).textContent).not.toContain('DEMO-987');
});

it('restores an unfinished form offline only on request and supports deletion', () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const { unmount } = render(<Tracker />);
  change(/Municipality/, 'bmc');
  change(/Planned visit/, '2027-01-10');
  fireEvent.click(screen.getByLabelText(/Agree on a time/));
  click('Save snapshot');
  unmount();
  render(<Tracker />);
  expect(screen.queryByLabelText(/Planned visit/)).toBeNull();
  click('Restore snapshot');
  expect(screen.getByLabelText(/Planned visit/).value).toBe('2027-01-10');
  expect(screen.getByLabelText(/Agree on a time/).checked).toBe(true);
  click('Clear all');
  click(/Delete form/);
  expect(readSnapshot()).toBeNull();
  expect(screen.getByLabelText(/Municipality/).value).toBe('');
});

it('announces incomplete forms and blocked storage without losing input', () => {
  render(<Tracker />);
  change(/Municipality/, 'ajmer');
  click('Record visit');
  expect(screen.getByRole('alert').textContent).toContain('service date');
  expect(document.activeElement).toBe(screen.getByRole('alert').parentElement);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error(); });
  click('Save snapshot');
  expect(screen.getByRole('alert').textContent).toContain('Cannot save');
  expect(screen.getByLabelText(/Municipality/).value).toBe('ajmer');
});

it('rechecks authorization when the actual visit moves past the recorded expiry', () => {
  render(<Tracker />);
  fill();
  change(/Planned visit/, '2024-01-01');
  change(/Agreed time/, '08:35');
  change(/Authorization valid through/, '2024-01-01');
  change(/Operator authorization check/, 'checked');
  expect(screen.queryByText(/Reported authorization expired/)).toBeNull();
  change(/Actual service date/, '2024-01-02');
  expect(screen.getByLabelText(/Operator authorization check/).value).toBe('');
  expect(screen.getByText(/Reported authorization expired/)).toBeTruthy();
  click('Record visit');
  const preview = screen.getByText(/Household report/, { selector: 'pre' }).textContent;
  expect(preview).toContain('2024-01-01 08:35 IST');
  expect(preview).toContain('Reported authorization expired');
});
