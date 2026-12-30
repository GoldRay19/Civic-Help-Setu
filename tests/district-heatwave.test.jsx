// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createHeatReliefDirectoryHandler } from '../api/_lib/handlers/heat-relief-observations';
import { directory, findRelief, stale } from '../src/features/stateHeatActionMap/coordination';
import DistrictHub from '../src/features/stateHeatActionMap/DistrictHub';

vi.mock('../src/context/AuthContext', () => ({ useOptionalAuth: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const site = directory[0].id;
const entry = { site, issue: 'closed', stage: 'submitted' };
const admin = { ok: true, role: 'admin', actorId: 'reviewer', jurisdiction: 'Lucknow' };

function fixture() {
  const rows = new Map();
  const cases = {
    doc: id => ({ id, collection: () => ({ doc: () => ({ id: 'history' }) }) }),
    get: () => ({ docs: [...rows].filter(([id]) => id !== 'history').map(([, value]) => ({ data: () => value })) }),
  };
  const db = {
    collection: () => cases,
    runTransaction: work => work({
      get: ref => ({ data: () => rows.get(ref.id) }),
      set: (ref, data) => rows.set(ref.id, data),
    }),
  };
  const handler = createHeatReliefDirectoryHandler({
    database: async () => db, verifyActor: async req => req.actor || { ok: false, status: 401 },
    rateLimiter: { take: () => ({ allowed: true }) },
  });
  return async (body, actor) => {
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.body = data; } };
    await handler({ url: '/api/heat-relief-observations?coordination=1', method: body ? 'POST' : 'GET', body, actor }, res);
    return res;
  };
}

it('separates resident intake from district review and checks every transition', async () => {
  const call = fixture();
  const first = await call({ ...entry, actor: admin, acknowledged: true, name: 'Private' });
  expect(first.body.report).toMatchObject({ stage: 'submitted', acknowledged: false, revision: 1 });
  expect(first.body.report).not.toHaveProperty('name');
  expect((await call(entry)).code).toBe(409);
  const review = { ...entry, stage: 'under-review', revision: 1 };
  expect((await call(review)).code).toBe(401);
  expect((await call(review, { ...admin, role: 'citizen' })).code).toBe(403);
  expect((await call(review, { ...admin, jurisdiction: 'Varanasi' })).code).toBe(403);
  expect((await call({ ...review, stage: 'resolved' }, admin)).code).toBe(409);
  expect((await call(review, admin)).code).toBe(200);
  expect((await call(review, admin)).code).toBe(409);
  const verify = { ...entry, stage: 'verified', revision: 2 };
  expect((await call({ ...verify, evidence: 'https://example.org/' }, admin)).code).toBe(400);
  const result = await call({ ...verify, evidence: directory[0].sourceUrl }, admin);
  expect(result.body.report.stage).toBe('verified');
  const refer = { ...entry, stage: 'referred', revision: 3, acknowledged: true };
  expect((await call(refer, admin)).code).toBe(400);
  expect((await call({ ...refer, nextUpdate: new Date(Date.now() + 3600000).toISOString() }, admin)).code).toBe(200);
  expect((await call({ ...entry, stage: 'resolved', revision: 4 }, admin)).code).toBe(200);
  const { reports } = (await call()).body;
  expect(reports[0]).toMatchObject({ stage: 'resolved', nextUpdate: null });
  expect(reports[0]).not.toHaveProperty('actor');
  expect(findRelief({ status: 'closed' }, reports, Date.now())).toEqual([]);
});

it('validates changed hours and rejects unknown sites and issue categories', async () => {
  const call = fixture();
  for (const data of [{ site: 'missing' }, { issue: 'free text' }, { issue: 'hours', hours: '25:00-15:00' }]) {
    expect((await call({ ...entry, ...data })).code).toBe(400);
  }
  expect((await call({ ...entry, issue: 'hours', hours: '09:00-15:30' })).code).toBe(200);
});

it('combines ward, district, accessibility, hours and status without reviving old data', () => {
  const now = Date.parse('2026-12-30T18:00:00Z');
  const filters = { district: 'Lucknow', ward: 'Hazratganj Ward', access: 'wheelchairAccessible', hours: 'scheduled' };
  expect(findRelief(filters, [], now)).toHaveLength(1);
  expect(findRelief({ ...filters, district: 'Varanasi' }, [], now)).toHaveLength(0);
  const report = { site: 'lko-relief-001', issue: 'full', stage: 'submitted',
    evidence: directory[0].sourceUrl, confirmedAt: new Date(now).toISOString() };
  const full = { ...filters, status: 'full' };
  expect(findRelief(full, [report], now)).toHaveLength(0);
  report.stage = 'verified';
  expect(findRelief(full, [report], now)).toHaveLength(1);
  expect(findRelief(full, [report], now + 6 * 3600000)).toHaveLength(0);
  expect(stale(report.confirmedAt, now - 1)).toBe(true);
  expect(stale('invalid', now)).toBe(true);
});

it('keeps offline help, Hindi and filters available when reports cannot load', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error()));
  render(<MemoryRouter><DistrictHub /></MemoryRouter>);
  await screen.findByText(/Review service unavailable/);
  fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Lucknow' } });
  expect(screen.queryByText(/Godowlia/)).toBeNull();
  const card = screen.getByText('Save offline card');
  expect(decodeURIComponent(card.href)).toContain('112');
  expect(decodeURIComponent(card.href)).not.toContain('Varanasi');
  fireEvent.click(screen.getByText('हिन्दी'));
  expect(screen.getByText('ज़िला गर्मी राहत')).toBeTruthy();
});
