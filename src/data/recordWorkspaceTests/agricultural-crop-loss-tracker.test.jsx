// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { JSDOM } from 'jsdom';
import Tracker from '../../components/cropLoss/AgriculturalCropLossTracker.jsx';
import { cropLossText } from '../cropLossTranslations.js';
import {
  addCropEvent, clearCropCase, cropReport, newCropCase, readCropCase, routeWarnings,
  recordNoticeVersion, saveCropCase, sourceFor, sourceReviewDue, validateCropCase,
} from '../../services/agriculturalCropLossTracker.js';
import { buildOfflineCropWorksheet } from '../../services/cropLossOfflineWorksheet.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root;
let host;
afterEach(() => {
  if (root) act(() => root.unmount());
  host?.remove();
  root = null; host = null;
});

function fixture() {
  return { ...newCropCase(), state: 'maharashtra', season: 'kharif', year: '2026', crop: 'Rice',
    area: '1.5', eventDate: '2026-07-01', routes: ['insurance', 'disaster', 'state'],
    evidence: ['cropRecord', 'receipt'], notes: 'Private note',
    notices: { insurance: { reference: 'Public notice A', date: '2026-06-01' } } };
}

describe('crop loss routes and source versions', () => {
  it('keeps routes distinct and flags overlap and missing notifications', () => {
    const c = fixture();
    expect(sourceFor('state', 'jharkhand').id).toBe('jh-crop');
    expect(sourceFor('state', 'other').id).toBe('state-confirm');
    expect(routeWarnings(c)).toContain('overlap');
    expect(routeWarnings(c)).toContain('missingNotification');
    expect(routeWarnings(c)).toContain('missingSourceNotice');
    expect(addCropEvent(c, { route: 'insurance', stage: 'notification', date: '2026-02-30' })).toBeNull();
    expect(addCropEvent(c, { route: 'state', stage: 'invented', date: '2026-07-01' })).toBeNull();
  });
  it('preserves the notice and season used for an event and flags changes', () => {
    const c = addCropEvent(fixture(), { route: 'insurance', stage: 'notification', date: '2026-07-02' });
    expect(c.events[0]).toMatchObject({ sourceId: 'pmfby-index', year: '2026', noticeReference: 'Public notice A' });
    const changed = { ...c, year: '2027', notices: { insurance: { reference: 'Public notice B', date: '2026-07-01' } } };
    expect(routeWarnings(changed)).toContain('changedContext');
    expect(cropReport(changed, cropLossText.en, '2026-07-30')).toContain('Public notice A');
    expect(validateCropCase(changed)).toEqual({});
  });
  it('retains separate notice versions without duplicating identical entries', () => {
    const first = recordNoticeVersion(fixture(), 'insurance');
    expect(recordNoticeVersion(first, 'insurance').noticeHistory).toHaveLength(1);
    const next = recordNoticeVersion({ ...first, notices: { insurance: { reference: 'Public notice B', date: '2026-07-01' } } }, 'insurance');
    expect(next.noticeHistory.map((n) => n.reference)).toEqual(['Public notice A', 'Public notice B']);
    expect(cropReport(next, cropLossText.en, '2026-07-30')).toContain('Public notice A');
    expect(recordNoticeVersion(fixture(), 'disaster')).toBeNull();
  });
  it('validates dates, areas, source age and corrupted drafts', () => {
    expect(validateCropCase({ ...fixture(), area: '-1', eventDate: '2026-02-30' })).toMatchObject({ area: 'invalid', eventDate: 'invalid' });
    expect(sourceReviewDue({ checkedOn: '2026-01-01' }, '2026-07-30')).toBe(true);
    expect(sourceReviewDue({ checkedOn: '2026-07-30' }, '2026-07-30')).toBe(false);
    expect(validateCropCase({ ...fixture(), events: [{ route: 'state' }] })).toHaveProperty('events');
  });
  it('saves only on request and supports deletion and local reports', () => {
    const map = new Map();
    const storage = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
    expect(readCropCase(storage)).toBeNull();
    expect(saveCropCase(storage, fixture())).toBe(true);
    expect(readCropCase(storage)).toEqual(fixture());
    const report = cropReport(fixture(), cropLossText.hi, '2026-07-30');
    expect(report).not.toContain('Private note');
    expect(cropReport(fixture(), cropLossText.hi, '2026-07-30', true)).toContain('Private note');
    expect(report).toContain('Public notice A');
    expect(report).toContain('https://pmfby.gov.in/pdf/');
    expect(clearCropCase(storage)).toBe(true);
    expect(readCropCase(storage)).toBeNull();
    expect(saveCropCase(null, fixture())).toBe(false);
  });
  it('has all interface keys in every supported language', () => {
    const keys = Object.keys(cropLossText.en).sort();
    for (const t of Object.values(cropLossText)) expect(Object.keys(t).sort()).toEqual(keys);
  });
});

describe('offline and interface', () => {
  it('creates a blank self-contained worksheet that works without network access', () => {
    const html = buildOfflineCropWorksheet();
    const dom = new JSDOM(html, { runScripts: 'dangerously', beforeParse: (w) => { w.structuredClone = structuredClone; } });
    expect(dom.window.document.querySelector('h1')?.textContent).toBe(cropLossText.en.title);
    expect(dom.window.document.querySelectorAll('input[type=checkbox]').length).toBe(9);
    const language = dom.window.document.querySelector('select');
    language.value = 'bn'; language.dispatchEvent(new dom.window.Event('change'));
    expect(dom.window.document.querySelector('h1').textContent).toBe(cropLossText.bn.title);
    expect(html).not.toContain('Private note');
    dom.window.close();
  });
  it('renders accessible multilingual controls and distinct routes', () => {
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    act(() => root.render(<MemoryRouter><Tracker today="2026-07-30" /></MemoryRouter>));
    expect(host.querySelector('h1').textContent).toBe(cropLossText.en.title);
    expect(host.querySelectorAll('input[type=checkbox]').length).toBe(9);
    const lang = host.querySelector('select');
    act(() => { lang.value = 'ta'; lang.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(host.querySelector('main').lang).toBe('ta');
    expect(host.textContent).toContain(cropLossText.ta.privacy);
    expect(host.querySelector('button').textContent).toBe(cropLossText.ta.offlineWorksheet);
  });
});
