import { AUTHORITIES, sourceCatalog, validateSourceCatalog } from '../src/features/procurementMilestonePaymentExplorer/catalog.js';
import { assessSourceHealth } from '../src/features/procurementMilestonePaymentExplorer/model.js';
import { istDay } from '../src/services/issue2356ScholarshipAlertService.js';

const today = istDay(new Date());
const checkNetwork = process.argv.includes('--network');
const issues = validateSourceCatalog(sourceCatalog);
let failed = issues.length > 0;

if (issues.length) {
  for (const issue of issues) console.error(`INVALID ${issue.id}: ${issue.reason}`);
}

for (const record of sourceCatalog) {
  const health = assessSourceHealth(record.source, today);
  console.log(`OK ${record.id} · v${record.version} · ${health.status} · checked ${record.source.checked} · ${record.source.url}`);
  if (checkNetwork && !failed) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(record.source.url, { method: 'HEAD', redirect: 'follow', signal: controller.signal });
      const host = new URL(response.url).hostname.toLowerCase();
      const allowed = AUTHORITIES[record.authorityId]?.hosts.includes(host);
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
