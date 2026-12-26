// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Blob as TestBlob } from 'node:buffer';
import EvidenceRedactionGuide from '../EvidenceRedactionGuide';
import { history, reviewHistory } from './guidance';
import { draw, makePreview, readAttachment, removeSelection, validBox } from './redaction';

const file = (value, name = 'sample.txt', type = 'text/plain') => {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return { name, type, size: bytes.length, arrayBuffer: async () => bytes.buffer };
};
const load = item => fireEvent.change(screen.getByLabelText(/Choose a local/), { target: { files: [item] } });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('rejects invalid, empty, oversized, disguised or binary attachments before decoding', async () => {
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  for (const item of [
    file(''), file('sample', 'sample.pdf', 'application/pdf'), file('sample', 'test.png'),
    file('sample', 'test.jpg', 'image/jpeg'), file('binary\0content'), file(new Uint8Array([255])),
    file('x'.repeat(65537)), { ...file('x', 'test.png', 'image/png'), size: 5242881 },
    file(new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,1,0,0,0,1,0,0]), 'large.png', 'image/png'),
  ]) await expect(readAttachment(item)).rejects.toThrow();
  expect(decode).not.toHaveBeenCalled();
});

it('removes full matches and manual selections and forbids exporting untouched text', async () => {
  vi.stubGlobal('Blob', TestBlob);
  const item = await readAttachment(file('example@example.invalid private detail'));
  expect(item.text).toBe('[REDACTED_EMAIL] private detail');
  const text = removeSelection(item.text, item.text.indexOf('private'), item.text.length);
  const blob = await makePreview({ ...item, text }, []);
  expect(await blob.text()).toBe('[REDACTED_EMAIL] [REMOVED]');
  expect(() => removeSelection(text, 1, 1)).toThrow();
  await expect(makePreview(await readAttachment(file('unchanged')), [])).rejects.toThrow();
});

it('validates box boundaries and overwrites the selected pixels after drawing', async () => {
  for (const box of [[0,0,0,2], [-1,1,2,2], [2,0,1,1], [0,0,0.5,1]])
    expect(validBox(box, 2, 2)).toBe(false);
  const ctx = { drawImage: vi.fn(), fillRect: vi.fn() };
  const canvas = { getContext: () => ctx };
  const bitmap = { width: 2, height: 2 };
  draw(canvas, bitmap, [[0,0,1,2]]);
  expect(ctx.fillStyle).toBe('#000');
  expect(ctx.fillRect).toHaveBeenLastCalledWith(0, 0, 1, 2);
  expect(ctx.drawImage.mock.invocationCallOrder[0]).toBeLessThan(ctx.fillRect.mock.invocationCallOrder[1]);
  await expect(makePreview({ kind: 'image', bitmap }, [])).rejects.toThrow();
});

it('rejects duplicate, invalid and cross-jurisdiction references and flags expiry', () => {
  const [source] = history;
  const time = Date.parse(source.checked);
  expect(reviewHistory(history, time)[0].label).toContain('verified');
  expect(reviewHistory(history, time + 90 * 86400000)[0].label).toBe('stale');
  expect(() => reviewHistory([...history, source], time)).toThrow();
  for (const patch of [
    { scope: 'state' }, { jurisdiction: 'municipal' }, { checked: 'invalid' },
    { updated: '2025-02-29' }, { url: 'https://pgportal.gov.in.example.org/' },
  ]) expect(() => reviewHistory([{ ...source, ...patch }], time)).toThrow();
  for (const status of ['unavailable', 'conflicting', 'incomplete'])
    expect(reviewHistory([{ ...source, status }], time)[0].label).toBe(status);
});

it('supports retry, blocks downloads without fresh consent and prints no content or filenames', async () => {
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = () => 'blob:preview';
    static revokeObjectURL = revokeObjectURL;
  });
  vi.stubGlobal('Blob', TestBlob);
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  const storage = vi.spyOn(Storage.prototype, 'setItem');
  render(<EvidenceRedactionGuide />);
  load(file(''));
  await screen.findByRole('alert');
  load(file('example@example.invalid synthetic-note'));
  await screen.findByLabelText('Working text');
  const preview = () => fireEvent.click(screen.getByText('Preview redacted copy'));
  preview();
  const download = () => screen.getByText('Download redacted copy');
  await screen.findByText('Download redacted copy');
  expect(download().disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I reviewed this exact copy/));
  expect(download().disabled).toBe(false);
  fireEvent.click(screen.getByText('Return to editing'));
  expect(revokeObjectURL).toHaveBeenCalled();
  preview();
  await screen.findByText('Download redacted copy');
  expect(download().disabled).toBe(true);
  vi.spyOn(window, 'print').mockImplementation(() => {
    const summary = document.querySelector('.redaction-summary');
    expect(within(summary).getAllByText(/Preview created/)).toHaveLength(2);
    expect(summary.textContent).not.toMatch(/synthetic-note|sample.txt|@/);
  });
  fireEvent.click(screen.getByText('Print redaction checklist'));
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Clear attachment'));
  expect(screen.queryByText(/synthetic-note/)).toBeNull();
  expect(send).not.toHaveBeenCalled();
  expect(storage).not.toHaveBeenCalled();
});

it('discards late reads after clearing', async () => {
  const sample = file('temporary');
  let finish;
  render(<EvidenceRedactionGuide />);
  load({ ...sample, arrayBuffer: () => new Promise(resolve => { finish = resolve; }) });
  expect(screen.getByText(/Processing on this device/)).toBeTruthy();
  fireEvent.click(screen.getByText('Clear attachment'));
  finish(await sample.arrayBuffer());
  await screen.findByText('No attachment loaded.');
  expect(screen.queryByLabelText('Working text')).toBeNull();
});
