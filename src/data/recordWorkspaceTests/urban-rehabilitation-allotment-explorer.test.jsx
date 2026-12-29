// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import ws, {
  DEADLINE_SOON_DAYS,
  DEFAULT_GRIEVANCE_SLA_DAYS,
  FRESH_DAYS,
  analyseRehabilitationExplorer,
  compareDraftAndFinalRecords,
  detectDuplicateAnonymizedIds,
  detectPersonalIdentityExposure,
  evaluateDeadline,
  normalizeAnonymizedId,
  parseAnonymizedIdParts,
  redactPersonalIdentifiers,
  resolveListVersions,
  resolveProjectNoticeVersions,
  routeRehabilitation,
} from '../recordWorkspaces/urban-rehabilitation-allotment-explorer.js';
import { RecordWorkspace } from '../../pages/RecordWorkspacePage.jsx';
import {
  buildChronology,
  buildPacket,
  buildRecord,
  compareRecords,
  findWorkspace,
  loadExample,
  loadState,
  saveState,
  storageKey,
  validateWorkspace,
  wordingProblem,
} from '../../services/recordWorkspaceService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function rec(typeId, values, id, provenance) {
  const fields = {};
  for (const [k, v] of Object.entries(values)) {
    fields[k] = typeof v === 'object' ? v : { raw: String(v) };
  }
  const { record, errors } = buildRecord(ws, typeId, { fields, provenance });
  if (!record) throw new Error(`${typeId}: ${JSON.stringify(errors)}`);
  return { ...record, id };
}

const NA = { state: 'na' };
const UNK = { state: 'unknown' };
const TODAY = '2026-12-28';
const find = (out, id) => out.find((f) => f.id === id);
const run = (records, today = TODAY) => analyseRehabilitationExplorer(records, { today });

const notice = (id, over = {}, provenance = 'projectGazette') => rec('projectNotification', {
  projectKey: 'URP-W14-PH1',
  projectTitle: 'Example East Canal Rehabilitation Project',
  implementingAuthority: 'Example Slum Rehabilitation Authority',
  competentAuthority: 'competent_authority_sra',
  ruleScope: 'project_specific_rr',
  noticeKind: 'draft_list_notice',
  versionLabel: 'Draft Eligibility Notice v1',
  notificationRef: 'ESRA/URP-W14/2026/01',
  notificationDate: '2026-11-01',
  eligibilityCutoffDate: '2011-01-01',
  eligibilityCriteriaSummary: 'Pre-2011 continuous occupancy proof on baseline roll.',
  objectionDeadline: '2026-12-15',
  submissionChannel: 'project_camp_counter',
  drawScheduledOn: '2026-12-24',
  relocationDate: NA,
  sourceUrl: 'https://mohua.gov.in/',
  checkedOn: '2026-12-20',
  ...over,
}, id, provenance);

const listEntry = (id, over = {}, provenance = 'authorityPortal') => rec('anonymizedListEntry', {
  projectKey: 'URP-W14-PH1',
  anonymizedId: 'ANON-W14-0108',
  listStage: 'draft_v1',
  listVersion: 'Draft-2026-v1',
  listPublishedOn: '2026-11-05',
  eligibilityStatus: 'provisional_pending_docs',
  ineligibilityOrNote: 'Code C-04: Pre-2011 utility proof pending.',
  drawRound: NA,
  drawHeldOn: NA,
  drawOutcome: NA,
  allottedUnitCode: NA,
  relocationScheduledOn: NA,
  sourceDocRef: 'ESRA/DRAFT/v1/108',
  checkedOn: '2026-12-20',
  privateNote: NA,
  ...over,
}, id, provenance);

const appeal = (id, over = {}, provenance = 'officeReceipt') => rec('appealGrievanceRecord', {
  projectKey: 'URP-W14-PH1',
  anonymizedId: 'ANON-W14-0108',
  filingKind: 'draft_objection',
  competentAuthority: 'competent_authority_sra',
  submissionMode: 'project_camp_counter',
  filedOn: '2026-11-20',
  acknowledgementRef: 'CAMP-W14-ACK-11',
  hearingOn: NA,
  orderStatus: 'filed_pending',
  orderRef: NA,
  orderOn: NA,
  appealWindowClosesOn: NA,
  factualGrounds: 'Submitted pre-2011 electricity bill extract matching survey code ANON-W14-0108.',
  privateNote: NA,
  ...over,
}, id, provenance);

