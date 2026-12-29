import { officialUrl } from './schema.js';

const MAX_BYTES = 20 * 1024 * 1024;

// Fetch only a pre-approved authority publication host. Redirects are rejected
// so a trusted host cannot redirect the reader to an unapproved destination.
export async function readOfficialSource(url, authority, fetchSource = fetch) {
  if (!officialUrl(url, authority)) throw new Error('Unapproved source');
  const checkedAt = new Date().toISOString();
  try {
    const response = await fetchSource(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!response.ok || !response.body) throw new Error('Source unavailable');
    if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('Source too large');
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new Error('Source too large');
      }
      chunks.push(value);
    }
    if (!size) throw new Error('Empty source');
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const digest = 'sha256:' + Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
    return { checkedAt, availability: 'available', digest };
  } catch {
    return { checkedAt, availability: 'unavailable' };
  }
}
