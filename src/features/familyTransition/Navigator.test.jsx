// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, afterEach, vi } from 'vitest';
import rows from './catalog';
import routes from '../../learn/routes/family-transition';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
async function mount(load) {
  const { default: Navigator } = await routes[0].load();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root.render(
      <MemoryRouter>
        <Navigator load={load} />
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
it('handles loading, failure, retry and empty catalogues', async () => {
  let reject;
  const load = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((_, fail) => {
          reject = fail;
        }),
    )
    .mockResolvedValue([]);
  await mount(load);
  expect(host.textContent).toContain('Loading official');
  await act(async () => reject(Error()));
  expect(host.querySelector('[role=alert]').textContent).toContain('could not load');
  await act(async () => host.querySelector('button').click());
  expect(host.textContent).toContain('No matching guidance');
});
it('keeps checklists separate, invalidates review and provides labelled controls', async () => {
  await mount(async () => rows);
  click('National Family Benefit');
  for (const control of host.querySelectorAll('input,textarea,select'))
    expect(control.labels.length).toBeGreaterThan(0);
  const first = () => host.querySelector('fieldset input');
  const review = () => [...host.querySelectorAll('input[type=checkbox]')].at(-1);
  act(() => review().click());
  expect(document.querySelector('.ft-print')).toBeTruthy();
  act(() => first().click());
  expect(document.querySelector('.ft-print')).toBeNull();
  click('Delhi Family Benefit');
  expect(first().checked).toBe(false);
  click('National Family Benefit');
  expect(first().checked).toBe(true);
  expect(review().checked).toBe(false);
  expect(host.querySelector('[type=file]')).toBeNull();
});