const checklist = (id, over = {}, provenance = 'own') => rec('householdRefChecklist', {
  projectKey: 'URP-W14-PH1',
  householdAlias: 'Household A',
  linkedAnonymizedId: 'ANON-W14-0108',
  surveyTokenRef: 'PRIV-SURV-1001',
  objectionDiaryRef: 'PRIV-OBJ-2002',
  drawSlipRef: NA,
  relocationPassRef: NA,
  appealDocketRef: NA,
  hasSurveyReceipt: 'yes',
  hasCutoffProof: 'yes',
  hasObjectionReceipt: 'yes',
  hasDrawSlip: 'no',
  hasRelocationOrder: 'no',
  privateNote: 'Original copies kept in home folder',
  ...over,
}, id, provenance);

describe('definition, validation, and general housing separation', () => {
  it('is registered and passes validateWorkspace', () => {
    expect(findWorkspace('urban-rehabilitation-allotment-explorer')).toBe(ws);
    expect(validateWorkspace(ws)).toEqual([]);
  });

  it('never asks for personal names, Aadhaar, caste/income certificates, or phone numbers in field labels', () => {
    const labels = ws.recordTypes.flatMap((t) => t.fields.map((f) => f.label.toLowerCase())).join(' | ');
    expect(labels).not.toMatch(/aadhaar|father.s name|husband.s name|caste|income certificate|ration card|phone|e-?mail|bank account/);
  });

  it('routes project-specific stages vs general housing schemes and stays uncertain when unsure', () => {
    const draftRoute = routeRehabilitation({
      stage: 'survey_draft',
      ruleType: 'project_notification',
      authorityClarity: 'yes_stated',
    });
    expect(draftRoute.uncertain).toBe(false);
    expect(draftRoute.title).toMatch(/draft eligibility list/i);

    const generalRoute = routeRehabilitation({
      stage: 'final_or_draw',
      ruleType: 'general_housing',
      authorityClarity: 'yes_stated',
    });
    expect(generalRoute.title).toMatch(/Distinguish general housing schemes/i);
    expect(generalRoute.text).toMatch(/PMAY-U/);

    const oralRoute = routeRehabilitation({
      stage: 'appeal_order',
      ruleType: 'project_notification',
      authorityClarity: 'missing_or_oral',
    });
    expect(oralRoute.uncertain).toBe(false);
    expect(oralRoute.text).toMatch(/RTI Act, 2005/);

    const unsure = routeRehabilitation({ stage: 'unsure', ruleType: 'unsure', authorityClarity: 'unsure' });
    expect(unsure.uncertain).toBe(true);
  });

  it('separates general housing rules from project-specific rehabilitation notifications in analysis', () => {
    const genOnly = notice('g1', { ruleScope: 'general_housing_scheme', versionLabel: 'PMAY-U Leaflet' });
    const outOnly = run([genOnly]);
    expect(find(outOnly, 'only-general-housing-entered').level).toBe('gap');
    expect(find(outOnly, 'g1-general-vs-project-rule').level).toBe('note');

    const proj = notice('p1', { ruleScope: 'project_specific_rr' });
    const outMixed = run([proj, genOnly]);
    expect(find(outMixed, 'g1-general-vs-project-rule').level).toBe('check');
  });
});

