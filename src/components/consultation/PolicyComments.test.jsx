// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PolicyComments from './PolicyComments';
import { changes, checks, revision, versions } from './consultation';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const draft = { id: 'Q9', author: 'A', comment: 'Explain ICT.', evidence: 'Report', description: '' };

it('distinguishes extensions and corrigenda from original deadlines', () => {
  expect(changes(versions)[0].fields).toEqual(['comments', 'replies']);
  const correction = { ...versions[1], kind: 'Corrigendum', channel: 'new channel' };
  expect(changes([...versions, correction])[1].fields).toEqual(['channel']);
  render(<PolicyComments />);
  expect(screen.getAllByText(/superseded/)).toHaveLength(2);
  expect(screen.getByText('Extension').getAttribute('href')).toBe(versions[1].url);
});

it('requires attribution and valid question IDs', () => {
  for (const values of [{ author: ' ' }, { id: 'Q0' }, { comment: ' ' }]) {
    expect(() => revision([], { ...draft, ...values })).toThrow();
  }
  expect(checks(draft)).toHaveLength(2);
});

it('keeps separate drafts, attributed copies and anchored evidence without requests', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  render(<PolicyComments />);
  const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fill('Contributor alias', 'Alex');
  fill('Comment on Q9', 'First text');
  fill(/Evidence references/, 'Study page 2');
  fireEvent.click(screen.getByText('Record revision'));
  fill('Consultation question', 'Q16');
  expect(screen.getByLabelText('Comment on Q16').value).toBe('');
  expect(screen.getByText(/Check explanation/).getAttribute('href')).toContain('#page=47');
  fill('Consultation question', 'Q9');
  expect(screen.getByLabelText('Comment on Q9').value).toBe('First text');
  fill('Contributor alias', 'Sam');
  fill('Comment on Q9', 'Second text');
  fireEvent.click(screen.getByText('Record revision'));
  expect(screen.getByText(/#1 · Q9 · Alex/)).toBeTruthy();
  expect(screen.getByText(/#2 · Q9 · Sam/)).toBeTruthy();
  expect(screen.getByText('First text')).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
});
