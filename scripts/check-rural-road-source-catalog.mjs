import { authorities, documents } from '../src/features/ruralRoadMaintenance/catalog.js';
import { assessSource, validCatalogDocument, validCatalogDocuments } from '../src/features/ruralRoadMaintenance/model.js';
import { istDay } from '../src/services/issue2356ScholarshipAlertService.js';

const today = istDay(new Date());
const checkNetwork = process.argv.includes('--network');
const ids = new Set();
let failed = false;
if (!validCatalogDocuments(documents)) {
  console.error('INVALID catalogue schema, duplicate IDs or broken version links.');
  failed = true;
}
for (const record of documents) {
  const valid = validCatalogDocument(record) && !ids.has(record.id);
  ids.add(record.id);
  const freshness = assessSource(record, today);
  console.log(`${valid ? 'OK' : 'INVALID'} ${record.id} · ${freshness.status} · checked ${record.checked} · ${record.url}`);
  if (!valid) failed = true;
  if (checkNetwork && valid) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(record.url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
      const host = new URL(response.url).hostname.toLowerCase();
      const allowed = authorities[record.authority].hosts.includes(host);
      const healthy = response.ok && allowed;
      console.log(`${healthy ? 'AVAILABLE' : 'UNAVAILABLE'} ${record.id} · HTTP ${response.status} · ${host}`);
      if (!healthy) failed = true;
    } catch {
      console.log(`UNAVAILABLE ${record.id} · request failed or timed out`);
      failed = true;
    } finally {
      clearTimeout(timeout);
    }
  }
}
if (failed) process.exitCode = 1;