describe('list-version changes and draft-to-final comparisons', () => {
  it('tracks notice corrigenda chronologically and refuses to guess on undated or same-day conflicting notices', () => {
    const n1 = notice('n1', { notificationDate: '2026-11-01', objectionDeadline: '2026-12-15' });
    const n2 = notice('n2', {
      noticeKind: 'corrigendum_extension',
      versionLabel: 'Corrigendum 1',
      notificationDate: '2026-12-10',
      objectionDeadline: '2026-12-31',
    });
    const resolved = resolveProjectNoticeVersions([n2, n1]);
    expect(resolved[0].deadlineSettled).toBe(true);
    expect(resolved[0].activeDeadlineNotice.id).toBe('n2');

    const out = run([n1, n2]);
    expect(find(out, 'n2-deadline-amended').calculation).toEqual([
      'Earlier (Draft Eligibility Notice v1, notified 2026-11-01): deadline 2026-12-15',
      'Latest (Corrigendum 1, notified 2026-12-10): deadline 2026-12-31',
    ]);

    const undated = notice('n3', { versionLabel: 'Corrigendum 2', notificationDate: UNK, objectionDeadline: '2027-01-10' });
    expect(find(run([n1, undated]), 'URP-W14-PH1-notice-version-undated').level).toBe('gap');

    const sameDayConflict = notice('n4', { versionLabel: 'Conflicting Notice', notificationDate: '2026-11-01', objectionDeadline: '2026-12-20' });
    expect(find(run([n1, sameDayConflict]), 'URP-W14-PH1-notice-version-conflict').level).toBe('gap');
  });

  it('tracks list-version transitions from draft to revised draft to final draw and flags downgrades', () => {
    const d1 = listEntry('l1', {
      listStage: 'draft_v1',
      listVersion: 'Draft-v1',
      listPublishedOn: '2026-11-05',
      eligibilityStatus: 'eligible',
    });
    const f1 = listEntry('l2', {
      listStage: 'final_notified',
      listVersion: 'Final-v1',
      listPublishedOn: '2026-12-20',
      eligibilityStatus: 'ineligible',
      ineligibilityOrNote: 'Code I-02: Structure marked post-cutoff in re-survey.',
      drawOutcome: 'withheld_pending_appeal',
    });
    const resolved = resolveListVersions([f1, d1]);
    expect(resolved[0].entries.map((e) => e.id)).toEqual(['l1', 'l2']);

    const out = run([notice('n1'), d1, f1]);
    expect(find(out, 'l2-version-transition').level).toBe('check');
    expect(find(out, 'l2-version-transition').text).toMatch(/changed from Eligible to/);
    expect(find(out, 'l2-draft-final-compare').level).toBe('check');
    expect(find(out, 'l2-draft-final-compare').calculation.length).toBeGreaterThanOrEqual(2);
  });

  it('flags undated list versions, same-day conflicting lists, and draw/relocation mismatches', () => {
    const d1 = listEntry('l1', { listPublishedOn: '2026-11-05' });
    const dUndated = listEntry('l2', { listStage: 'final_notified', listVersion: 'Final-v1', listPublishedOn: UNK });
    expect(find(run([notice('n1'), d1, dUndated]), 'l2-list-undated').level).toBe('gap');

    const sameA = listEntry('l3', { listStage: 'final_notified', listPublishedOn: '2026-12-20', eligibilityStatus: 'eligible' });
    const sameB = listEntry('l4', { listStage: 'final_notified', listPublishedOn: '2026-12-20', eligibilityStatus: 'ineligible' });
    expect(find(run([notice('n1'), sameA, sameB]), 'l4-same-day-list-conflict').level).toBe('check');

    const badAllot = listEntry('l5', {
      listStage: 'draw_outcome',
      listVersion: 'Draw-R1',
      listPublishedOn: '2026-12-24',
      eligibilityStatus: 'ineligible',
      drawOutcome: 'allotted',
      allottedUnitCode: 'B-101',
    });
    expect(find(run([notice('n1'), badAllot]), 'l5-allotted-while-not-eligible').level).toBe('check');

    const badReloc = listEntry('l6', {
      listStage: 'relocation_order',
      listVersion: 'Reloc-1',
      listPublishedOn: '2026-12-26',
      eligibilityStatus: 'eligible',
      drawOutcome: 'withheld_pending_appeal',
    });
    expect(find(run([notice('n1'), badReloc]), 'l6-relocation-without-allotment').level).toBe('check');
  });
});

