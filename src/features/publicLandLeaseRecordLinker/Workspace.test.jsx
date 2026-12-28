// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Workspace from './Workspace.jsx';
import { SOURCE_DIRECTORY } from './catalog.js';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => null }));
const response = value => ({ ok: true, json: async () => value });
const recordReviews = SOURCE_DIRECTORY.map(source => ({ id: source.id, version: source.version, publication: 'listed', revision: 0, checked: source.checked, pending: [] }));

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('starts with source pointers only and makes missing public records explicit', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews: recordReviews })));
  render(<Workspace />);
  await screen.findByText('Source review status loaded.');
  expect(screen.getByRole('heading', { name: /Public land lease notices and objection records/ })).toBeTruthy();
  expect(screen.getByText(/No lease notices, objections, hearings, or orders are preloaded/)).toBeTruthy();
  expect(screen.getAllByRole('link', { name: /Open official source/ })[0].href).toContain('dolr.gov.in');
  expect(screen.getByText(/does not determine title, ownership, lease validity/)).toBeTruthy();
});

it('keeps entries local, marks inferred relationships, filters, and exports a source bundle', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews: recordReviews })));
  render(<Workspace />);
  await screen.findByText('Source review status loaded.');
  const fillRecord = (title, url, kind = 'public-notice') => {
    fireEvent.change(screen.getByLabelText('Record type'), { target: { value: kind } });
    fireEvent.change(screen.getByLabelText('Document title'), { target: { value: title } });
    fireEvent.change(screen.getByLabelText('Issuing authority'), { target: { value: 'District Revenue Office' } });
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'Example State · Example District' } });
    fireEvent.change(screen.getByLabelText('Source document title'), { target: { value: title } });
    fireEvent.change(screen.getByLabelText('Official source URL'), { target: { value: url } });
    fireEvent.change(screen.getByLabelText('Date you checked the source'), { target: { value: '2026-12-28' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add record reference locally' }));
  };
  fillRecord('Renewal notice', 'https://revenue.example.gov.in/notice/renewal');
  await screen.findByText(/Version 1 added/);
  fillRecord('Public hearing record', 'https://revenue.example.gov.in/notice/hearing', 'hearing-record');
  await screen.findByText(/Version 1 added/);
  const first = screen.getByLabelText('First record');
  const second = screen.getByLabelText('Related record');
  fireEvent.change(first, { target: { value: first.options[1].value } });
  fireEvent.change(second, { target: { value: second.options[2].value } });
  fireEvent.change(screen.getByLabelText('Relationship'), { target: { value: 'refers-to' } });
  fireEvent.change(screen.getByLabelText('Basis'), { target: { value: 'inferred' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add record link' }));
  await screen.findByText(/Record link added/);
  expect(screen.getAllByText(/Inferred — confirm with the authority/)).toHaveLength(2);
  fireEvent.change(screen.getByLabelText(/Search title, authority/), { target: { value: 'hearing' } });
  expect(screen.getByRole('heading', { name: 'Public hearing record' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Renewal notice' })).toBeNull();
  expect(JSON.parse(window.localStorage.getItem('chsetu-public-land-lease-record-linker-v1')).documents).toHaveLength(2);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: /Download source bundle/ }));
  await waitFor(() => expect(click).toHaveBeenCalled());
});

it('recovers from a source review service outage and prevents private long-number input', async () => {
  const fetchMock = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(response({ reviews: recordReviews }));
  vi.stubGlobal('fetch', fetchMock);
  render(<Workspace />);
  await screen.findByText(/Source review service is unavailable/);
  fireEvent.change(screen.getByLabelText('Document title'), { target: { value: 'Notice reference 987654321012' } });
  fireEvent.change(screen.getByLabelText('Issuing authority'), { target: { value: 'District Revenue Office' } });
  fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'Example State' } });
  fireEvent.change(screen.getByLabelText('Source document title'), { target: { value: 'Notice' } });
  fireEvent.change(screen.getByLabelText('Official source URL'), { target: { value: 'https://revenue.example.gov.in/notice' } });
  fireEvent.change(screen.getByLabelText('Date you checked the source'), { target: { value: '2026-12-28' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add record reference locally' }));
  await screen.findByText(/Remove personal contact details/);
  fireEvent.click(screen.getByRole('button', { name: 'Refresh source review status' }));
  await screen.findByText('Source review status loaded.');
});

it('does not allow malformed imports to alter local content', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews: recordReviews })));
  render(<Workspace />);
  await screen.findByText('Source review status loaded.');
  const file = new File(['{"bad":true}'], 'bad.json', { type: 'application/json' });
  fireEvent.change(screen.getByLabelText('Import validated JSON bundle'), { target: { files: [file] } });
  await screen.findByText(/not a supported land lease record bundle/);
  expect(window.localStorage.getItem('chsetu-public-land-lease-record-linker-v1')).toBeNull();
});
