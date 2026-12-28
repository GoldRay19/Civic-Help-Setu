import { describe, expect, it } from 'vitest';
import {
  buildMarketJsonExport,
  clearPrivateMarketDraft,
  loadPrivateMarketDraft,
  parseMarketChecklistImport,
  savePrivateMarketDraft,
  validateAndPrepareMarketEvidenceFile,
} from './marketFireSafetyEvidenceService.js';

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

function makeFakePngBytes(width = 16, height = 16) {
  const bytes = new Uint8Array(45);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(bytes.buffer);
  view.setUint32(8, 13, false);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12); // IHDR (chunkEnd = 8 + 12 + 13 = 33)
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  view.setUint32(33, 0, false); // IEND starts at offset 33
  bytes.set([0x49, 0x45, 0x4e, 0x44], 37);
  return bytes;
}

describe('marketFireSafetyEvidenceService (#4335)', () => {
  it('rejects executables, SVG, mismatched MIME types, spoofed magic bytes, and oversized PNGs', async () => {
    const exe = new File([new Uint8Array(32)], 'payload.exe', {
      type: 'application/x-msdownload',
    });
    expect((await validateAndPrepareMarketEvidenceFile(exe)).ok).toBe(false);

    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'pic.svg', {
      type: 'image/svg+xml',
    });
    expect((await validateAndPrepareMarketEvidenceFile(svg)).ok).toBe(false);

    const spoofedPng = new File([new Uint8Array(32)], 'fake.png', { type: 'image/png' });
    expect((await validateAndPrepareMarketEvidenceFile(spoofedPng)).ok).toBe(false);

    const hugePng = new File([makeFakePngBytes(20000, 20000)], 'huge.png', { type: 'image/png' });
    const hugeRes = await validateAndPrepareMarketEvidenceFile(hugePng);
    expect(hugeRes.ok).toBe(false);
    expect(hugeRes.error).toMatch(/dimensions/i);
  });

  it('accepts valid PNGs, strips metadata via binary parser, and returns metadata-only items', async () => {
    const pngFile = new File([makeFakePngBytes(320, 240)], 'corridor-exit.png', {
      type: 'image/png',
    });
    const res = await validateAndPrepareMarketEvidenceFile(pngFile);
    expect(res.ok).toBe(true);
    expect(res.item.metadataStripped).toBe(true);
    expect(res.item.width).toBe(320);
    expect(res.item.height).toBe(240);
    expect(res.item.remainingExposureNote).toMatch(/Shop|faces|metadata/i);
  });

  it('enforces consent gating, PII blocking, and strict per-user draft isolation', () => {
    const storage = makeMemoryStorage();

    const noConsent = savePrivateMarketDraft(
      { form: { state: 'Delhi', marketLabel: 'Market Block A' } },
      { userId: 'user-1', consentGranted: false },
      storage
    );
    expect(noConsent.ok).toBe(false);

    const piiBlocked = savePrivateMarketDraft(
      { form: { state: 'Delhi', userNotes: 'Shopkeeper Aadhaar 2345 6789 0123' } },
      { userId: 'user-1', consentGranted: true },
      storage
    );
    expect(piiBlocked.ok).toBe(false);

    const saved = savePrivateMarketDraft(
      {
        form: { state: 'Maharashtra', marketLabel: 'Block D Corridor' },
        checkedIds: { 'chk-exit-clearance': true },
      },
      { userId: 'user-1', consentGranted: true },
      storage
    );
    expect(saved.ok).toBe(true);

    expect(loadPrivateMarketDraft('user-1', storage).draft.form.marketLabel).toBe(
      'Block D Corridor'
    );
    expect(loadPrivateMarketDraft('user-2', storage).draft).toBeNull();
    expect(loadPrivateMarketDraft(null, storage).draft).toBeNull();

    clearPrivateMarketDraft('user-1', storage);
    expect(loadPrivateMarketDraft('user-1', storage).draft).toBeNull();
  });

  it('exports and restores JSON checklist backups safely while stripping imported references and blocking PII', async () => {
    const exported = buildMarketJsonExport({
      form: { state: 'Karnataka', marketType: 'municipal_enclosed_market', hazardCategory: 'unsafe_wiring' },
      checkedIds: { 'chk-electrical-wiring': true },
      timelineEntries: [{ id: 't1', date: '2026-12-20', status: 'reported_externally', note: 'Logged' }],
      references: [{ id: 'MFS-KA-KSFE-009' }],
    });
    const okFile = new File([exported], 'backup.json', { type: 'application/json' });
    const imported = await parseMarketChecklistImport(okFile);
    expect(imported.ok).toBe(true);
    expect(imported.draft.form.state).toBe('Karnataka');

    const badPayload = JSON.stringify({
      schemaVersion: 1,
      form: { state: 'Delhi', userNotes: 'Call 9876543210' },
    });
    const piiFile = new File([badPayload], 'bad.json', { type: 'application/json' });
    const rejected = await parseMarketChecklistImport(piiFile);
    expect(rejected.ok).toBe(false);
  });
});