describe('duplicate anonymized IDs', () => {
  it('normalizes anonymized ID prefixes while keeping split-household suffixes intact', () => {
    expect(normalizeAnonymizedId('Anon. ID W14-0108')).toBe('w14-0108');
    expect(normalizeAnonymizedId('Survey No. W14-0108 / A')).toBe('w14-0108/a');
    expect(normalizeAnonymizedId('Anon')).toBe('anon');
    expect(parseAnonymizedIdParts('Token W14-0108/1')).toEqual({
      full: 'w14-0108/1',
      parent: 'w14-0108',
      hasSubUnit: true,
    });
  });

  it('flags duplicate anonymized IDs within the same list version and stage', () => {
    const a = listEntry('l1', { anonymizedId: 'ANON-W14-0108', eligibilityStatus: 'eligible' }, 'authorityPortal');
    const b = listEntry('l2', { anonymizedId: 'Survey W14-0108', eligibilityStatus: 'ineligible' }, 'siteNoticeBoard');
    const out = detectDuplicateAnonymizedIds([a, b]);
    const dup = find(out, 'l1-duplicate-anon-id');
    expect(dup.level).toBe('check');
    expect(dup.text).toMatch(/appears 2 times.*statuses differ/);
  });

  it('flags parent vs sub-unit ambiguity, double-allotted units, and cross-project collisions', () => {
    const parent = listEntry('l1', { anonymizedId: 'ANON-W14-0108' });
    const sub = listEntry('l2', { anonymizedId: 'ANON-W14-0108/A' });
    expect(find(detectDuplicateAnonymizedIds([parent, sub]), 'l1-split-id-ambiguity').level).toBe('check');

    const u1 = listEntry('u1', {
      anonymizedId: 'ANON-W14-0001',
      listStage: 'draw_outcome',
      listVersion: 'Draw-1',
      drawRound: '1',
      drawOutcome: 'allotted',
      allottedUnitCode: 'TOWER-B-304',
    });
    const u2 = listEntry('u2', {
      anonymizedId: 'ANON-W14-0002',
      listStage: 'draw_outcome',
      listVersion: 'Draw-1',
      drawRound: '1',
      drawOutcome: 'allotted',
      allottedUnitCode: 'TOWER-B-304',
    });
    expect(find(detectDuplicateAnonymizedIds([u1, u2]), 'u1-duplicate-unit-allotted').level).toBe('check');

    const pA = listEntry('pa', { projectKey: 'PROJ-A', anonymizedId: 'ANON-0099' });
    const pB = listEntry('pb', { projectKey: 'PROJ-B', anonymizedId: 'ANON-0099' });
    expect(find(detectDuplicateAnonymizedIds([pA, pB]), 'pa-cross-project-anon').level).toBe('check');
  });
});

