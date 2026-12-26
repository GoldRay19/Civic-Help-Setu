// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import NSOC26GuideCatalogue from '../../pages/NSOC26GuideCatalogue';
import Workspace from './Workspace';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const button = name => screen.getByRole('button', { name });
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
function start() {
  fill('Public project or worksite label', 'Example road');
  fill('Work type', 'Road or footpath');
  fill('State or UT', 'Delhi');
  fill('District', 'Example district');
  fill('Responsible authority level', 'State or UT department');
  fireEvent.click(button('Start register'));
}

describe('Resident inspection register', () => {
  it('loads the dedicated workspace through the catalogue and supports keyboard navigation', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/nsoc26-guides/5441']}>
      <Routes><Route path="/nsoc26-guides/:issueId" element={<NSOC26GuideCatalogue />} /></Routes>
    </MemoryRouter>);
    await screen.findByRole('button', { name: 'Start register' });
    expect(screen.queryByText('Private preparation notes')).toBeNull();
    start();
    expect(screen.getByText(/No entries yet/).getAttribute('role')).toBe('status');
    button('Office and history').focus();
    await user.keyboard('{Enter}');
    expect(document.activeElement.getAttribute('aria-label')).toBe('Office and history');
    expect(screen.getByRole('link', { name: 'Roads with PWD' }).href).toContain('pwd.delhi.gov.in');
  });

  it('logs an enquiry and an acknowledgement, filters entries and gates downloads on review', () => {
    render(<Workspace />);
    start();
    for (const kind of ['sent', 'ack']) {
      fireEvent.click(button('Add record'));
      fill('Record type', kind);
      fill('Record date', '2025-02-21');
      fill('Office handling the enquiry', 'Example office');
      fill('Short factual note', 'Recorded ' + kind);
      fireEvent.click(button('Add to register'));
    }
    fill('Search records', 'missing');
    expect(screen.getByText(/No matching records/)).toBeTruthy();
    fireEvent.click(button('Office and history'));
    expect(screen.getByRole('list', { name: 'User-reported enquiry history' }).children).toHaveLength(2);
    fireEvent.click(button('Review and export'));
    expect(button('Download register JSON').disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I reviewed/));
    expect(button('Download enquiry and checklist').disabled).toBe(false);
    fireEvent.click(screen.getByLabelText(/Keep a copy/));
    expect(button('Download enquiry and checklist').disabled).toBe(true);
  });

  it('announces damaged copies and blocks sensitive data without clearing the form', async () => {
    render(<Workspace />);
    const file = { name: 'broken.json', size: 9, text: async () => '{broken' };
    fireEvent.change(screen.getByLabelText(/Open a register JSON/), { target: { files: [file] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Unable/);
    start();
    fireEvent.click(button('Add record'));
    fill('Record type', 'private');
    fill('Record date', '2025-01-01');
    fill('Short factual note', 'OTP 123456');
    fireEvent.click(button('Add to register'));
    expect(screen.getByRole('alert').textContent).toMatch(/credentials/);
    expect(screen.getByLabelText('Record date').value).toBe('2025-01-01');
  });

  it('resumes a valid register and keeps private notes out of the reviewed enquiry', async () => {
    render(<Workspace />);
    const copy = { version: 1, site: 'Test site', work: 'Water or drainage', area: 'Maharashtra',
      district: 'Example district', office: 'Local body', checks: [], entries: [] };
    const file = { name: 'register.json', size: 200, text: async () => JSON.stringify(copy) };
    fireEvent.change(screen.getByLabelText(/Open a register JSON/), { target: { files: [file] } });
    await screen.findByRole('heading', { name: 'Test site' });
    fireEvent.click(button('Add record'));
    fill('Record type', 'private');
    fill('Record date', '2025-01-01');
    fill('Short factual note', 'Personal reminder');
    fireEvent.click(button('Add to register'));
    expect(screen.getByText('Personal reminder')).toBeTruthy();
    fireEvent.click(button('Review and export'));
    expect(screen.queryByText(/Personal reminder/)).toBeNull();
    expect(screen.getByText(/Aaple Sarkar/)).toBeTruthy();
    fireEvent.click(button('Clear register'));
    fireEvent.click(button('Confirm clear'));
    expect(button('Start register')).toBeTruthy();
  });
});
