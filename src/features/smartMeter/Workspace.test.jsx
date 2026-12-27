// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { it, expect } from 'vitest';
import routes from '../../learn/routes/smart-meter-reconciliation';
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
it('switches jurisdictions without mixing bills or retaining export consent', async () => {
  const { default: Workspace } = await routes[0].load();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const click = (name) =>
    act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === name).click());
  function choose(value) {
    const select = host.querySelector('select');
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  try {
    act(() =>
      root.render(
        <MemoryRouter>
          <Workspace />
        </MemoryRouter>,
      ),
    );
    choose('mh');
    expect(host.textContent).toContain('Issuing authority: Maharashtra Electricity Regulatory Commission');
    expect(host.textContent).toContain('Last verified: 2026-12-26');
    expect(
      [...host.querySelectorAll('a')].some((link) =>
        link.href.includes('mcp.mahadiscom.in/CGRF/cgrf?uiActionName=getCreateGrievance'),
      ),
    ).toBe(true);
    click('Add billing period');
    click('Add meter replacement');
    expect(host.querySelectorAll('fieldset')).toHaveLength(2);
    act(() => [...host.querySelectorAll('[type=checkbox]')].at(-1).click());
    expect(host.querySelector('button:disabled')).toBeNull();
    choose('dl');
    expect(host.querySelector('textarea').value).not.toContain('MSEDCL');
    expect(host.querySelectorAll('fieldset')).toHaveLength(1);
    expect(host.querySelector('button:disabled')).toBeTruthy();
    choose('mh');
    expect(host.querySelectorAll('fieldset')).toHaveLength(2);
    expect(host.querySelectorAll('select')[1].options).toHaveLength(2);
    for (const input of host.querySelectorAll('select,input,textarea'))
      expect(input.labels.length).toBeGreaterThan(0);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
});