describe('privacy redaction and private household reference checklists', () => {
  it('blocks Verhoeff Aadhaar, PAN, phone, email, and IFSC on record creation', () => {
    const { errors: e1 } = buildRecord(ws, 'appealGrievanceRecord', {
      provenance: 'own',
      fields: {
        projectKey: { raw: 'URP-W14-PH1' },
        anonymizedId: { raw: 'ANON-W14-0108' },
        filingKind: { raw: 'draft_objection' },
        competentAuthority: { raw: 'competent_authority_sra' },
        submissionMode: { raw: 'online_portal' },
        orderStatus: { raw: 'drafting' },
        factualGrounds: { raw: 'Aadhaar 2345 6789 0124 and phone 9876543210' },
      },
    });
    expect(e1.factualGrounds).toMatch(/Aadhaar.*phone number/);

    const { errors: e2 } = buildRecord(ws, 'anonymizedListEntry', {
      provenance: 'own',
      fields: {
        projectKey: { raw: 'URP-W14-PH1' },
        anonymizedId: { raw: 'ANON-W14-0108' },
        listStage: { raw: 'draft_v1' },
        listVersion: { raw: 'Draft-1' },
        eligibilityStatus: { raw: 'eligible' },
        ineligibilityOrNote: { raw: 'PAN ABCPE1234F email user@example.com IFSC SBIN0001234' },
      },
    });
    expect(e2.ineligibilityOrNote).toMatch(/PAN.*e-mail.*IFSC/);
  });

  it('detects and redacts non-Verhoeff 12-digit IDs, ration/voter cards, personal names, and home GPS without false-positiving on "ms"', () => {
    expect(detectPersonalIdentityExposure('500 ms delay in portal loading')).toEqual([]);
    const raw =
      'Head of Household: Shri Ramesh Verma, S/o Mohan Verma, Ration Card RC-99812, Voter ID EPIC445566, UID 1111 2222 3333 at 19.0760, 72.8777';
    const exposed = detectPersonalIdentityExposure(raw);
    expect(exposed).toEqual(
      expect.arrayContaining(['twelve_digit_id', 'identity_document_ref', 'personal_name_hint', 'home_geolocation']),
    );

    const redacted = redactPersonalIdentifiers(raw);
    expect(redacted).not.toContain('Ramesh Verma');
    expect(redacted).not.toContain('Mohan Verma');
    expect(redacted).not.toContain('RC-99812');
    expect(redacted).not.toContain('EPIC445566');
    expect(redacted).not.toContain('1111 2222 3333');
    expect(redacted).not.toContain('19.0760, 72.8777');
    expect(redacted).toContain('[NAME-REDACTED]');
    expect(redacted).toContain('[DOC-ID-REDACTED]');
    expect(redacted).toContain('[ID-REDACTED]');
    expect(redacted).toContain('[LOCATION-REDACTED]');
  });

  it('suppresses personal identifiers when comparing draft and final records and omits private checklist refs from packets', () => {
    const d1 = listEntry('l1', {
      listStage: 'draft_v1',
      listVersion: 'Draft-v1',
      listPublishedOn: '2026-11-05',
      ineligibilityOrNote: 'Beneficiary Name: Smt. Meera Devi, Ration Card 445566 pending',
    });
    const f1 = listEntry('l2', {
      listStage: 'final_notified',
      listVersion: 'Final-v1',
      listPublishedOn: '2026-12-20',
      eligibilityStatus: 'eligible',
      ineligibilityOrNote: 'Verified at 28.6139, 77.2090',
      privateNote: 'Secret personal reminder',
    });
    const comparisons = compareDraftAndFinalRecords([d1, f1]);
    expect(comparisons).toHaveLength(1);
    expect(comparisons[0].redactedDraftNote).not.toContain('Meera Devi');
    expect(comparisons[0].redactedDraftNote).not.toContain('445566');
    expect(comparisons[0].redactedFinalNote).not.toContain('28.6139');
    expect(comparisons[0].changes.join(' ')).toContain('[NAME-REDACTED]');

    // compareRecords omits private fields automatically
    const diffs = compareRecords(ws, d1, f1);
    expect(diffs.some((d) => d.field === 'privateNote')).toBe(false);

    // Analyse flags personal identifier exposure in non-private fields and missing draw slip in private checklist
    const fAllot = listEntry('l3', {
      listStage: 'draw_outcome',
      listVersion: 'Draw-1',
      listPublishedOn: '2026-12-24',
      eligibilityStatus: 'eligible',
      drawOutcome: 'allotted',
      allottedUnitCode: 'T-202',
    });
    const ch = checklist('c1', { hasDrawSlip: 'no', drawSlipRef: NA });
    const out = run([notice('n1'), d1, fAllot, ch]);
    expect(find(out, 'l1-privacy-exposure').level).toBe('check');
    expect(find(out, 'c1-checklist-missing-draw-slip').level).toBe('check');
    expect(find(out, 'c1-checklist-status').text).toContain('3 of 5 reference milestones marked ready');

    // buildPacket keeps private household refs & private notes completely out of exported packet
    const packet = buildPacket(
      ws,
      { version: 1, slug: ws.slug, nextId: 4, records: [notice('n1'), fAllot, ch] },
      { today: TODAY, ticked: { 'householdPapers-0': true } },
    );
    expect(packet).toContain('Household A (ANON-W14-0108)');
    expect(packet).toContain('[x] Notified project notification');
    expect(packet).not.toContain('PRIV-SURV-1001');
    expect(packet).not.toContain('PRIV-OBJ-2002');
    expect(packet).not.toContain('Original copies kept in home folder');
  });
});

