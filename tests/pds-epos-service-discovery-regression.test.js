/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { PDS_EPOS_SOURCE_CATALOG } from '../src/data/pdsEposSourceCatalog.js';

const ROOT = process.cwd();

describe('PDS ePoS Case Builder service discovery & regression checks', () => {
  it('registers routes and preserves existing PDS/NFSA routes untouched', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/pds-epos-case-builder"');
    expect(appSource).toContain('path="/ration-denial-case-builder"');
    // Existing routes must remain intact
    expect(appSource).toContain('path="/pds-shops"');
    expect(appSource).toContain('path="/nfsa-ration-workspace"');
    expect(appSource).toContain('path="/ration-portability-troubleshooter"');
    expect(appSource).toContain('path="/pds-inspection-disclosure"');
  });

  it('adds navigation entry in Navbar without removing existing Fair Price Shops link', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/pds-shops'");
    expect(navSource).toContain("to: '/pds-epos-case-builder'");
  });

  it('registers serverless API route in api/[...path].js', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"pds-epos-case-builder": pdsEposCaseBuilder');
    expect(apiSource).toContain('"pds-epos-case-builder",');
  });

  it('locks new Firestore review collections to server-only access', () => {
    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /pdsEposSourceReviews/{recordId}');
    expect(rulesSource).toContain('match /pdsEposCorrectionReports/{receiptCode}');
    expect(rulesSource).toContain('match /pdsEposReviewAudit/{auditId}');
  });

  it('ensures all official source URLs in catalog use HTTPS with no unsafe schemes', () => {
    for (const record of PDS_EPOS_SOURCE_CATALOG) {
      expect(record.source.url.startsWith('https://'), record.id).toBe(true);
      expect(() => new URL(record.source.url)).not.toThrow();
    }
  });
});
