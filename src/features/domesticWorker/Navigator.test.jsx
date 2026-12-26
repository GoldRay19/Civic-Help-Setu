// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect, vi, afterEach } from 'vitest';
import routes from '../../learn/routes/domestic-worker-support';
let root;
afterEach(() => {
  if (root) act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});
async function mount(fetcher) {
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
it('filters, focuses the plan, restores a private draft and invalidates review on changes', async () => {
  const fetcher = vi.fn(async () => ({
    ok: true,
    json: async () => ({ 'dl-wages': { state: 'approved', revision: 0 } }),
  }));
  const host = await mount(fetcher);
  const [area, topic] = host.querySelectorAll('select');
  expect(area.labels[0].textContent).toContain('Place of work');
  expect(host.textContent).toContain('No state-specific domestic-worker wage notice is indexed here');
  expect(host.textContent).toContain('This is general information, not legal advice.');
  for (const [node, value] of [
    [area, 'DL'],
    [topic, 'Wages'],
  ]) {
    act(() => {
      node.value = value;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  expect(host.querySelector('[role=status]').textContent).toContain('3 results');
  expect(host.querySelector('article a').hostname).toBe('labour.delhi.gov.in');
  const wageArticle = host.querySelector('#dl-minimum-wage-order').closest('article');
  expect(wageArticle.textContent).toContain('2025-04-15');
  expect(wageArticle.textContent).toContain('2025-04-01');
  expect(wageArticle.textContent).toContain('Effective until: not stated in the indexed source.');
  expect(wageArticle.textContent).toContain('unconfirmed');
  expect(wageArticle.textContent).not.toMatch(/₹\s*\d/);
  act(() => host.querySelector('article button').click());
  expect(document.activeElement.textContent).toContain('Private plan');
  const input = host.querySelector('input[type=file]');
  const data = {
    version: 1,
    source: 'dl-minimum-wage-order',
    date: '2026-01-02',
    note: 'private note',
    evidence: [],
  };
  Object.defineProperty(input, 'files', {
    value: [
      {
        name: 'plan.json',
        type: 'application/json',
        size: 400,
        text: async () => JSON.stringify(data),
      },
    ],
  });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(host.querySelector('textarea').value).toBe('private note');
  const save = host.querySelector('.dw-plan button');
  expect(save.matches(':disabled')).toBe(true);
  const checks = host.querySelectorAll('.dw-plan input[type=checkbox]');
  act(() => checks[4].click());
  expect(save.matches(':disabled')).toBe(false);
  act(() => checks[0].click());
  expect(save.matches(':disabled')).toBe(true);
  expect(fetcher).toHaveBeenCalledTimes(1);
  act(() => host.querySelector('.dw-plan > button').click());
  expect(host.textContent).not.toContain('private note');
});
it('retains unverified guidance and disables reporting after failure', async () => {
  const host = await mount(async () => {
    throw Error();
  });
  expect(host.textContent).toContain('unverified');
  expect(host.querySelector('article a')).toBeTruthy();
  expect(host.querySelector('form')).toBeNull();
});
it('keeps notes out of correction requests and shows a failed write', async () => {
  const fetcher = vi.fn(async (_, options) =>
    options.method
      ? { ok: false, status: 429 }
      : { ok: true, json: async () => ({ 'in-legal': { state: 'approved', revision: 3 } }) },
  );
  const host = await mount(fetcher);
  act(() => host.querySelector('#in-legal').click());
  const note = host.querySelector('textarea');
  act(() => {
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(
      note,
      'hidden note',
    );
    note.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(host.querySelector('pre').textContent).toContain('hidden note');
  await act(async () => host.querySelector('form button').click());
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({
    id: 'in-legal',
    action: 'report',
    revision: 3,
    reason: 'Broken link',
  });
  expect(host.textContent).toContain('Too many requests');
});
