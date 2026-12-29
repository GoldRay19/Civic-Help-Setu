// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import { catalog } from './catalog.js';
import RetrofitTracker from './RetrofitTracker.jsx';

const clock = () => '2027-01-01T12:00:00Z';
const mount = (props = {}) => render(<MemoryRouter><RetrofitTracker clock={clock} {...props} /></MemoryRouter>);
const ready = () => screen.findByRole('heading', { name: 'Compare evidence' });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('municipal accessibility tracker journeys', () => {
  it('loads through the existing product route registry', async () => {
    render(<MemoryRouter initialEntries={['/learn/municipal-accessibility-retrofit']}><Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    await ready();
    expect(screen.getByRole('link', { name: 'Back to civic tools' }).getAttribute('href')).toBe('/learn');
  });
  it('supports keyboard search, combined filters and accessible reset', async () => {
    const user = userEvent.setup(); mount(); await ready();
    await user.tab(); expect(document.activeElement.textContent).toBe('Back to civic tools');
    await user.tab(); expect(document.activeElement).toBe(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'mohan');
    expect(screen.getByText(/1 matching works/)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Document category'), 'completion');
    expect(screen.getByText(/No records match/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(/3 matching works/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Scrollable evidence comparison' }).tabIndex).toBe(0);
    expect(screen.getByRole('table').querySelectorAll('th[scope="col"]')).toHaveLength(5);
  });
  it('handles loading, empty, invalid, failure and retry states', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...catalog, documents: [], works: [] });
    mount({ loader });
    expect(screen.getByText('Loading published records…')).toBeTruthy();
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
    expect(await screen.findByText(/No records match/)).toBeTruthy();
    cleanup();
    mount({ loader: async () => ({ ...catalog, schemaVersion: 99 }) });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
  it('shows offline, stale, conflicting and unavailable records explicitly', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const data = structuredClone(catalog);
    data.documents[0].availability = 'unavailable';
    data.documents.push({ ...structuredClone(data.documents[0]), budget: { ...data.documents[0].budget, amount: 42 } });
    mount({ loader: async () => data, clock: () => '2027-05-01T12:00:00Z' }); await ready();
    expect(screen.getByText(/Offline: the bundled index/)).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText('Source state'), 'conflicting');
    expect(screen.getByText(/1 matching works/)).toBeTruthy();
    const table = screen.getByRole('table');
    expect(table.textContent).toContain('Source unavailable');
    expect(table.textContent).toContain('Stale — recheck required');
  });
  it('keeps observations separate, clears them and gates evidence exports on review', async () => {
    const user = userEvent.setup(); mount(); await ready();
    const download = screen.getByRole('button', { name: 'Download evidence JSON' });
    expect(download.disabled).toBe(true);
    await user.selectOptions(screen.getByLabelText('Work to clarify'), 'ndmc-market-access');
    await user.selectOptions(screen.getByLabelText('Correction category'), 'access_barrier');
    await user.click(screen.getByRole('button', { name: 'Prepare observation' }));
    expect(screen.getByText(/not an official inspection/)).toBeTruthy();
    expect(screen.getAllByText('Status unverified — completion not established')).toHaveLength(3);
    await user.click(screen.getByLabelText('I reviewed the selected records, dates and any observations for export'));
    expect(download.disabled).toBe(false);
    await user.click(screen.getByLabelText('Include unverified observations for the selected works'));
    expect(download.disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Clear observations' }));
    expect(screen.queryByText(/not an official inspection/)).toBeNull();
    expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  });
  it('downloads a dated source bundle for the selected work and revokes review when selection changes', async () => {
    const createObjectURL = vi.fn(() => 'blob:retrofit-test');
    const revokeObjectURL = vi.fn();
    const NativeURL = URL;
    vi.stubGlobal('URL', class extends NativeURL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup(); mount(); await ready();
    await user.click(screen.getByRole('checkbox', { name: 'Accessibility works at three municipal market buildings' }));
    await user.click(screen.getByLabelText('I reviewed the selected records, dates and any observations for export'));
    await user.click(screen.getByRole('button', { name: 'Download evidence JSON' }));
    expect(createObjectURL).toHaveBeenCalledOnce();
    const blob = createObjectURL.mock.calls[0][0];
    const text = await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsText(blob); });
    const output = JSON.parse(text);
    expect(output.works).toHaveLength(1); expect(output.documents).toHaveLength(3);
    expect(output.generatedAt).toBe(clock());
    expect(output.documents[0].url).toContain('ndmc.gov.in');
    expect(output.documents[0].review.state).toBe('pending');
    await user.type(screen.getByRole('searchbox'), 'tender');
    expect(screen.getByRole('button', { name: 'Download evidence JSON' }).disabled).toBe(true);
  });
  it('withholds flagged private material from tables, timelines, exports and search', async () => {
    const data = structuredClone(catalog); data.documents[0].review.flags = ['privacy']; data.documents[0].summary = 'PRIVATE SENTINEL';
    mount({ loader: async () => data }); await ready();
    fireEvent.click(screen.getByText('Source timeline and version history for Accessibility works at three municipal market buildings'));
    expect(document.body.textContent).not.toContain('PRIVATE SENTINEL');
    expect(screen.getByText(/Record market-budget-2024@1 withheld/)).toBeTruthy();
  });
  it('shows before/after version differences and rechecks review consent on focus', async () => {
    const data = structuredClone(catalog);
    data.documents.push({ ...structuredClone(data.documents[0]), revision: 2, availability: 'unavailable' });
    mount({ loader: async () => data }); await ready();
    expect(screen.getByText('Compare revision 1 with 2')).toBeTruthy();
    expect(screen.getByText('After: "unavailable"')).toBeTruthy();
    await userEvent.click(screen.getByLabelText('I reviewed the selected records, dates and any observations for export'));
    fireEvent(window, new Event('focus'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Download evidence JSON' }).disabled).toBe(true));
  });
});
