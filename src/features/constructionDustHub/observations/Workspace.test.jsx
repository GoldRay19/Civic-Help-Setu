// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../../learn/routes/construction-site-observations.js';
import { REDACTION_CHECKLIST_ITEMS } from '../privacy.js';
import Workspace from './Workspace.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const field = label => screen.getByLabelText(label);
const button = name => screen.getByRole('button', { name });
const change = (key, value) => fireEvent.change(field(key), { target: { value } });
function fill(area = 'DL') {
  change('Jurisdiction', area);
  change('Broad locality or district', 'Test locality');
  change('Observation date', '2026-12-20');
  change('Control', 'wheels');
  change('What could you see?', 'unseen');
}

function open() {
  render(<MemoryRouter><Workspace today="2026-12-26"/></MemoryRouter>);
}

it('loads from Learn and supports keyboard entry, focus, duplicate feedback and private defaults', async () => {
  expect((await routes[0].load()).default).toBe(Workspace);
  const user = userEvent.setup();
  const write = vi.spyOn(Storage.prototype, 'setItem');
  open();
  expect(screen.getByText(/No entries yet/)).toBeTruthy();
  fill();
  expect(screen.getByText(/A washing bay/)).toBeTruthy();
  expect(screen.getByText(/Not in effect on the observation date/)).toBeTruthy();
  button('Add to private log').focus();
  await user.keyboard('{Enter}');
  expect(document.activeElement.id).toBe('log-title');
  const draft = screen.getByText(/My observation from a public area/);
  expect(draft.textContent).not.toContain('Test locality');
  expect(draft.textContent).toContain('Green Delhi');
  expect(button('Download text draft').disabled).toBe(true);
  await user.click(field(/I reviewed the wording/));
  expect(button('Download text draft').disabled).toBe(false);
  await user.click(field(/Include the exact day/));
  expect(button('Download text draft').disabled).toBe(true);
  expect(draft.textContent).toContain('Test locality · 2026-12-20');
  fill();
  await user.click(button('Add to private log'));
  expect(screen.getByRole('alert').textContent).toContain('Already logged');
  await user.click(button('Delete selected observation'));
  expect(screen.queryByText(/My observation from a public area/)).toBeNull();
  expect(write).not.toHaveBeenCalled();
});

it('keeps a selected draft independent of the next jurisdiction and resets consent between entries', () => {
  open();
  fill('OTHER');
  fireEvent.click(button('Add to private log'));
  fireEvent.click(field(/I reviewed the wording/));
  fill('MH');
  expect(screen.getByText(/My observation from a public area/).textContent).toContain('Recipient unconfirmed');
  fireEvent.click(button('Add to private log'));
  expect(button('Download text draft').disabled).toBe(true);
  expect(screen.getByText(/My observation from a public area/).textContent).toContain('BMC');
  change('Selected observation', '1');
  expect(screen.getByText(/My observation from a public area/).textContent).not.toContain('BMC');
});

it('requires safe evidence checks and rejects unsupported images without disabling text review', async () => {
  open();
  fill();
  fireEvent.click(button('Add to private log'));
  fireEvent.click(screen.getByText(/Optional photo/));
  expect(screen.getByText(/Never enter a site/)).toBeTruthy();
  const picker = field(/Redacted JPEG/);
  expect(picker.disabled).toBe(true);
  for (const check of REDACTION_CHECKLIST_ITEMS) fireEvent.click(field(check.label));
  expect(picker.disabled).toBe(false);
  fireEvent.change(picker, { target: { files: [new File(['<svg/>'], 'private.svg', { type: 'image/svg+xml' })] } });
  expect((await screen.findByRole('alert')).textContent).toContain('No photo attached');
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.queryByText(/private.svg/)).toBeNull();
  expect(button('Download text draft')).toBeTruthy();
});
