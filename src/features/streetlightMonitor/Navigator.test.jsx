// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, vi, afterEach } from 'vitest';
import routes from '../../learn/routes/streetlight-repair-monitor';
import { entry } from './history';
import { privateImage } from '../vectorControl/files';
let root;
const actor = vi.hoisted(() => ({ user: null }));
vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => actor }));
afterEach(() => {
  if (root) act(() => root.unmount());
  actor.user = null;
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});
async function mount(fetcher = vi.fn(async () => ({ ok: false }))) {
  vi.stubGlobal('fetch', fetcher);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { default: Navigator } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Navigator />
      </MemoryRouter>,
    ),
  );
  return host;
}
function change(node, value) {
  act(() => {
    node.value = value;
    node.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function click(host, text) {
  act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === text).click());
}
function ward(host, value) {
  const el = host.querySelector('.lamp-controls input');
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
it('isolates ward cells, announces errors and gates export on approval', async () => {
  const fetcher = vi.fn(async () => ({ ok: false }));
  const host = await mount(fetcher);
  expect(host.querySelector('[role=status]').textContent).toContain('unavailable');
  const city = host.querySelector('select');
  change(city, 'TN');
  ward(host, '12');
  const cells = host.querySelectorAll('.lamp-grid button');
  expect(cells.length).toBe(9);
  for (const el of host.querySelectorAll('select,input,textarea'))
    expect(el.labels.length).toBeGreaterThan(0);
  cells[1].focus();
  expect(document.activeElement).toBe(cells[1]);
  click(host, 'Add event');
  click(host, 'Add event');
  expect(host.textContent).toContain('already recorded');
  const consent = host.querySelector('.lamp-plan input[type=checkbox]');
  act(() => consent.click());
  expect(consent.checked).toBe(true);
  act(() => cells[1].click());
  expect(host.querySelector('pre')).toBeNull();
  act(() => cells[0].click());
  expect(host.querySelector('pre').textContent).toContain('Ward 12');
  expect(host.querySelector('.lamp-plan input[type=checkbox]').checked).toBe(false);
  ward(host, '13');
  expect(host.querySelector('pre')).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(1);
  actor.user = { id: 'other' };
  const { default: Navigator } = await routes[0].load();
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Navigator />
      </MemoryRouter>,
    ),
  );
  change(host.querySelector('select'), 'TN');
  ward(host, '12');
  expect(host.querySelector('pre')).toBeNull();
});
it('recovers the ward and evidence without imported links or approval', async () => {
  const host = await mount(async () => ({
    ok: true,
    json: async () => ({ 'mh-report': { state: 'approved', revision: 0 } }),
  }));
  expect(host.textContent).toContain('Partial review');
  expect(host.querySelector('a[href="tel:1916"]')).toBeTruthy();
  const data = {
    version: 1,
    area: 'MH',
    ward: 'K',
    site: 'E',
    entries: [entry()],
    note: '',
    references: ['example.com'],
  };
  const input = host.querySelector('input[type=file]');
  const file = {
    name: 'draft.json',
    type: 'application/json',
    size: 512,
    text: async () => JSON.stringify(data),
  };
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(host.querySelector('pre').textContent).toContain('Ward K');
  expect(host.querySelector('pre').textContent).not.toContain('example.com');
  expect(host.querySelector('.lamp-plan input[type=checkbox]').checked).toBe(false);
  await expect(privateImage(new File(['x'], 'test.png', { type: 'text/plain' }))).rejects.toThrow();
});
