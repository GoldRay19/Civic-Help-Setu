// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import FirstAppealIndex from './FirstAppealIndex';
import RtiDeadlinePlanner from './RtiDeadlinePlanner';
afterEach(cleanup);
it('opens the worksheet from the planner and returns to the existing flow', () => {
  render(<RtiDeadlinePlanner />);
  fireEvent.click(screen.getByText('Open first appeal record index'));
  const panel = within(screen.getByRole('region', { name: 'First appeal record index' }));
  expect(panel.getByLabelText('Application date')).toBeTruthy();
  fireEvent.click(screen.getByText('Return to general planner'));
  expect(screen.queryByRole('region', { name: 'First appeal record index' })).toBeNull();
});
it('builds an accessible private index and revokes verification on an edit', () => {
  const download = vi.fn();
  const { container } = render(<FirstAppealIndex download={download} />);
  const change = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change('Jurisdiction of deciding office', 'Central');
  change('Deciding public authority', 'dea');
  change('Application date', '2024-01-29');
  change('Public authority receipt date', '2024-01-30');
  fireEvent.click(screen.getByLabelText(/I verified the applicable/));
  fireEvent.click(screen.getByLabelText(/I verified the triggering/));
  fireEvent.click(screen.getByLabelText(/A1 · RTI request copy/));
  const button = screen.getByRole('button', { name: /Download appeal/ });
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I checked the facts/));
  fireEvent.click(button);
  expect(download.mock.calls[0][0]).toContain('2024-03-30');
  expect(download.mock.calls[0][0]).toContain('A1 · RTI request copy · Held');
  expect(container.querySelector('[type=file]')).toBeNull();
  change('Public authority receipt date', '2024-02-01');
  expect(button.disabled).toBe(true);
  expect(screen.getByLabelText(/I verified the triggering/).checked).toBe(false);
  expect(screen.getByLabelText(/Neutral appeal/).value).not.toContain('2024-03-30');
});
