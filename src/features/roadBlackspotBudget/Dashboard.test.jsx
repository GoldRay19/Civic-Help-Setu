/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import Dashboard from './Dashboard.jsx';
import { RECORDS } from './catalog.js';
import { REQUIRED } from './workflow.js';

const reviews = Object.fromEntries(RECORDS.map(r => [r.id, { state: 'unreviewed', revision: 0, reason: null }]));
beforeEach(() => vi.stubGlobal('fetch', vi.fn(async (_, options) => ({ ok: true,
  json: async () => options.method === 'POST' ? { review: { state: 'pending', revision: 1, reason: 'conflicting-value' } } : { reviews },
}))));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const renderPage = () => render(<MemoryRouter><Dashboard /></MemoryRouter>);

describe('blackspot budget dashboard', () => {
  it('loads through the existing Learn route registry', async () => {
    render(<MemoryRouter initialEntries={['/learn/road-blackspot-budget-outcome']}>
      <Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Road blackspot budget and outcome monitor' })).toBeTruthy();
  });

  it('filters jurisdictions and prepares a keyboard-labelled local checklist', async () => {
    renderPage();
    await screen.findByText('Editorial status loaded.');
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'IN-JK' } });
    expect(screen.getByText('1 matching records. Results match the selected jurisdiction and record type.')).toBeTruthy();
    expect(screen.queryByText(/PIU Trivandrum/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare local follow-up' }));
    expect(document.activeElement?.textContent).toContain('Private preparation');
    fireEvent.click(screen.getByRole('button', { name: /Record Source reviewed/ }));
    fireEvent.click(screen.getByRole('button', { name: /Record Checklist ready/ }));
    expect(screen.getByText('Complete the preparation checks first.')).toBeTruthy();
    REQUIRED.forEach(text => fireEvent.click(screen.getByLabelText(new RegExp(text))));
    fireEvent.click(screen.getByRole('button', { name: /Record Checklist ready/ }));
    expect(screen.getByText('Checklist ready', { selector: 'strong' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Download summary' }).disabled).toBe(true);
  });

  it('separates historical financial and physical progress for the selected jurisdiction', async () => {
    renderPage();
    await screen.findByText('Editorial status loaded.');
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'IN-JH' } });
    expect(screen.getByText(/Reported physical achievement/)).toBeTruthy();
    expect(screen.getByText(/Reported financial progress is not independently verified expenditure/)).toBeTruthy();
    expect(screen.getAllByText(/Reporting period February 2022/)).toHaveLength(3);
  });

  it('withholds figures after a conflict report and sends only categorical data', async () => {
    renderPage();
    await screen.findByText('Editorial status loaded.');
    const card = screen.getByRole('heading', { name: /NH-44 blackspot/ }).closest('article');
    const summary = card.querySelector('summary');
    fireEvent.click(summary);
    fireEvent.change(card.querySelector('select'), { target: { value: 'conflicting-value' } });
    fireEvent.click(card.querySelector('details button'));
    await waitFor(() => expect(screen.getByText(/Figures withheld pending review/)).toBeTruthy());
    const post = fetch.mock.calls.find(([, options]) => options.method === 'POST');
    expect(JSON.parse(post[1].body)).toEqual({ id: 'samba-estimate-v1', revision: 0, action: 'report', reason: 'conflicting-value' });
  });

  it('keeps the catalog readable when review loading fails and supports retry', async () => {
    fetch.mockRejectedValueOnce(Error('offline'));
    renderPage();
    await screen.findByText(/Review service unavailable/);
    expect(screen.getByRole('heading', { name: /NH-44 blackspot/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry review service' }));
    await screen.findByText('Editorial status loaded.');
  });
});
