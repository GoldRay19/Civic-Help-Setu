// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, vi, afterEach } from 'vitest';
import routes from '../../learn/routes/anganwadi-supply-monitor';
import { privateImage } from '../challanReview/files';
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
it('announces failures and separates comparisons across states and accounts', async () => {
  const fetcher = vi.fn(async () => ({ ok: false }));
  const host = await mount(fetcher);
  expect(host.querySelector('[role=status]').textContent).toContain('unavailable');
  const city = host.querySelector('select');
  change(city, 'HP');
  const plan = host.querySelector('.awc-supply-plan');
  for (const el of plan.querySelectorAll('input,select,textarea'))
    expect(el.labels.length).toBeGreaterThan(0);
  const link = plan.querySelector('select');
  change(link, 'Unavailable');
  expect(plan.querySelector('[role=status]').textContent).toContain('service');
  const approve = [...plan.querySelectorAll('[type=checkbox]')].at(-1);
  act(() => approve.click());
  expect(plan.querySelector('button').disabled).toBe(false);
  change(link, 'Available');
  expect(plan.querySelector('button').disabled).toBe(true);
  change(city, 'UP');
  expect(link.value).toBe('Unknown');
  change(city, 'HP');
  expect(link.value).toBe('Available');
  expect(fetcher).toHaveBeenCalledTimes(1);
  actor.user = { id: 'another' };
  const { default: Navigator } = await routes[0].load();
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Navigator />
      </MemoryRouter>,
    ),
  );
  change(host.querySelector('select'), 'HP');
  expect(host.querySelector('.awc-supply-plan select').value).toBe('Unknown');
  click(host, 'Reset filters');
  expect(host.querySelectorAll('article')).toHaveLength(6);
});
it('restores inventory with current references and rejects wrong city', async () => {
  const { blank } = await import('./plan');
  const host = await mount(async () => ({
    ok: true,
    json: async () => ({ 'up-report': { state: 'approved', revision: 0 } }),
  }));
  expect(host.textContent).toContain('Partial review');
  expect(host.querySelector('a[href="https://jansunwai.up.nic.in/"]')).toBeTruthy();
  change(host.querySelector('select'), 'UP');
  const input = host.querySelector('input[accept=".json"]');
  const data = { ...blank, area: 'UP', items: ['Dated notice'], references: ['example.com'] };
  const file = {
    name: 'plan.json',
    size: 850,
    type: 'application/json',
    text: async () => JSON.stringify(data),
  };
  Object.defineProperty(input, 'files', { value: [file] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(host.querySelector('pre').textContent).toContain('[x] Dated notice');
  expect(host.querySelector('pre').textContent).not.toContain('example.com');
  expect(host.querySelector('.awc-supply-plan button').disabled).toBe(true);
  data.area = 'HP';
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(host.textContent).toContain('Cannot restore');
  await expect(privateImage(new File(['x'], 'test.png', { type: 'text/plain' }))).rejects.toThrow();
});

it('keeps keyboard focus in filter order and announces the filtered count', async () => {
  const host = await mount();
  const controls = [
    ...host.querySelectorAll('.awc-supply-filters select,.awc-supply-filters input'),
  ];
  expect(controls.map((el) => el.labels[0].textContent.trim().split('·')[0].slice(0, 4))).toEqual([
    'Stat',
    'Cate',
    'Sear',
  ]);
  for (const control of controls) {
    control.focus();
    expect(document.activeElement).toBe(control);
    expect(control.tabIndex).toBe(0);
  }
  change(controls[0], 'HP');
  change(controls[1], 'Services');
  expect(host.querySelector('[role=status]').textContent).toContain('1 result');
});
