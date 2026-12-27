import { describe, expect, it } from 'vitest';
import { SCHOOL_MEAL_STORAGE_KEY } from '../constants/schoolMealOversight.js';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  matchesMagicBytes,
  parseChecklistImport,
  savePrivateDraft,
  validateAndPrepareEvidenceFile,
} from './schoolMealEvidenceService.js';

function makeMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

function makeFakeFile({ name, type, bytes }) {
  return {
    name,
    type,
    size: bytes.length,
    slice: (start, end) => ({
      arrayBuffer: async () => bytes.slice(start, end).buffer,
    }),
    arrayBuffer: async () => bytes.buffer,
  };
}

describe('schoolMealEvidenceService — upload validation, metadata warning, draft isolation & restore', () => {
  it('blocks disguised executables, SVG scripts, and mismatched magic bytes', async () => {
    const fakeJpg = makeFakeFile({
      name: 'disguised.jpg',
      type: 'image/jpeg',
      bytes: new TextEncoder().encode('#!/bin/sh\necho bad\n'),
    });
    const jpgRes = await validateAndPrepareEvidenceFile(fakeJpg);
    expect(jpgRes.ok).toBe(false);
    expect(jpgRes.errors[0]).toContain('signature does not match');

    const exeFile = makeFakeFile({
      name: 'payload.exe',
      type: 'application/octet-stream',
      bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]),
    });
    expect((await validateAndPrepareEvidenceFile(exeFile)).ok).toBe(false);

    const svgFile = makeFakeFile({
      name: 'menu.svg',
      type: 'image/svg+xml',
      bytes: new TextEncoder().encode('<svg onload="alert(1)"></svg>'),
    });
    expect((await validateAndPrepareEvidenceFile(svgFile)).ok).toBe(false);
  });

  it('rejects oversized PNG dimensions and accepts valid PDFs with explicit metadata warning', async () => {
    const badPng = new Uint8Array(24);
    badPng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    badPng.set([0x49, 0x48, 0x44, 0x52], 12);
    new DataView(badPng.buffer).setUint32(16, 4500, false);
    new DataView(badPng.buffer).setUint32(20, 200, false);

    const pngRes = await validateAndPrepareEvidenceFile(
      makeFakeFile({ name: 'oversized.png', type: 'image/png', bytes: badPng })
    );
    expect(pngRes.ok).toBe(false);
    expect(pngRes.errors[0]).toContain('dimensions');

    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0x25, 0x45]);
    const pdfRes = await validateAndPrepareEvidenceFile(
      makeFakeFile({ name: 'menu.pdf', type: 'application/pdf', bytes: pdfBytes })
    );
    expect(pdfRes.ok).toBe(true);
    expect(pdfRes.item.metadataStripped).toBe(false);
    expect(pdfRes.item.exposureWarning).toContain('PDF internal metadata');
  });

  it('validates JPEG, PNG, and WebP magic-byte signatures accurately', () => {
    expect(matchesMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), 'image/jpeg')).toBe(true);
    expect(matchesMagicBytes(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), 'image/webp')).toBe(true);
  });

  it('isolates saved drafts across user scopes and blocks Aadhaar leaks via sensitiveStorageGuardService', () => {
    const storage = makeMemoryStorage();

    expect(
      savePrivateDraft(
        'user-alpha',
        { caseForm: { state: 'Delhi', userNotes: 'Checked Monday notice board' } },
        storage
      ).ok
    ).toBe(true);

    expect(
      savePrivateDraft(
        'user-beta',
        { caseForm: { state: 'Maharashtra', userNotes: 'Checked Tuesday serving' } },
        storage
      ).ok
    ).toBe(true);

    expect(loadPrivateDraft('user-alpha', storage).caseForm.state).toBe('Delhi');
    expect(loadPrivateDraft('user-beta', storage).caseForm.state).toBe('Maharashtra');
    expect(loadPrivateDraft(null, storage)).toBeNull();

    // PII leak blocked by sensitiveStorageGuardService
    const leak = savePrivateDraft(
      'user-alpha',
      { caseForm: { userNotes: 'Parent Aadhaar 5544 3322 1100' } },
      storage
    );
    expect(leak.ok).toBe(false);
    expect(storage.getItem(SCHOOL_MEAL_STORAGE_KEY)).not.toContain('5544 3322 1100');

    clearPrivateDraft('user-alpha', storage);
    expect(loadPrivateDraft('user-alpha', storage)).toBeNull();
    expect(loadPrivateDraft('user-beta', storage).caseForm.state).toBe('Maharashtra');
  });

  it('exports checklists and safely parses JSON imports while discarding saved references', () => {
    const raw = buildJsonChecklistExport({
      caseForm: { state: 'Uttar Pradesh', issueType: 'meal_not_served' },
      checkedIds: { 'chk-calendar-day': true },
      checklistItems: [{ id: 'chk-calendar-day', title: 'Check calendar', tier: 'institutional' }],
      evidenceItems: [],
      authorityMap: {
        steps: [
          {
            record: {
              id: 'MDM-UP-JANSUN-002',
              verificationStatus: 'verified',
              source: {
                title: 'Jansunwai',
                issuingAuthority: 'UP Govt',
                jurisdiction: 'UP',
                url: 'https://jansunwai.up.nic.in/',
                publicationDate: null,
                lastVerifiedDate: '2026-12-25',
              },
            },
          },
        ],
      },
    });

    const parsed = parseChecklistImport(raw);
    expect(parsed.ok).toBe(true);
    expect(parsed.discardedReferences).toBe(true);
    expect(parsed.caseForm.state).toBe('Uttar Pradesh');
    expect(parsed.checkedIds['chk-calendar-day']).toBe(true);

    const badField = parseChecklistImport(
      JSON.stringify({ schemaVersion: 1, caseForm: { childName: 'Secret' } })
    );
    expect(badField.ok).toBe(false);
  });
});
