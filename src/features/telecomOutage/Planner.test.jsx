// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';
import routes from '../../learn/routes/telecom-outage-planner';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
async function mount() {
  const { default: Planner } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter>
        <Planner />
      </MemoryRouter>,
    ),
  );
  const click = (name) =>
    act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === name).click());
  const unmount = () => {
    act(() => root.unmount());
    host.remove();
  };
  return { host, click, unmount };
}
it('isolates providers and restores the previous ticket list on switching back', async () => {
  const { host, click, unmount } = await mount();
  try {
    click('Add ticket');
    click('Add ticket');
    expect(host.textContent).toContain('Ticket 2');
    click('Start another provider record');
    expect(host.textContent).not.toContain('Ticket 1');
    const select = host.querySelector('select');
    act(() => {
      select.value = '1';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Ticket 2');
    for (const el of host.querySelectorAll('input,select,textarea'))
      expect(el.labels.length).toBeGreaterThan(0);
  } finally {
    unmount();
  }
});
it('reports inaccessible evidence and leaves the rest of the worksheet usable', async () => {
  const { host, click, unmount } = await mount();
  try {
    click('Add evidence');
    const input = host.querySelector('[type=file]');
    const file = {
      type: 'image/png',
      name: 'private.png',
      size: 100,
      slice: () => ({
        arrayBuffer: async () => {
          throw Error('unreadable');
        },
      }),
    };
    Object.defineProperty(input, 'files', { value: [file] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(host.textContent).toContain('Cannot read image');
    expect(host.textContent).not.toContain('private.png');
    click('Add outage');
    expect(host.textContent).toContain('Outage 2');
  } finally {
    unmount();
  }
});
it('shows source provenance and warns about conflicting appeal-window guidance', async () => {
  const { host, unmount } = await mount();
  try {
    expect(host.textContent).toContain('Appeal-window source conflict');
    expect(host.textContent).toContain('changed the Regulation 9(3) appeal period from 30 days to 15 days');
    expect(host.textContent).toContain('The TRAI FAQ page, last updated 24 December 2026, still displays 30 days');
    expect(host.textContent).toContain('Department of Telecommunications, Government of India');
    expect(host.textContent).toContain('Last verified: 2026-12-26');
    expect(host.querySelector('a[href="https://www.trai.gov.in/sites/default/files/2026-11/Regulation_02112026.pdf#page=1"]')).not.toBeNull();
  } finally {
    unmount();
  }
});
