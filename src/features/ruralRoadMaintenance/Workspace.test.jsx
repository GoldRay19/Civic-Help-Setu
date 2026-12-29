// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Workspace from './Workspace.jsx';
import { istDay } from '../../services/issue2356ScholarshipAlertService.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('rural road maintenance workspace', () => {
  it('shows the empty verified-segment state and keeps private records explicit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ reviews: [], reports: [] }) }));
    render(<Workspace />);
    expect(await screen.findByText(/No road segments entered/)).toBeTruthy();
    expect(screen.getByText(/No verified district road-segment dataset/)).toBeTruthy();
    expect(screen.getByText(/Drafts stay in page memory/)).toBeTruthy();
  });

  it('combines publication search and filters and provides a one-step reset', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ reviews: [], reports: [] }) }));
    render(<Workspace />);
    await screen.findByText(/Some reviews are missing or conflicting/);
    fireEvent.change(screen.getByLabelText('Search publications'), { target: { value: 'maintenance' } });
    fireEvent.change(screen.getByLabelText('Document type'), { target: { value: 'maintenance-policy' } });
    expect(screen.getByText('1 publications')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByLabelText('Search publications').value).toBe('');
    expect(screen.getByLabelText('Document type').value).toBe('');
  });

  it('shows recoverable source-review failures without hiding the static official references', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<Workspace />);
    expect(await screen.findByText(/Source review unavailable/)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: /Standard Operating Procedure for Rural Road Maintenance/ })).toBeTruthy();
  });

  it('requires explicit consent and sends only the enumerated public observation fields', async () => {
    const fetch = vi.fn().mockImplementation((url, options = {}) => {
      if (options.method === 'POST') return Promise.resolve({ ok: true, json: async () => ({ status: 'pending_review' }) });
      return Promise.resolve({ ok: true, json: async () => url === '/api/rural-road-source-reviews' ? { reviews: [] } : { reports: [] } });
    });
    vi.stubGlobal('fetch', fetch);
    render(<Workspace />);
    await screen.findByText(/Approved community reports only/);
    const lastField = (label, selector) => screen.getAllByLabelText(label, { selector }).at(-1);
    fireEvent.change(lastField('State or union territory', 'select'), { target: { value: 'Maharashtra' } });
    fireEvent.change(lastField('District', 'input'), { target: { value: 'Pune' } });
    fireEvent.change(lastField('Broad block or locality', 'input'), { target: { value: 'Haveli' } });
    fireEvent.change(lastField('Published road or segment ID', 'input'), { target: { value: 'PMGSY/PN/07' } });
    fireEvent.change(lastField('Date observed', 'input'), { target: { value: istDay(new Date()) } });
    fireEvent.click(screen.getByLabelText(/I understand this user-submitted observation/));
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(await screen.findByText(/Received for review \(pending_review\)/)).toBeTruthy();
    const post = fetch.mock.calls.find(([, options]) => options?.method === 'POST');
    expect(Object.keys(JSON.parse(post[1].body)).sort()).toEqual(['block','consent','district','kind','observedOn','segmentId','state']);
  });
});
