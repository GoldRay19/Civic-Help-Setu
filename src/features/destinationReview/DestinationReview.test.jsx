// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { setCurrentActor } from '../../services/accessControl';
import {
  DEFAULT_MONITORED_PORTALS, flagDestination, listPortalAuditLog, listPortalReviewQueue, reviewPortalChange,
} from '../../services/portalChangeMonitorService';
import DestinationReview from './DestinationReview';
import { evidence } from './evidence';
import { buildHistory, probe, readDraft } from './model';

const [delhi, central] = DEFAULT_MONITORED_PORTALS;
const sample = evidence[0];
const checked = Date.parse(sample.checked);
afterEach(() => {
  cleanup();
  setCurrentActor(null);
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

it('separates conflicting sources, flags expiry and rejects duplicate or invalid evidence', () => {
  const history = buildHistory(delhi.sourceId, evidence, checked);
  expect(history[2].label).toContain('conflicting');
  expect(history[2].label).toContain('address mismatch');
  expect(buildHistory(central.sourceId, evidence, checked + 90 * 86400000)[0].label).toContain('stale');
  expect(() => buildHistory(delhi.sourceId, [sample, sample], checked)).toThrow(/Duplicate/);
  for (const patch of [
    { jurisdiction: 'All India' }, { citation: central.url }, { destination: 'https://example.org' },
    { checked: 'invalid' }, { effective: '2025-02-30' }, { title: '' }, { status: 'approved' },
  ]) expect(() => buildHistory(delhi.sourceId, [{ ...sample, ...patch }], checked)).toThrow();
  for (const status of ['incomplete', 'unavailable', 'superseded', 'unverified'])
    expect(buildHistory(delhi.sourceId, [{ ...sample, status }], checked)[0].label).toContain(status);
});

it('checks only fixed sources with permission and keeps redirect targets out of observations', async () => {
  const send = vi.fn().mockResolvedValue({ type: 'opaqueredirect', status: 0 });
  await expect(probe(central.sourceId, send)).rejects.toThrow();
  setCurrentActor({ role: 'admin' });
  await expect(probe('unknown', send)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  expect((await probe(central.sourceId, send)).reason).toBe('redirect');
  expect(send.mock.calls[0][1]).toMatchObject({ redirect: 'manual', credentials: 'omit', referrerPolicy: 'no-referrer' });
  for (const [status, reason] of [[200, 'reachable'], [404, 'missing'], [410, 'expired'], [403, 'unverified'], [503, 'unavailable']]) {
    expect((await probe(central.sourceId, async () => ({ status }))).reason).toBe(reason);
  }
  expect((await probe(central.sourceId, async () => { throw Error(); })).reason).toBe('unverified');
});

it('queues a single observation and requires explicit permission for a one-time decision', () => {
  expect(() => flagDestination(delhi.sourceId, 'approved')).toThrow();
  expect(flagDestination(delhi.sourceId, 'ownership')).toBe(true);
  expect(flagDestination(delhi.sourceId, 'ownership')).toBe(false);
  const [item] = listPortalReviewQueue();
  const action = { changeId: item.changeId, decision: 'APPROVE' };
  expect(() => reviewPortalChange(action)).toThrow(/Forbidden/);
  expect(() => reviewPortalChange({ ...action, reviewerRole: 'citizen' })).toThrow(/Forbidden/);
  reviewPortalChange({ ...action, reviewerRole: 'reviewer' });
  expect(() => reviewPortalChange({ ...action, reviewerRole: 'reviewer' })).toThrow(/Already/);
  expect(listPortalAuditLog()).toHaveLength(2);
  expect(delhi.url).toBe('https://edistrict.delhigovt.nic.in');
});

it('announces failure, empty results and retry and disables checks offline', async () => {
  setCurrentActor({ role: 'admin' });
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(evidence);
  render(<DestinationReview portal={central} online={false} load={load} />);
  fireEvent.click(screen.getByText(/Review destination/));
  expect(screen.getByText(/Loading official/)).toBeTruthy();
  fireEvent.click(await screen.findByText(/Retry sources/));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText(/Retry sources/));
  expect((await screen.findByText('Run health check')).disabled).toBe(true);
});

it('recovers private choices, queues a certificate flag and prints only the selected source', async () => {
  const refresh = vi.fn();
  const view = render(<DestinationReview portal={central} online refresh={refresh} />);
  fireEvent.click(screen.getByText(/Review destination/));
  const select = await screen.findByLabelText('Observed issue');
  expect(document.activeElement).toBe(select);
  expect(screen.queryByText('Run health check')).toBeNull();
  fireEvent.change(select, { target: { value: 'certificate' } });
  const button = screen.getByText('Flag for local review');
  expect(button.disabled).toBe(true);
  const checks = within(view.container).getAllByRole('checkbox');
  checks.slice(0, 2).forEach(c => fireEvent.click(c));
  fireEvent.click(screen.getByText('Save draft'));
  fireEvent.click(checks[0]);
  fireEvent.click(screen.getByText('Restore draft'));
  fireEvent.click(button);
  expect(refresh).toHaveBeenCalledOnce();
  expect(listPortalReviewQueue()[0].reason).toBe('certificate');
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.selected-destination').textContent;
    expect(output).toContain(central.url);
    expect(output).not.toContain(delhi.url);
    expect(output).toContain('unverified');
  });
  fireEvent.click(screen.getByText('Print review'));
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Clear draft'));
  expect(sessionStorage.length).toBe(0);
  expect(() => readDraft('{"reason":"admin","checks":[]}')).toThrow();
});
