import { describe, expect, it } from 'vitest';
import {
  INITIAL_AUTHORITIES,
  INITIAL_DOCUMENTS,
  INITIAL_LOCATIONS,
  INITIAL_PROGRAMMES,
  INITIAL_RECORDS,
  INITIAL_REPORTING_PERIODS,
  REFERENCE_CLOCK_ISO,
} from './catalog.js';
import {
  buildSourceHealthReport,
  computeContentFingerprint,
  detectProgrammeContradictions,
  evaluateSourceHealth,
  ingestRecordBatch,
  isApprovedOfficialUrl,
  isValidIsoDate,
  validateRecord,
  verifyAuthorityJurisdiction,
} from './ingestion.js';

describe('ingestion & data integrity', () => {
  const authoritiesById = new Map(INITIAL_AUTHORITIES.map((a) => [a.id, a]));
  const locationsById = new Map(INITIAL_LOCATIONS.map((l) => [l.id, l]));
  const programmesById = new Map(INITIAL_PROGRAMMES.map((p) => [p.id, p]));
  const periodsById = new Map(INITIAL_REPORTING_PERIODS.map((p) => [p.id, p]));

  it('validates every record in the illustrative seed catalog cleanly', () => {
    for (const record of INITIAL_RECORDS) {
      const result = validateRecord(record, { authoritiesById, locationsById, programmesById });
      expect(result.valid, `Record ${record.id} failed: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates ISO dates and approved official HTTPS domains strictly', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-20T09:15:00Z')).toBe(true);
    expect(isApprovedOfficialUrl('https://finance.maharashtra.gov.in/order')).toBe(true);
    expect(isApprovedOfficialUrl('http://finance.maharashtra.gov.in/order')).toBe(false);
    expect(isApprovedOfficialUrl('https://example.com/fake.pdf')).toBe(false);
  });

  it('blocks forbidden PII keys, free-text personal data, bad checksums, and reversed timestamps', () => {
    const bad = {
      ...INITIAL_PROGRAMMES[0],
      id: 'prog-bad-test',
      ppoNumber: 'PPO-123456',
      summary: 'Contact pensioner at test@example.com or 9876543210',
      provenance: {
        ...INITIAL_PROGRAMMES[0].provenance,
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T00:00:00Z',
        checksumSha256: 'not-a-sha256',
      },
    };
    const res = validateRecord(bad);
    expect(res.valid).toBe(false);
    const joined = res.errors.join(' ');
    expect(joined).toContain('Forbidden PII');
    expect(joined).toContain('Potential personal data');
    expect(joined).toContain('checksumSha256');
    expect(joined).toContain('earlier than');
  });

  it('matches authority-to-location jurisdictions across national, state, and district scopes', () => {
    const national = authoritiesById.get('auth-nat-doppw');
    const mhState = authoritiesById.get('auth-mh-finance');
    const puneDistrict = authoritiesById.get('auth-mh-pune-pwd');
    const puneLoc = locationsById.get('loc-mh-pune-shivajinagar');
    const varanasiLoc = locationsById.get('loc-up-varanasi-sigra');

    expect(verifyAuthorityJurisdiction(national, puneLoc).matched).toBe(true);
    expect(verifyAuthorityJurisdiction(national, varanasiLoc).matched).toBe(true);
    expect(verifyAuthorityJurisdiction(mhState, puneLoc).matched).toBe(true);
    expect(verifyAuthorityJurisdiction(mhState, varanasiLoc).matched).toBe(false);
    expect(verifyAuthorityJurisdiction(puneDistrict, puneLoc).matched).toBe(true);
    expect(verifyAuthorityJurisdiction(puneDistrict, varanasiLoc).matched).toBe(false);
  });

  it('detects duplicates, archives prior snapshots on semver bump, and rejects mutated reused versions', () => {
    const existing = [INITIAL_PROGRAMMES[0]];
    const exactDuplicate = JSON.parse(JSON.stringify(INITIAL_PROGRAMMES[0]));
    expect(computeContentFingerprint(existing[0])).toBe(computeContentFingerprint(exactDuplicate));

    const dupRes = ingestRecordBatch(existing, [exactDuplicate], { authoritiesById, locationsById });
    expect(dupRes.summary.duplicateCount).toBe(1);
    expect(dupRes.summary.acceptedCount).toBe(0);

    const mutatedSameVersion = {
      ...INITIAL_PROGRAMMES[0],
      utilizedAmountLakhs: 239.0,
    };
    const sameVerRes = ingestRecordBatch(existing, [mutatedSameVersion], {
      authoritiesById,
      locationsById,
    });
    expect(sameVerRes.summary.rejectedCount).toBe(1);
    expect(sameVerRes.rejected[0].errors[0]).toContain('Version conflict');

    const bumped = {
      ...INITIAL_PROGRAMMES[0],
      utilizedAmountLakhs: 239.5,
      provenance: {
        ...INITIAL_PROGRAMMES[0].provenance,
        documentVersion: '1.2.0',
        referenceNumber: 'MH-FIN/PF/PNQ-01/v1.2',
        reviewedAt: '2026-12-25',
      },
    };
    const bumpRes = ingestRecordBatch(existing, [bumped], { authoritiesById, locationsById });
    expect(bumpRes.summary.supersededCount).toBe(1);
    const updated = bumpRes.records[0];
    expect(updated.provenance.documentVersion).toBe('1.2.0');
    expect(updated.archivedHistory.length).toBe(2);
    expect(updated.archivedHistory[0].provenance.documentVersion).toBe('1.1.0');
    expect(updated.archivedHistory[0].provenance.supersededBy).toBe('MH-FIN/PF/PNQ-01/v1.2');
  });

  it('flags Varanasi contradictions without claiming proof of misuse', () => {
    const vnsProg = programmesById.get('prog-up-varanasi-geriatric-clinic');
    const vnsDocs = INITIAL_DOCUMENTS.filter((d) => d.programmeId === vnsProg.id);
    const contradictions = detectProgrammeContradictions(vnsProg, vnsDocs);
    expect(contradictions.length).toBeGreaterThanOrEqual(2);
    expect(contradictions.every((c) => c.isProofOfMisuse === false)).toBe(true);
  });

  it('evaluates source health in strict priority order', () => {
    const missing = evaluateSourceHealth(programmesById.get('prog-rj-jodhpur-welfare-annexe'), {
      now: REFERENCE_CLOCK_ISO,
    });
    expect(missing.status).toBe('missing_provenance');

    const conflicting = evaluateSourceHealth(programmesById.get('prog-up-varanasi-geriatric-clinic'), {
      now: REFERENCE_CLOCK_ISO,
      contradictions: [{ id: 'c1' }],
    });
    expect(conflicting.status).toBe('conflicting');

    const unavailable = evaluateSourceHealth(programmesById.get('prog-gj-vadodara-digital-kiosk'), {
      now: REFERENCE_CLOCK_ISO,
    });
    expect(unavailable.status).toBe('unavailable');

    const stale = evaluateSourceHealth(programmesById.get('prog-tn-madurai-accessibility'), {
      now: REFERENCE_CLOCK_ISO,
    });
    expect(stale.status).toBe('stale');

    const healthy = evaluateSourceHealth(programmesById.get('prog-mh-pune-senior-hub'), {
      now: REFERENCE_CLOCK_ISO,
    });
    expect(healthy.status).toBe('healthy');

    const documentsByProgramme = new Map();
    for (const d of INITIAL_DOCUMENTS) {
      const list = documentsByProgramme.get(d.programmeId) || [];
      list.push(d);
      documentsByProgramme.set(d.programmeId, list);
    }
    const report = buildSourceHealthReport(INITIAL_PROGRAMMES, {
      now: REFERENCE_CLOCK_ISO,
      documentsByProgramme,
      periodsById,
    });
    expect(report.totalRecords).toBe(INITIAL_PROGRAMMES.length);
    expect(report.counts.conflicting).toBe(1);
    expect(report.counts.stale).toBe(1);
    expect(report.counts.unavailable).toBe(1);
    expect(report.counts.missing_provenance).toBe(1);
  });
});
