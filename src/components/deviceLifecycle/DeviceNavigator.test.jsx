// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DeviceNavigator from './DeviceNavigator';
afterEach(cleanup);

it('shows scoped sources and requires review before export', () => {
  render(<DeviceNavigator />);
  fireEvent.change(screen.getByLabelText('Supplier context'), { target: { value: 'ALIMCO' } });
  expect(screen.getByText(/ALIMCO publishes service/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Pathway'), { target: { value: 'assistance' } });
  expect(screen.getByText(/Published continuation period ended/)).toBeTruthy();
  const button = screen.getByText('Export service history');
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I reviewed the information/));
  expect(button.disabled).toBe(false);
  fireEvent.click(screen.getByLabelText('Caregiver-assisted preparation'));
  expect(button.disabled).toBe(true);
});
