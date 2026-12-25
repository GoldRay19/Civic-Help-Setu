// Run with a reviewed PIB release URL. Compare with the previous snapshot before publishing.
import { createHash } from 'node:crypto';

const url = new URL(process.argv[2]);
if (url.origin !== 'https://www.pib.gov.in' || url.username || url.password ||
    !/^\/PressRelease(page|share)\.aspx$/i.test(url.pathname) || !/^\d+$/.test(url.searchParams.get('PRID'))) {
  throw Error('Expected a public PIB release URL');
}
const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) throw Error('Release unavailable');
const bytes = Buffer.from(await response.arrayBuffer());
if (!bytes.toString().includes('Press Information Bureau')) throw Error('Review the response manually');
console.log(JSON.stringify({
  url: url.href, retrieved: new Date().toISOString().slice(0,10),
  sha256: createHash('sha256').update(bytes).digest('hex'),
}, null, 2));
