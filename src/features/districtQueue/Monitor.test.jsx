// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, afterEach, vi } from 'vitest';
import * as catalog from './catalog';
import routes from '../../learn/routes/district-queue-access';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
async function mount(load) {
  const { default: Monitor } = await routes[0].load();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Monitor load={load} />
      </MemoryRouter>,
    ),
  );
}
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
function click(name) {
  act(() => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(name)).click());
}
it('shows loading, retry and an empty directory', async () => {
  let reject;
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue({ ...catalog, default: [] });
  await mount(load);
  expect(host.textContent).toContain('Loading district');
  await act(async () => reject(Error()));
  expect(host.querySelector('[role=alert]').textContent).toContain('could not load');
  await act(async () => host.querySelector('button').click());
  expect(host.textContent).toContain('0 district results');
});
it('isolates districts, preserves checklists and revokes print consent on edits', async () => {
  await mount(async () => catalog);
  click('Ludhiana');
  for (const input of host.querySelectorAll('input,textarea,select'))
    expect(input.labels.length).toBeGreaterThan(0);
  const first = () => host.querySelector('fieldset input');
  const review = () => [...host.querySelectorAll('input[type=checkbox]')].at(-1);
  act(() => review().click());
  expect(document.querySelector('.dq-print')).toBeTruthy();
  act(() => first().click());
  expect(document.querySelector('.dq-print')).toBeNull();
  click('S.A.S. Nagar');
  expect(first().checked).toBe(false);
  click('Ludhiana');
  expect(first().checked).toBe(true);
  expect(review().checked).toBe(false);
});
it('separates centre records inside a district while sharing source warnings', async () => {
  await mount(async () => catalog);
  click('Ludhiana');
  const checkbox = () => host.querySelector('fieldset input');
  const choose = (sel, value) =>
    act(() => {
      sel.value = value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
  act(() => checkbox().click());
  choose(host.querySelector('section[aria-label] select'), 'Conflicting instructions');
  click('Add another centre');
  expect(checkbox().checked).toBe(false);
  expect(host.querySelector('section[aria-label] select').value).toBe('Conflicting instructions');
  choose(host.querySelectorAll('select')[2], '0');
  expect(checkbox().checked).toBe(true);
});
