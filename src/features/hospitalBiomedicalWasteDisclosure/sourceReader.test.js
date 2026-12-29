import { describe, expect, it, vi } from 'vitest';
import { catalog, initialDocuments } from './catalog.js';
import { readOfficialSource } from './sourceReader.js';

describe('official source reader', () => {
  it('hashes source bytes and rejects unapproved destinations', async () => {
    const fetchSource = vi.fn(async () => new Response('published document'));
    const result = await readOfficialSource(initialDocuments[0].sourceUrl, catalog.authorities[0], fetchSource);
    expect(result.availability).toBe('available');
    expect(result.digest).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(fetchSource.mock.calls[0][1].redirect).toBe('error');
    await expect(readOfficialSource('https://example.org/file', catalog.authorities[0], fetchSource)).rejects.toThrow('Unapproved');
    expect(fetchSource).toHaveBeenCalledTimes(1);
  });
  it('reports failed retrieval without publishing a record', async () => {
    const result = await readOfficialSource(initialDocuments[0].sourceUrl, catalog.authorities[0], async () => { throw new Error('offline'); });
    expect(result.availability).toBe('unavailable');
    expect(result.digest).toBeUndefined();
  });
});
