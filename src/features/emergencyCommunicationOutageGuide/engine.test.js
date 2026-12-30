import { describe, expect, it } from 'vitest';
import {
  DISTRICT_PROFILES,
  OFFICIAL_SOURCES,
  SEED_CHANNELS,
  SEED_OUTAGE_NOTICES,
} from './catalog.js';
import {
  addOrAmendOutageNotice,
  buildOfflineCardJson,
  buildOfflineContactCard,
  buildSanitizedCorrectionDraft,
  buildSourceMap,
  evaluateChannel,
  evaluateOutageNotices,
  exportChannelsCsv,
  filterChannels,
  formatOfflineCardText,
  updateChannelVerificationStatus,
} from './engine.js';
import { DATA_KINDS } from './schema.js';

const REF_TIME = '2026-12-30T09:00:00Z';
const ADMIN_ACTOR = { id: 'adm-1', role: 'admin', username: 'maintainer-one', email: 'secret@example.org' };
const CITIZEN_ACTOR = { id: 'cit-1', role: 'citizen', username: 'resident-one' };

describe('emergencyCommunicationOutageGuide/engine', () => {
  it('detects stale (>30d), outdated (>90d), future dates, and unavailable linked sources', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);

    const fresh = evaluateChannel(
      SEED_CHANNELS.find((c) => c.id === 'ch-nat-sachet'),
      { sourceMap, referenceTime: REF_TIME }
    );
    expect(fresh.effectiveStatus).toBe('verified');
    expect(fresh.isPrimaryVerified).toBe(true);

    const stale = evaluateChannel(
      SEED_CHANNELS.find((c) => c.id === 'ch-as-kam-demo-stale'),
      { sourceMap, referenceTime: REF_TIME }
    );
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.isUsableOnCard).toBe(false);

    const outdated = evaluateChannel(
      SEED_CHANNELS.find((c) => c.id === 'ch-od-bal-demo-stale'),
      { sourceMap, referenceTime: REF_TIME }
    );
    expect(outdated.effectiveStatus).toBe('outdated');
    expect(outdated.isUsableOnCard).toBe(false);

    const future = evaluateChannel(
      {
        ...SEED_CHANNELS.find((c) => c.id === 'ch-nat-sachet'),
        lastVerifiedDate: '2027-02-01',
      },
      { sourceMap, referenceTime: REF_TIME }
    );
    expect(future.effectiveStatus).toBe('unverified');
    expect(future.flags).toContain('future_date');

    const unavailablePropagated = evaluateChannel(
      {
        ...SEED_CHANNELS.find((c) => c.id === 'ch-nat-sachet'),
        verificationStatus: 'verified',
        sourceId: 'src-demo-unavailable',
      },
      { sourceMap, referenceTime: REF_TIME }
    );
    expect(unavailablePropagated.effectiveStatus).toBe('unavailable');
    expect(unavailablePropagated.flags).toContain('source_unavailable');
  });

  it('flags conflicting outage updates within the same district & scope without cross-district collision', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);
    const { evaluated, conflictGroups } = evaluateOutageNotices(SEED_OUTAGE_NOTICES, {
      sourceMap,
      referenceTime: REF_TIME,
    });

    expect(conflictGroups).toHaveLength(1);
    expect(conflictGroups[0].groupId).toBe('DEMO-OD-BAL-TELECOM-01');
    const conflicting = evaluated.filter((n) => n.isConflicting);
    expect(conflicting.map((n) => n.id).sort()).toEqual(['nt-demo-od-bal-a', 'nt-demo-od-bal-b']);

    const staleErnakulam = evaluated.find((n) => n.id === 'nt-demo-kl-ern-stale');
    expect(staleErnakulam.isStale).toBe(true);
    expect(staleErnakulam.isConflicting).toBe(false);

    const unavailAssam = evaluated.find((n) => n.id === 'nt-demo-as-kam-unavail');
    expect(unavailAssam.isSourceUnavailable).toBe(true);

    // Same groupId in a different district must NOT trigger a conflict
    const separateDistrict = [
      SEED_OUTAGE_NOTICES[0],
      {
        ...SEED_OUTAGE_NOTICES[1],
        id: 'nt-other-district',
        seriesId: 'SERIES-OTHER-DIST',
        jurisdiction: { stateCode: 'KL', stateName: 'Kerala', district: 'Ernakulam', label: 'Kerala · Ernakulam' },
      },
    ];
    expect(evaluateOutageNotices(separateDistrict, { sourceMap, referenceTime: REF_TIME }).conflictGroups).toHaveLength(0);

    // Same district & groupId but different serviceScope must NOT collide
    const separateScope = [
      SEED_OUTAGE_NOTICES[0],
      {
        ...SEED_OUTAGE_NOTICES[1],
        id: 'nt-other-scope',
        seriesId: 'SERIES-OTHER-SCOPE',
        serviceScope: 'broadcast_radio_tv',
      },
    ];
    expect(evaluateOutageNotices(separateScope, { sourceMap, referenceTime: REF_TIME }).conflictGroups).toHaveLength(0);

    // Retracted update must NOT conflict with active notice
    const retracted = [
      SEED_OUTAGE_NOTICES[0],
      { ...SEED_OUTAGE_NOTICES[1], status: 'retracted' },
    ];
    expect(evaluateOutageNotices(retracted, { sourceMap, referenceTime: REF_TIME }).conflictGroups).toHaveLength(0);
  });

  it('builds offline contact cards holding back stale/unavailable/unverified contacts and redacting exports', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);
    const evaluatedChannels = SEED_CHANNELS.map((c) =>
      evaluateChannel(c, { sourceMap, referenceTime: REF_TIME })
    );
    const { evaluated: evaluatedNotices } = evaluateOutageNotices(SEED_OUTAGE_NOTICES, {
      sourceMap,
      referenceTime: REF_TIME,
    });
    const districtProfile = DISTRICT_PROFILES.find((d) => d.code === 'OD-BAL');

    const card = buildOfflineContactCard({
      districtProfile,
      evaluatedChannels,
      evaluatedNotices,
      localNotes: [
        {
          id: 'n1',
          districtCode: 'OD-BAL',
          label: 'Backup contact',
          text: 'Call 9876543210 locally',
        },
      ],
      referenceTime: REF_TIME,
    });

    expect(card.hasConflicts).toBe(true);
    expect(card.hasStaleContacts).toBe(true);
    expect(card.verifiedChannels.every((c) => c.effectiveStatus === 'verified')).toBe(true);
    expect(card.cautionChannels.some((c) => c.id === 'ch-od-bal-demo-stale')).toBe(true);
    expect(card.cautionChannels.some((c) => c.id === 'ch-od-bal-board')).toBe(true);

    const text = formatOfflineCardText(card);
    expect(text).toContain('Conflicting outage notices exist');
    expect(text).toContain('Stale'.replace('S', 's'));
    expect(text).not.toContain('9876543210');

    const json = JSON.parse(buildOfflineCardJson(card));
    expect(json.hasConflicts).toBe(true);
    expect(json.flaggedChannels.some((c) => c.id === 'ch-od-bal-demo-stale')).toBe(true);
    expect(JSON.stringify(json)).not.toContain('9876543210');

    const csv = exportChannelsCsv(
      filterChannels(evaluatedChannels, { districtCode: 'OD-BAL' })
    );
    expect(csv.startsWith('id,title,channel_type,')).toBe(true);
    expect(csv).toContain('ch-od-bal-web');
  });

  it('enforces maintainer RBAC, version history, verification rules, and PII-safe audit logs', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);

    expect(() =>
      updateChannelVerificationStatus({
        channels: [...SEED_CHANNELS],
        auditLog: [],
        channelId: 'ch-od-bal-control',
        nextStatus: 'unavailable',
        reason: 'Unauthorized try',
        actor: CITIZEN_ACTOR,
        sourceMap,
      })
    ).toThrow(/Not allowed/);

    expect(() =>
      updateChannelVerificationStatus({
        channels: [...SEED_CHANNELS],
        auditLog: [],
        channelId: 'ch-od-bal-control',
        nextStatus: 'unverified',
        reason: 'Signed out try',
        actor: null,
        sourceMap,
      })
    ).toThrow(/Not allowed/);

    const markUnavail = updateChannelVerificationStatus({
      channels: [...SEED_CHANNELS],
      auditLog: [],
      channelId: 'ch-od-bal-control',
      nextStatus: 'unavailable',
      reason: 'Directory link reported unreachable; contact 9876543210 removed.',
      actor: ADMIN_ACTOR,
      nowIso: REF_TIME,
      sourceMap,
    });
    expect(markUnavail.ok).toBe(true);
    expect(markUnavail.updatedEntry.verificationStatus).toBe('unavailable');
    expect(markUnavail.updatedEntry.version).toBe(2);
    expect(markUnavail.updatedEntry.offlineCardReady).toBe(false);
    expect(markUnavail.channels.find((c) => c.id === 'ch-od-bal-control').isSuperseded).toBe(true);
    expect(markUnavail.auditLog[0].actor).not.toContain('secret@example.org');
    expect(markUnavail.auditLog[0].reason).not.toContain('9876543210');

    // Re-verifying without official URL or with unavailable linked source must fail
    const badVerify = updateChannelVerificationStatus({
      channels: markUnavail.channels,
      auditLog: markUnavail.auditLog,
      channelId: markUnavail.updatedEntry.id,
      nextStatus: 'verified',
      reason: 'Trying invalid URL',
      sourceUrl: 'https://unofficial-blog.example.com/',
      lastVerifiedDate: '2026-12-30',
      actor: ADMIN_ACTOR,
      sourceMap,
    });
    expect(badVerify.ok).toBe(false);
    expect(badVerify.errors.length).toBeGreaterThan(0);

    const blockedUnavailableSource = updateChannelVerificationStatus({
      channels: [...SEED_CHANNELS],
      auditLog: [],
      channelId: 'ch-kl-ern-demo-unavail',
      nextStatus: 'verified',
      reason: 'Trying to verify while source is unavailable',
      sourceUrl: 'https://ndma.gov.in/',
      lastVerifiedDate: '2026-12-30',
      actor: ADMIN_ACTOR,
      sourceMap,
    });
    expect(blockedUnavailableSource.ok).toBe(false);
    expect(blockedUnavailableSource.errors.join(' ')).toContain('unavailable');
  });

  it('rejects speculative restoration timelines and preserves notice amendments', () => {
    const sourceMap = buildSourceMap(OFFICIAL_SOURCES);

    const rejected = addOrAmendOutageNotice({
      notices: [...SEED_OUTAGE_NOTICES],
      auditLog: [],
      actor: ADMIN_ACTOR,
      nowIso: REF_TIME,
      sourceMap,
      draftNotice: {
        seriesId: 'NEW-S1',
        groupId: 'G-NEW',
        jurisdiction: { stateCode: 'OD', stateName: 'Odisha', district: 'Balasore', label: 'Odisha · Balasore' },
        serviceScope: 'mobile_voice_sms',
        status: 'active_outage',
        title: 'Test speculative notice',
        summary: 'Mobile towers will be restored by 5 pm tomorrow.',
        authority: 'Sample District Feed',
        sourceUrl: 'https://balasore.nic.in/disaster-management/',
        publishedAt: '2026-12-30T08:00:00Z',
        effectiveAt: '2026-12-30T08:00:00Z',
        lastVerifiedAt: '2026-12-30T08:00:00Z',
        uncertaintyNote: 'Do not assume service works.',
        dataKind: DATA_KINDS.ILLUSTRATIVE_EDGE_CASE,
      },
    });
    expect(rejected.ok).toBe(false);
    expect(rejected.errors.join(' ')).toContain('speculative restoration timeline');

    const amended = addOrAmendOutageNotice({
      notices: [...SEED_OUTAGE_NOTICES],
      auditLog: [],
      actor: ADMIN_ACTOR,
      nowIso: REF_TIME,
      sourceMap,
      draftNotice: {
        ...SEED_OUTAGE_NOTICES[0],
        id: undefined,
        status: 'partial_disruption',
        title: '[Illustrative Sample] Amended Notice v2',
        summary: 'Updated wording without confirming restoration.',
        lastVerifiedAt: '2026-12-30T08:45:00Z',
      },
    });
    expect(amended.ok).toBe(true);
    expect(amended.notice.version).toBe(2);
    expect(amended.notice.supersedesId).toBe('nt-demo-od-bal-a');
    expect(amended.notices.some((n) => n.id === 'nt-demo-od-bal-a')).toBe(true);
  });

  it('builds a local-only sanitized correction draft', () => {
    const draft = buildSanitizedCorrectionDraft({
      districtLabel: 'Odisha · Balasore',
      channelTitle: 'Sample relay',
      issueType: 'stale_contact',
      summary: 'Old number removed, see admin@example.org or 9876543210',
      officialUrl: 'https://balasore.nic.in/disaster-management/',
    });
    expect(draft.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(draft.redactionCount).toBe(2);
    expect(draft.markdown).not.toContain('admin@example.org');
    expect(draft.markdown).not.toContain('9876543210');
  });
});
