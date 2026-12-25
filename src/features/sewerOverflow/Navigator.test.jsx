// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, vi, afterEach } from 'vitest';
import routes from '../../learn/routes/sewer-overflow-reporting';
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
it('isolates sites, announces duplicate entries and invalidates export approval on edit', async () => {
  const host = await mount();
  const city = host.querySelector('select');
  expect(city.labels[0].textContent).toContain('Municipality');
  change(city, 'DL');
  click(host, 'Add event');
  click(host, 'Add event');
  expect(host.querySelector('.sewer-controls [role=status]').textContent).toContain(
    'already recorded',
  );
  const consent = host.querySelector('.sewer-plan input[type=checkbox]');
  expect(consent.checked).toBe(false);
  act(() => consent.click());
  expect(host.querySelector('.sewer-plan pre').textContent).toContain('delhijalboard.delhi.gov.in');
  click(host, 'Edit');
  expect(document.activeElement.type).toBe('date');
  expect(consent.checked).toBe(false);
  click(host, 'Save correction');
  change(city, 'MH');
  expect(host.querySelector('pre')).toBeNull();
  change(city, 'DL');
  expect(host.querySelector('pre')).toBeTruthy();
  click(host, 'Clear all sites');
  expect(host.querySelector('pre')).toBeNull();
});
it('restores a validated draft without sending evidence, then clears on account change', async () => {
  const fetcher = vi.fn(async (_, options) =>
    options.method
      ? { ok: false, status: 429 }
      : { ok: true, json: async () => ({ 'dl-report': { state: 'approved', revision: 2 } }) },
  );
  const host = await mount(fetcher);
  const data = {
    version: 1,
    area: 'DL',
    site: 'Site B',
    note: 'Private observation',
    entries: [entry()],
  };
  const input = host.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', {
    value: [
      {
        name: 'site.json',
        type: 'application/json',
        size: 450,
        text: async () => JSON.stringify(data),
      },
    ],
  });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(host.querySelector('pre').textContent).toContain('Private observation');
  await act(async () => host.querySelector('form button').click());
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
    id: 'dl-report',
    action: 'report',
    revision: 2,
    reason: 'Broken link',
  });
  expect(host.textContent).toContain('Too many requests');
  actor.user = { id: 'second' };
  const { default: Navigator } = await routes[0].load();
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Navigator />
      </MemoryRouter>,
    ),
  );
  expect(host.textContent).not.toContain('Private observation');
  expect(host.querySelector('nav[aria-label="Recorded sites"]')).toBeNull();
});
it('handles unlisted cities, reset and failed access to reviews', async () => {
  const host = await mount(async () => {
    throw Error();
  });
  expect(host.textContent).toContain('unverified');
  expect(host.querySelector('form')).toBeNull();
  change(host.querySelector('select'), 'unavailable');
  expect(host.querySelector('article')).toBeNull();
  expect(host.textContent).toContain('No verified destination');
  click(host, 'Reset filters');
  expect(host.querySelectorAll('article')).toHaveLength(7);
});
it.each([
  { type: 'image/jpeg', name: 'photo.png', size: 64 },
  { type: 'image/png', name: 'photo.txt', size: 64 },
  { type: 'image/png', name: 'photo.png', size: 3000000 },
])('rejects unsafe evidence %o', async (file) => {
  await expect(privateImage(file)).rejects.toThrow();
});
it('only requests location on explicit action and discards late fixes', async () => {
  let success;
  const getCurrentPosition = vi.fn((fn) => {
    success = fn;
  });
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition }, onLine: true });
  const host = await mount();
  change(host.querySelector('select'), 'DL');
  click(host, 'Add event');
  expect(getCurrentPosition).not.toHaveBeenCalled();
  click(host, 'Use approximate location');
  act(() => success({ coords: { latitude: 28.613991, longitude: 77.20901 } }));
  expect(host.querySelector('pre').textContent).toContain('28.61, 77.21');
  expect(host.textContent).not.toContain('28.613991');
  click(host, 'Remove location');
  click(host, 'Use approximate location');
  click(host, 'Remove location');
  act(() => success({ coords: { latitude: 28.61, longitude: 77.21 } }));
  expect(host.querySelector('pre').textContent).toContain('Location omitted');
});
it('renders the existing sewer guide and links to the registered workflow', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const { default: Guide } = await import('../../pages/SewerSepticServiceGuidePage');
  const host = document.createElement('div');
  root = createRoot(host);
  await act(async () => root.render(<Guide />));
  expect(host.querySelector('select').value).toContain('Sewer connection');
  expect(host.querySelector('a[href="/learn/' + routes[0].path + '"]')).toBeTruthy();
});

it('keeps reporting usable when location permission is denied', async () => {
  vi.stubGlobal('navigator', {
    geolocation: { getCurrentPosition: (_, fail) => fail() },
    onLine: true,
  });
  const host = await mount();
  const filters = host.querySelectorAll('.sewer-filters select');
  filters[0].focus();
  expect(document.activeElement).toBe(filters[0]);
  change(filters[0], 'MH');
  change(filters[1], 'Pollution');
  expect(host.querySelector('[role=status]').textContent).toContain('1 result');
  click(host, 'Use approximate location');
  expect(host.textContent).toContain('Location unavailable or denied');
  click(host, 'Add event');
  expect(host.querySelector('pre').textContent).toContain('Location omitted');
});
