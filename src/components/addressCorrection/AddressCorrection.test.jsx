// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AddressCorrection from './AddressCorrection';
import { addEvent, compare, freshness } from './routes';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('compares corresponding fields without comparing unrelated IDs', () => {
  const rows = compare({ tax: { reference:'123', house:'01', street:'A  Road' }, water:{ reference:'456', house:'1', street:'a road' } });
  expect(rows.map(row => row.status)).toEqual(['Different','Same where entered','Insufficient data','Insufficient data','Insufficient data']);
});

it('flags unknown, future and stale mappings', () => {
  const check = date => freshness(date,'2026-04-01');
  expect(check('')).toBe('Unknown');
  expect(check('2026-04-02')).toBe('Unknown');
  expect(check('2026-01-01')).toBe('Review overdue');
  expect(check('2026-01-02')).toBe('Recently checked');
});

it('orders replies and rejects invalid events', () => {
  const event = { office:'Ward office', response:'Referred', date:'2025-03-01' };
  expect(addEvent([event],{...event,date:'2025-02-28'},event.date)[0].date).toBe('2025-02-28');
  expect(() => addEvent([],{...event,date:'2025-02-30'},event.date)).toThrow();
  expect(() => addEvent([],{...event,response:' '},event.date)).toThrow();
});

it('isolates municipal data, routes and requested wording without persistence', () => {
  const save = vi.spyOn(Storage.prototype,'setItem');
  render(<AddressCorrection />);
  const fill = (label,value) => fireEvent.change(screen.getByLabelText(label),{target:{value}});
  fill('Municipality','delhi');
  fill('Record to correct','water');
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  fill(/Utility reference/,'AB12');
  fill(/Requested wording/,'Private correction');
  fill('Municipality','thane');
  expect(screen.getByLabelText(/Utility reference/).value).toBe('');
  expect(screen.getByLabelText(/Requested wording/).value).toBe('');
  expect(screen.queryByRole('checkbox')).toBeNull();
  fill('Municipality','delhi');
  expect(screen.getByLabelText(/Utility reference/).value).toBe('AB12');
  expect(save).not.toHaveBeenCalled();
});
