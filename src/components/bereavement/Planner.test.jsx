// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Planner from './Planner';
import { tasks, validPlan as validCityPlan } from './tasks';
import { validPlan as validAreaPlan } from './plan';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const choose = value => fireEvent.change(screen.getByRole('combobox'), { target: { value } });
const click = text => fireEvent.click(screen.getByText(text));

it('validates city and area task plans independently', () => {
  expect(validCityPlan({ city: 'chennai', selected: ['registration'], done: [] })).toBe(true);
  expect(validCityPlan({ city: 'other', selected: ['registration'], done: [] })).toBe(false);
  expect(validCityPlan({ city: 'chennai', selected: ['registration'], done: ['pension'] })).toBe(false);
  expect(validAreaPlan({ area: 'gcc', tasks: ['register'], done: [] })).toBe(true);
  expect(validAreaPlan({ area: 'other', tasks: ['notify'], done: ['release'] })).toBe(false);
  expect(tasks('kolkata').registration.url).not.toBe(tasks('chennai').registration.url);
});

it('keeps municipal guidance scoped and preserves completion through language changes', () => {
  render(<Planner />);
  choose('chennai');
  fireEvent.click(screen.getByLabelText('Pension'));
  expect(screen.queryByRole('heading', { name: /Registration/ })).toBeNull();
  fireEvent.click(screen.getByLabelText('Pension', { selector: 'article input' }));
  expect(screen.getByText('1 / 1 completed')).toBeTruthy();
  click('हिन्दी');
  expect(screen.getByText('1 / 1 पूरे')).toBeTruthy();
});

it('separates first arrangements and later administration and resets area selection', () => {
  render(<Planner />);
  choose('gcc');
  click('Certificate');
  click('Registration');
  expect(screen.getByText(/Form 2/)).toBeTruthy();
  expect(screen.getByText('First arrangements').compareDocumentPosition(screen.getByText('Later administration')) & 4).toBe(4);
  click('हिन्दी');
  expect(screen.getByText(/फ़ॉर्म 2/)).toBeTruthy();
  click('English');
  choose('ndmc');
  expect(screen.queryByText(/Form 2/)).toBeNull();
  expect(screen.getByText(/Call 1533/)).toBeTruthy();
  choose('other');
  expect(screen.getByText(/Local rules unverified/)).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
});

it('requires consent before sharing a municipal checklist', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ read: 'a'.repeat(32), revoke: 'a'.repeat(32) + '.' + 'b'.repeat(32) }) });
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  choose('kolkata');
  fireEvent.click(screen.getByLabelText('Life insurance'));
  const button = screen.getByText('Create read-only copy');
  expect(button.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I agree to store/));
  fireEvent.click(button);
  await screen.findByLabelText(/Revocation code/);
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    action: 'create', consent: true, plan: { city: 'kolkata', selected: ['insurance'], done: [] },
  });
});

it('shares only consented area checklist fields and excludes private notes', async () => {
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ access: 'abc', revoke: 'xyz' }) });
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  choose('gcc');
  click('Optional transport');
  fireEvent.change(screen.getByLabelText(/Private reminders/), { target: { value: 'private reminder' } });
  expect(screen.getByText('Create view code').disabled).toBe(true);
  click(/I agree/);
  click('Create view code');
  expect(await screen.findByDisplayValue('abc')).toBeTruthy();
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    action: 'create', consent: true, plan: { area: 'gcc', tasks: ['transport'], done: [] },
  });
});

it('keeps the printable checklist available when sharing fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error()));
  render(<Planner />);
  choose('ndmc');
  click('Optional facility');
  click(/I agree/);
  click('Create view code');
  expect(await screen.findByText(/Could not confirm/)).toBeTruthy();
  expect(screen.getByText('Print checklist')).toBeTruthy();
});
