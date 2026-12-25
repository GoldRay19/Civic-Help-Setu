// @vitest-environment jsdom
import { afterEach, it, expect } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import Disclosure from './Disclosure';
import { build, matrix, analyse, chronology } from './records';

afterEach(cleanup);
const text = 'Road repair order;\n Park inspection';
const version = build(text, 'pwd', '2025', 1);

it('preserves wording and assigns independent item references', () => {
  expect(version.original).toBe(text);
  expect(version.items.map(i => i.id)).toEqual(['V1-1','V1-2']);
  expect(() => build('a;a','pwd','2025',1)).toThrow();
  expect(() => build(text,'unknown',' ',1)).toThrow();
});

it.each([['V1-1 transferred', 'Transferred'], ['Road repair partially provided','Partial'],
  ['Park inspection attached','Unanswered'], ['V1-1 not supplied','Unanswered'],
  ['V1-1 attached','Mention found'], ['V1-1 forwarded. V1-1 redacted','Mixed signals']])('interprets %s cautiously', (reply, expected) => {
  expect(analyse(version.items[0], reply)).toBe(expected);
});

it('keeps later outcomes across clarification events and isolates versions', () => {
  const events = [
    { id: 'V1-1', date: '2025-03-02', status: 'Answered' },
    { id: 'V1-1', date: '2025-03-01', status: 'Transferred' },
    { id: 'V1-1', date: '2025-03-03', status: '' },
  ];
  expect(chronology(events)[0].status).toBe('Transferred');
  expect(matrix(version, events).map(row => row.status)).toEqual(['Answered','Unanswered']);
  expect(matrix(build(text,'pwd','2025',2), events)[0].status).toBe('Unanswered');
});

it('separates text suggestions from recorded outcomes', () => {
  render(<Disclosure />);
  fireEvent.click(screen.getByText(/Public records request builder/));
  const fill = (label,value) => fireEvent.change(screen.getByLabelText(label), {target:{value}});
  fill(/financial year/, '2025');
  fill(/Original request/, text);
  fill('Park inspection','parks');
  fireEvent.click(screen.getByText('Save new draft version'));
  fill(/Redacted reply/, 'V1-2 transferred');
  expect(screen.getByText('Text suggestion · Transferred')).toBeTruthy();
  expect(screen.getByText(/NDMC Horticulture · Recorded status · Unanswered/)).toBeTruthy();
});
