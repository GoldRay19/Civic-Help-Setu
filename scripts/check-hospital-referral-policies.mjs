/* global process */
import { pathToFileURL } from 'node:url';
import { directory, reviewDays } from '../src/features/hospitalReferralPolicies/model.js';
import { istDay } from '../src/services/issue2356ScholarshipAlertService.js';

// No user-supplied destinations, automatic redirects or publication. A failed HEAD needs human review.
export async function checkSources(request = fetch, today = istDay(new Date())) {
  const queue = [...directory.issues];
  for (const { id, source } of directory.records) {
    if (Date.parse(today) - Date.parse(source.checked) > reviewDays * 86400000) {
      queue.push({ id, reason: 'Catalogue check over 90 days old. Compare with the latest editorial review.' });
    }
    if (source.availability === 'unavailable') queue.push({ id, reason: 'Marked unavailable' });
    try {
      const result = await request(source.url, {
        method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(8000),
      });
      const expected = source.url.includes('.pdf') ? 'application/pdf' : 'text/html';
      if (!result.ok || !result.headers.get('content-type')?.includes(expected)) {
        queue.push({ id, reason: 'Check response type, redirect or HTTP status ' + result.status });
      }
    } catch {
      queue.push({ id, reason: 'Reachability unknown. Check manually.' });
    }
  }
  return queue;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const queue = await checkSources();
  console.log(JSON.stringify({ checked: directory.records.length, queue }, null, 2));
  if (queue.length) process.exitCode = 1;
}