describe('deadline calculations and appeal windows', () => {
  it('evaluates open, closing-soon, due-today (0), and 1-day-past (-1) boundaries', () => {
    expect(evaluateDeadline('2027-01-10', '2026-12-28', '2026-12-01')).toEqual({
      daysLeft: 13,
      windowDays: 40,
      status: 'open',
    });
    expect(evaluateDeadline('2027-01-02', '2026-12-28')).toEqual({
      daysLeft: DEADLINE_SOON_DAYS,
      windowDays: null,
      status: 'closing_soon',
    });
    expect(evaluateDeadline('2026-12-28', '2026-12-28')).toEqual({
      daysLeft: 0,
      windowDays: null,
      status: 'due_today',
    });
    expect(evaluateDeadline('2026-12-27', '2026-12-28')).toEqual({
      daysLeft: -1,
      windowDays: null,
      status: 'passed',
    });
  });

  it('surfaces deadline boundaries, date inversions, filing timeliness, SLA elapsed days, and appeal windows', () => {
    const dueToday = notice('n1', { objectionDeadline: TODAY, drawScheduledOn: '2027-01-05' });
    expect(find(run([dueToday], TODAY), 'n1-objection-deadline')).toMatchObject({
      level: 'check',
      calculation: [`${TODAY} - ${TODAY} = 0 days`, `Notice-to-deadline window: ${TODAY} - 2026-11-01 = 57 days`],
    });

    const closedYesterday = notice('n2', { projectKey: 'P2', objectionDeadline: '2026-12-27', drawScheduledOn: '2027-01-05' });
    expect(find(run([closedYesterday], TODAY), 'n2-objection-deadline').text).toMatch(/closed 1 day ago/);

    const inverted = notice('n3', {
      projectKey: 'P3',
      notificationDate: '2026-12-20',
      objectionDeadline: '2026-12-10',
      drawScheduledOn: '2026-12-05',
      relocationDate: '2026-12-01',
    });
    const invOut = run([inverted], TODAY);
    expect(find(invOut, 'n3-deadline-inverted').level).toBe('check');
    expect(find(invOut, 'n3-draw-before-deadline').level).toBe('check');
    expect(find(invOut, 'n3-relocation-before-draw').level).toBe('check');

    const active = notice('n4', { objectionDeadline: '2026-12-28', drawScheduledOn: '2027-01-10' });
    const l = listEntry('l1');
    const onLastDay = appeal('a1', { filedOn: '2026-12-28' });
    const lateAppeal = appeal('a2', { filedOn: '2026-12-30' });
    const overduePending = appeal('a3', { filedOn: '2026-11-10', orderStatus: 'filed_pending' });
    const rejectedWithOpenWindow = appeal('a4', {
      filedOn: '2026-11-10',
      orderStatus: 'rejected_order',
      orderRef: 'ORD-99',
      orderOn: '2026-12-10',
      appealWindowClosesOn: '2027-01-02',
    });
    const rejectedMissingWindow = appeal('a5', {
      filedOn: '2026-11-10',
      orderStatus: 'rejected_order',
      orderRef: 'ORD-100',
      orderOn: '2026-12-10',
      appealWindowClosesOn: UNK,
    });

    const out = run([active, l, onLastDay, lateAppeal, overduePending, rejectedWithOpenWindow, rejectedMissingWindow], TODAY);
    expect(find(out, 'a1-filed-on-deadline').level).toBe('note');
    expect(find(out, 'a2-filed-after-deadline').level).toBe('check');
    expect(find(out, 'a3-grievance-elapsed').level).toBe('check');
    expect(find(out, 'a3-grievance-elapsed').calculation[0]).toContain(`reference window: ${DEFAULT_GRIEVANCE_SLA_DAYS} days`);
    expect(find(out, 'a4-appeal-window').level).toBe('check');
    expect(find(out, 'a4-appeal-window').calculation).toEqual(['2027-01-02 - 2026-12-28 = 5 days']);
    expect(find(out, 'a5-appeal-window-missing').level).toBe('gap');
  });
});

