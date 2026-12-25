import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  NOT_PUBLISHED_LABEL,
  OFFICIAL_SOURCE_REGISTRY,
  SAMPLE_REGISTER_RECORDS,
} from './catalog.js';
import {
  buildChecklistMarkdown,
  buildEnquiryDraft,
  buildStructuredJsonExport,
  createAcknowledgementEntry,
  createCommunityObservation,
  createCorrectionFlag,
  createFollowUpAction,
  createPrivateNote,
  enrichRegisterRecord,
  evaluateDocumentDependencies,
  filterAndSortRecords,
} from './registerEngine.js';
import { isVerifiedOfficialUrl, validateSourceRecord } from './privacy.js';

const enrichedSample = SAMPLE_REGISTER_RECORDS.map((r) =>
  enrichRegisterRecord(r, OFFICIAL_SOURCE_REGISTRY, CATALOG_REFERENCE_DATE),
);

describe('registerEngine & catalog integrity (#5459)', () => {
  it('validates every catalog official source URL and marks sample records synthetic with non-fabricated disclosures', () => {
    Object.values(OFFICIAL_SOURCE_REGISTRY).forEach((source) => {
      expect(isVerifiedOfficialUrl(source.officialUrl)).toBe(true);
      const check = validateSourceRecord(source, CATALOG_REFERENCE_DATE);
      expect(check.valid).toBe(true);
    });

    SAMPLE_REGISTER_RECORDS.forEach((record) => {
      expect(record.isSyntheticDemo).toBe(true);
      expect(record.contactGuidance).toBe(NOT_PUBLISHED_LABEL);
      expect(record.deadlineGuidance).toBe(NOT_PUBLISHED_LABEL);
      expect(record.eligibilityGuidance).toBe(NOT_PUBLISHED_LABEL);
      expect(record.feeDisclosure.amountDisplay).toBe(NOT_PUBLISHED_LABEL);
    });
  });

  it('filters by jurisdiction, authority, category, status, freshness, date, and search query', () => {
    expect(filterAndSortRecords(enrichedSample, { jurisdictionId: 'dl' })).toHaveLength(1);
    expect(
      filterAndSortRecords(enrichedSample, { authorityId: 'municipal_markets' }),
    ).toHaveLength(1);
    expect(filterAndSortRecords(enrichedSample, { categoryId: 'sports_ground' })).toHaveLength(1);
    expect(filterAndSortRecords(enrichedSample, { freshness: 'stale' })).toHaveLength(1);
    expect(filterAndSortRecords(enrichedSample, { freshness: 'unavailable' })).toHaveLength(1);
    expect(
      filterAndSortRecords(enrichedSample, { publishedStatusId: 'source_unavailable' }),
    ).toHaveLength(1);
    expect(filterAndSortRecords(enrichedSample, { search: 'community hall' })).toHaveLength(1);
    expect(
      filterAndSortRecords(enrichedSample, { dateFrom: '2026-11-01', dateTo: '2026-12-31' }),
    ).toHaveLength(1);
    expect(filterAndSortRecords(enrichedSample, { search: 'no-such-asset-xyz' })).toHaveLength(0);

    const staleFirst = filterAndSortRecords(enrichedSample, { sortBy: 'stale_first' });
    expect(staleFirst[0].isUnavailableSource).toBe(true);
    expect(staleFirst[1].isStaleSource).toBe(true);
  });

  it('evaluates document dependencies accurately', () => {
    const hall = enrichedSample[0];
    const initial = evaluateDocumentDependencies(hall, []);
    expect(initial.readyCount).toBe(1);
    expect(initial.blockedCount).toBe(4);
    expect(initial.allRequiredComplete).toBe(false);

    const step1 = evaluateDocumentDependencies(hall, ['doc-mh-1']);
    expect(step1.completedCount).toBe(1);
    expect(step1.items.find((i) => i.id === 'doc-mh-2').readiness).toBe('ready');
    expect(step1.items.find((i) => i.id === 'doc-mh-3').readiness).toBe('blocked');

    const complete = evaluateDocumentDependencies(hall, [
      'doc-mh-1',
      'doc-mh-2',
      'doc-mh-3',
      'doc-mh-4',
    ]);
    expect(complete.allRequiredComplete).toBe(true);
  });

  it('keeps community observations unverified and redacts PII in observations, notes, acks, and follow-ups', () => {
    const obs = createCommunityObservation({
      authorAlias: 'citizen@example.org',
      summary: 'Notice board date looked older; call 9876543210.',
    });
    expect(obs.ok).toBe(true);
    expect(obs.entry.layer).toBe('community_observation');
    expect(obs.entry.verificationStatus).toBe('unverified');
    expect(obs.entry.summary).not.toContain('9876543210');
    expect(obs.entry.authorAlias).not.toContain('citizen@example.org');

    const note = createPrivateNote({ text: 'Aadhaar 1234 5678 9012 reminder' });
    expect(note.ok).toBe(true);
    expect(note.entry.layer).toBe('private_note');
    expect(note.entry.text).not.toContain('1234 5678 9012');

    const ack = createAcknowledgementEntry({
      refRaw: 'MCGM-2026-88412',
      channel: 'Ward desk',
    });
    expect(ack.ok).toBe(true);
    expect(ack.entry.refMasked).toBe('MCGM-***412');

    const followUp = createFollowUpAction({
      label: 'Recheck portal for updated fee circular',
      ownerRole: 'Resident',
      targetDate: '2027-01-15',
    });
    expect(followUp.ok).toBe(true);
    expect(followUp.entry.targetDateLabel).toContain('not a statutory deadline');
  });

  it('validates correction flag official URLs and marks flags awaiting_verification', () => {
    const bad = createCorrectionFlag({
      recordId: 'reg-dl-market-02',
      reasonId: 'stale_source',
      suggestedOfficialUrl: 'https://unofficial.example.com/fake',
      details: 'Outdated circular link.',
    });
    expect(bad.ok).toBe(false);

    const good = createCorrectionFlag({
      recordId: 'reg-dl-market-02',
      reasonId: 'stale_source',
      suggestedOfficialUrl: 'https://mcdonline.nic.in/',
      details: 'Please re-verify circular dated 2026-07-01; contact a@b.com',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.status).toBe('awaiting_verification');
    expect(good.entry.details).not.toContain('a@b.com');
  });

  it('segregates official records, community observations, and private notes in exports and enquiries', () => {
    const hall = enrichedSample[0];
    const enquiry = buildEnquiryDraft(hall, {
      topic: 'Fee circular check',
      specificQuestions: 'Please share circular; my email is secret@example.org',
      ackRef: 'ESTACK-2026-9042',
    });
    expect(enquiry.draftText).toContain('https://portal.mcgm.gov.in/');
    expect(enquiry.draftText).not.toContain('secret@example.org');
    expect(enquiry.draftText).toContain('ESTACK-***042');
    expect(enquiry.redactionCount).toBe(1);

    const mdDefault = buildChecklistMarkdown(hall, {
      checkedDocIds: ['doc-mh-1'],
      observations: [{ createdAt: '2026-12-20', authorAlias: 'Alias', summary: 'OBS_TEXT' }],
      privateNotes: [{ createdAt: '2026-12-20', text: 'PRIVATE_NOTE_TEXT' }],
    });
    expect(mdDefault).toContain('Public Official Record Metadata');
    expect(mdDefault).not.toContain('OBS_TEXT');
    expect(mdDefault).not.toContain('PRIVATE_NOTE_TEXT');

    const jsonDefault = JSON.parse(
      buildStructuredJsonExport(hall, {
        checkedDocIds: ['doc-mh-1'],
        observations: [{ summary: 'OBS_TEXT' }],
        privateNotes: [{ text: 'PRIVATE_NOTE_TEXT' }],
      }),
    );
    expect(jsonDefault.officialRecordLayer.sourceProvenance.officialUrl).toBe(
      'https://portal.mcgm.gov.in/',
    );
    expect(jsonDefault.communityObservationsUnverified).toEqual([]);
    expect(jsonDefault.privateUserNotesLocalOnly).toEqual([]);

    const jsonOptIn = JSON.parse(
      buildStructuredJsonExport(hall, {
        includeCommunityObservations: true,
        includePrivateNotes: true,
        observations: [{ summary: 'OBS_TEXT' }],
        privateNotes: [{ text: 'PRIVATE_NOTE_TEXT' }],
      }),
    );
    expect(jsonOptIn.communityObservationsUnverified).toHaveLength(1);
    expect(jsonOptIn.privateUserNotesLocalOnly).toHaveLength(1);
  });
});
