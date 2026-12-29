// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Workspace from './Workspace.jsx';
import { sourceCatalog } from './catalog.js';
import route from '../../learn/routes/drinking-water-lab-report-provenance.js';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const sampleReport = {
  id: 'fixture-report-series', version: 1, previousVersion: null, recordOrigin: 'user-transcribed',
  jurisdiction: { country: 'India', state: 'Example State', district: 'Example District', block: null, ward: null, supplyZone: null },
  laboratory: { name: 'Example laboratory', responsibleAuthority: 'Example water department' },
  sampling: { id: 'fixture-sample', date: '2026-12-01', sampleType: 'laboratory' },
  report: { id: 'fixture-report', reportDate: '2026-12-03', parameters: [{ code: 'chloride', name: 'Chloride', value: null, unit: 'mg/L', method: null }], source: {
    title: 'Fixture public report', authority: 'Example authority', url: 'https://example.gov.in/report', publicationDate: '2026-12-03', lastVerifiedDate: '2026-12-20', retrievedAt: '2026-12-28T12:00:00.000Z', checksum: null,
  } },
};

function mockReviews() {
  globalThis.fetch = vi.fn(async () => ({ ok: true, json: async () => ({ reviews: sourceCatalog.map(record => ({
    id: record.id, version: record.version, revision: 0, publication: 'listed', checked: record.source.checked, pending: [],
  })) }) }));
}

describe('drinking-water report provenance workspace', () => {
  it('registers a unique learning route and starts with no fabricated lab reports', () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('drinking-water-lab-report-provenance');
    expect(route[0].path.startsWith('/')).toBe(false);
    mockReviews();
    render(<Workspace />);
    expect(screen.getByRole('heading', { name: /laboratory reports and ward coverage/i })).toBeTruthy();
    expect(screen.getByText(/no sample-level government results bundled/i)).toBeTruthy();
    expect(screen.getByText(/not evidence that water is safe/i)).toBeTruthy();
  });

  it('imports source-linked JSON locally and presents a missing measurement as unknown', async () => {
    mockReviews();
    const user = userEvent.setup();
    render(<Workspace />);
    const file = new File([JSON.stringify({ schemaVersion: 1, records: [sampleReport] })], 'report.json', { type: 'application/json' });
    await user.upload(screen.getByLabelText(/import a public report json file/i), file);
    await waitFor(() => expect(screen.getByText(/1 report version held in this page only/i)).toBeTruthy());
    expect(screen.getByText(/User-imported · unverified/i)).toBeTruthy();
    expect(screen.getByText('Not supplied · unknown')).toBeTruthy();
    expect(screen.getByText(/No threshold or safety interpretation is applied/i)).toBeTruthy();
    expect(globalThis.fetch.mock.calls.every(call => call[0] === '/api/water-quality-report-sources')).toBe(true);
  });

  it('keeps community observations separate and local, with no exact-coordinate field', async () => {
    mockReviews();
    const user = userEvent.setup();
    render(<Workspace />);
    await user.type(screen.getByLabelText('Observation state / UT'), 'Example State');
    await user.type(screen.getByLabelText('Observation district'), 'Example District');
    fireEvent.change(screen.getByLabelText('Observation date'), { target: { value: '2026-12-28' } });
    await user.type(screen.getByLabelText('Short factual note'), 'Cloudy appearance at a public standpost.');
    await user.click(screen.getByRole('button', { name: 'Add local observation' }));
    expect(await screen.findByText(/Community observation · unverified · local only/i)).toBeTruthy();
    expect(screen.getByText(/not a laboratory result or public submission/i)).toBeTruthy();
    expect(screen.queryByLabelText(/latitude|longitude|coordinates/i)).toBeNull();
  });

  it('shows a recoverable review-service error while keeping the source catalogue visible', async () => {
    globalThis.fetch = vi.fn(async () => { throw new Error('offline'); });
    render(<Workspace />);
    await waitFor(() => expect(screen.getAllByText(/review service unavailable/i).length).toBeGreaterThan(0));
    expect(screen.getByText(/JJM Water Quality Management Information System · public reports/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Refresh review status' })).toBeTruthy();
  });
});