describe('source provenance and freshness', () => {
  it('keeps official published records apart from secondary/personal notes and highlights conflicts', () => {
    const n = notice('n1');
    const official = listEntry('l1', { eligibilityStatus: 'ineligible' }, 'authorityPortal');
    const secondary = listEntry('l2', { eligibilityStatus: 'eligible' }, 'secondaryCopy');
    const ownAppealOrder = appeal(
      'a1',
      { orderStatus: 'allowed_updated', orderRef: UNK },
      'own',
    );
    const staleNotice = notice('n2', { projectKey: 'P2', checkedOn: '2026-01-01' }, 'authorityPortal');
    const missingPortalUrl = notice('n3', { projectKey: 'P3', sourceUrl: UNK }, 'authorityPortal');
    const missingFinalRef = listEntry('l3', { listStage: 'final_notified', sourceDocRef: UNK }, 'projectGazette');
    const orphanList = listEntry('l4', { projectKey: 'UNKNOWN-PROJ', anonymizedId: 'ANON-99' }, 'authorityPortal');

    const out = run([n, official, secondary, ownAppealOrder, staleNotice, missingPortalUrl, missingFinalRef, orphanList], TODAY);
    expect(find(out, 'l1-l2-source-conflict').level).toBe('check');
    expect(find(out, 'l1-l2-source-conflict').calculation).toHaveLength(2);
    expect(find(out, 'l2-unverified-list-entry').level).toBe('note');
    expect(find(out, 'a1-missing-order-ref').level).toBe('gap');
    expect(find(out, 'a1-unverified-order-source').level).toBe('check');
    expect(find(out, 'n2-stale-online-check').calculation[0]).toContain(`re-check after ${FRESH_DAYS}`);
    expect(find(out, 'n3-portal-url-missing').level).toBe('gap');
    expect(find(out, 'l3-missing-source-ref').level).toBe('gap');
    expect(find(out, 'l4-orphan-project').level).toBe('gap');
  });
});

describe('example, chronology, device opt-in storage, and UI journey', () => {
  const { state, errors } = loadExample(ws);

  it('loads the invented example cleanly with neutral wording and chronology', () => {
    expect(errors).toEqual([]);
    const out = run(state.records, ws.example.today);
    expect(out.length).toBeGreaterThan(0);
    for (const f of out) {
      expect(wordingProblem(`${f.text} ${(f.calculation || []).join(' ')}`)).toBeNull();
    }
    const { dated } = buildChronology(ws, state.records);
    expect(dated.some((e) => e.date === '2026-12-31')).toBe(true);
    expect(dated.some((e) => e.date === '2026-12-24')).toBe(true);
  });

  it('keeps saving off by default until opted in on the device', () => {
    const storeData = {};
    const store = {
      getItem: (k) => (k in storeData ? storeData[k] : null),
      setItem: (k, v) => { storeData[k] = String(v); },
      removeItem: (k) => { delete storeData[k]; },
    };
    expect(loadState(ws, store).saved).toBe(false);
    expect(saveState(ws, state, store)).toBe(true);
    expect(JSON.parse(store.getItem(storageKey(ws.slug))).records).toHaveLength(state.records.length);
  });

  describe('page UI', () => {
    let root;
    let host;
    afterEach(() => {
      if (root) act(() => root.unmount());
      if (host) host.remove();
      root = null;
      host = null;
    });

    it('renders routing, sections, private checklist on screen while suppressing private refs from packet, and validates forms', () => {
      host = document.createElement('div');
      document.body.appendChild(host);
      root = createRoot(host);
      const store = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

      act(() => {
        root.render(
          <MemoryRouter>
            <RecordWorkspace workspace={ws} storage={store} today={TODAY} />
          </MemoryRouter>,
        );
      });

      expect(host.querySelector('h1').textContent).toBe(ws.title);
      expect(host.querySelector('#rw-sec-projectVsGeneralRules').textContent).toContain('general housing entitlements');

      // Load invented example: private reference numbers visible in household's own list on page
      const tryBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Try it with an invented example');
      act(() => tryBtn.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      expect(host.textContent).toContain('PRIV-SURV-8841');
      expect(host.textContent).toContain('PRIV-DRAW-304');
      expect(host.textContent).toContain('Privacy-redacted Draft vs. Final comparison');

      // Open printable packet: private reference numbers and private notes are suppressed
      const packetBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Show printable packet');
      act(() => packetBtn.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      const packet = host.querySelector('#rw-packet').textContent;
      expect(packet).toContain('ANON-W14-0108');
      expect(packet).not.toContain('PRIV-SURV-8841');
      expect(packet).not.toContain('PRIV-DRAW-304');
      expect(packet).not.toContain('Blue folder on top shelf');

      // Test form validation alert on empty submission
      const addListBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add an anonymized list & draw record');
      act(() => addListBtn.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      const submitBtn = [...host.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.includes('Add anonymized list'));
      act(() => submitBtn.dispatchEvent(new MouseEvent('click', { bubbles: true })));
      expect(host.querySelector('[role="alert"]')).not.toBeNull();
    });
  });
});
