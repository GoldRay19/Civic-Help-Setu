import { describe, it, expect, beforeEach } from 'vitest';
import {
  ALLOWED_OFFICIAL_HOSTS,
  RECORD_KINDS,
  SUPPORTED_STATE_IDS,
  VERIFICATION_STATUSES,
  validateNavigatorInput,
} from './schema.js';
import {
  CONFIRMED_SERVICES,
  DOCUMENT_GUIDANCE,
  STATE_PROFILES,
  UNVERIFIED_SUBMISSIONS,
} from './catalog.js';
import {
  detectRiskyContent,
  escapeCsvCell,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  stripDisallowedKeys,
  toPublicServiceRecord,
} from './privacy.js';
import {
  buildConfirmedServicesCsv,
  buildPrivatePlanExport,
  evaluateFreshness,
  resolveNavigationPlan,
  screenUnverifiedSubmission,
} from './engine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

beforeEach(() => {
  clearNavigatorState();
});

describe('schema, catalog & verified/unverified separation', () => {
  it('validates supported states and sanitizes district hints', () => {
    const bad = validateNavigatorInput({ stateId: 'mars', districtHint: 'a'.repeat(80) });
    expect(bad.valid).toBe(false);
    expect(bad.fieldErrors.stateId).toBeDefined();
    expect(bad.fieldErrors.districtHint).toBeDefined();

    const good = validateNavigatorInput(
      {
        stateId: 'delhi',
        districtHint: '<b>New Delhi</b>',
        establishmentSphere: 'state_sphere',
        disruptionType: 'sudden_closure',
        docAvailability: 'lost_damaged',
      },
      { sanitizeText: redactSensitiveText },
    );
    expect(good.valid).toBe(true);
    expect(good.normalized.stateId).toBe('delhi');
    expect(good.normalized.districtHint).toBe('New Delhi');
  });

  it('keeps every CONFIRMED_SERVICES entry strictly reachable, allowlisted HTTPS, and separate from UNVERIFIED_SUBMISSIONS', () => {
    const stateSet = new Set(['all', ...SUPPORTED_STATE_IDS]);
    for (const svc of CONFIRMED_SERVICES) {
      expect(svc.recordKind).toBe(RECORD_KINDS.CONFIRMED_OFFICIAL);
      expect(stateSet.has(svc.stateId)).toBe(true);
      if (svc.url) {
        const safe = safeOfficialHttpsUrl(svc.url);
        expect(safe).toMatch(/^https:\/\//);
        expect(ALLOWED_OFFICIAL_HOSTS).toContain(new URL(safe).hostname);
      }
    }

    for (const profile of STATE_PROFILES) {
      expect(SUPPORTED_STATE_IDS).toContain(profile.id);
      if (profile.labourUrl) {
        expect(safeOfficialHttpsUrl(profile.labourUrl)).toMatch(/^https:\/\//);
      }
      if (profile.shelterUrl) {
        expect(safeOfficialHttpsUrl(profile.shelterUrl)).toMatch(/^https:\/\//);
      }
    }

    for (const item of UNVERIFIED_SUBMISSIONS) {
      expect(item.recordKind).toBe(RECORD_KINDS.UNVERIFIED_SUBMISSION);
      expect(item.url).toBe('');
      expect(item.verificationStatus).not.toBe(VERIFICATION_STATUSES.CONFIRMED);
      expect(item.isIllustrativeExample).toBe(true);
    }
  });

  it('provides document alternatives for all 5 core support pathways', () => {
    const categories = new Set(DOCUMENT_GUIDANCE.map((d) => d.category));
    expect(categories).toEqual(
      new Set(['shelter', 'wage_grievance', 'legal_aid', 'transport', 'food_relief']),
    );
    for (const g of DOCUMENT_GUIDANCE) {
      expect(g.helpfulDocs.length).toBeGreaterThan(0);
      expect(g.alternativesWhenUnavailable.length).toBeGreaterThan(0);
    }
  });
});

describe('privacy, anti-worker-list & URL allowlist protections', () => {
  it('blocks non-official, plain HTTP, javascript:, and query-leaking URLs', () => {
    expect(safeOfficialHttpsUrl('http://labour.gov.in/')).toBe('');
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialHttpsUrl('https://evil.example.com/fake-train')).toBe('');
    expect(safeOfficialHttpsUrl('https://labour.gov.in/notice?token=abc#top')).toBe(
      'https://labour.gov.in/notice',
    );
  });

  it('strips disallowed identity, immigration, upload, and worker-list keys recursively', () => {
    const cleaned = stripDisallowedKeys({
      stateId: 'bihar',
      aadhaarNumber: '1234 5678 9012',
      visaStatus: 'undocumented',
      workerList: ['Person A', 'Person B'],
      nested: {
        file: 'scan.pdf',
        otp: '123456',
        keep: true,
      },
    });
    expect(cleaned).toEqual({
      stateId: 'bihar',
      nested: { keep: true },
    });
  });

  it('redacts identity documents, immigration info, phone, OTP, and labeled names', () => {
    const raw =
      'Name: Test Person Aadhaar 2345 6789 0123 phone 9876543210 OTP 445566 visa AB1234567';
    const redacted = redactSensitiveText(raw);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('445566');
    expect(redacted).not.toContain('AB1234567');
    expect(redacted).not.toContain('Test Person');

    const risk = detectRiskyContent(
      'Worker list:\n1. Ramesh Kumar, Bihar\n2. Suresh Yadav, UP\nPay processing fee via UPI test@upi',
    );
    expect(risk.hasWorkerListPattern).toBe(true);
    expect(risk.hasPaymentOrOtpDemand).toBe(true);
  });

  it('prevents unverified or private records from masquerading as confirmed public services', () => {
    expect(
      toPublicServiceRecord({ isPublicView: false, title: 'Private draft' }),
    ).toBeNull();

    const downgraded = toPublicServiceRecord({
      recordKind: RECORD_KINDS.UNVERIFIED_SUBMISSION,
      verificationStatus: VERIFICATION_STATUSES.CONFIRMED,
      title: 'Unverified bus message',
      url: 'https://labour.gov.in/',
    });
    expect(downgraded.verificationStatus).toBe(VERIFICATION_STATUSES.UNVERIFIED);
    expect(downgraded.url).toBe('');

    const blockedList = toPublicServiceRecord({
      recordKind: RECORD_KINDS.UNVERIFIED_SUBMISSION,
      title: 'Worker list of stranded migrants',
      summary: '1. Worker One\n2. Worker Two',
    });
    expect(blockedList).toBeNull();
  });

  it('neutralizes CSV formula injection including leading whitespace (CWE-1236)', () => {
    expect(escapeCsvCell('=cmd|"/C calc"!A0')).toBe('"\'=cmd|""/C calc""!A0"');
    expect(escapeCsvCell('  +1+1')).toBe('"\'  +1+1"');
    expect(escapeCsvCell('Safe text')).toBe('"Safe text"');
  });
});

describe('engine routing, freshness, screener & exports', () => {
  it('flags stale UP labour source and routes central vs state sphere correctly', () => {
    const upPlan = resolveNavigationPlan({
      stateId: 'uttar_pradesh',
      establishmentSphere: 'central_sphere',
      immediateDanger: true,
      docAvailability: 'withheld_by_employer',
      districtHint: 'Lucknow',
    });
    const upLabour = upPlan.allConfirmedServices.find(
      (s) => s.id === 'conf-state-labour-uttar_pradesh',
    );
    expect(upLabour.freshness.status).toBe(VERIFICATION_STATUSES.STALE);
    expect(upPlan.wageRouting.primaryChannel).toContain('SAMADHAN');
    expect(upPlan.priorityActions.some((a) => a.helpline === '112')).toBe(true);
    expect(upPlan.priorityActions.some((a) => a.helpline === '15100')).toBe(true);

    const mhPlan = resolveNavigationPlan({
      stateId: 'maharashtra',
      establishmentSphere: 'state_sphere',
      districtHint: 'Pune',
    });
    expect(mhPlan.wageRouting.primaryChannel).toContain('Assistant Commissioner of Labour');
    expect(mhPlan.districtLabel).toContain('Pune');
  });

  it('evaluates aging/fresh/stale/unverified statuses accurately', () => {
    expect(
      evaluateFreshness(
        { recordKind: RECORD_KINDS.CONFIRMED_OFFICIAL, verificationStatus: 'confirmed', lastVerifiedDate: '2026-12-20' },
        '2026-12-30',
      ).status,
    ).toBe('confirmed');
    expect(
      evaluateFreshness(
        { recordKind: RECORD_KINDS.CONFIRMED_OFFICIAL, verificationStatus: 'confirmed', lastVerifiedDate: '2026-09-01' },
        '2026-12-30',
      ).status,
    ).toBe('aging');
    expect(
      evaluateFreshness(
        { recordKind: RECORD_KINDS.CONFIRMED_OFFICIAL, verificationStatus: 'confirmed', lastVerifiedDate: '2026-01-01' },
        '2026-12-30',
      ).status,
    ).toBe('stale');
    expect(
      evaluateFreshness(
        { recordKind: RECORD_KINDS.UNVERIFIED_SUBMISSION, verificationStatus: 'disputed' },
        '2026-12-30',
      ).status,
    ).toBe('disputed');
  });

  it('screens unverified rumours privately and never marks them published/confirmed', () => {
    const res = screenUnverifiedSubmission(
      'Send Aadhaar 2345 6789 0123 and advance money via UPI agent@upi for special train',
      { category: 'transport', claimedSourceUrl: 'https://fake-rail.example.com/book' },
    );
    expect(res.isPublicView).toBe(false);
    expect(res.recordKind).toBe(RECORD_KINDS.UNVERIFIED_SUBMISSION);
    expect(res.verificationStatus).toBe(VERIFICATION_STATUSES.DISPUTED);
    expect(res.assessment).toBe('high_risk_do_not_publish');
    expect(res.urlCheck.isAllowlistedOfficial).toBe(false);
    expect(res.redactedExcerpt).not.toContain('2345 6789 0123');
    expect(res.redactedExcerpt).not.toContain('agent@upi');
  });

  it('exports private TXT/JSON with isPublicView:false and CSV containing ONLY confirmed services', () => {
    const plan = resolveNavigationPlan({ stateId: 'delhi' });
    const { payload, text } = buildPrivatePlanExport(plan, 'Call 9876543210 about dues');
    expect(payload.isPublicView).toBe(false);
    expect(payload.privateNotesRedacted).not.toContain('9876543210');
    expect(text).toContain('Unverified submissions excluded');

    const csv = buildConfirmedServicesCsv([
      ...plan.allConfirmedServices,
      ...plan.allUnverifiedSubmissions,
    ]);
    expect(csv).toContain('conf-erss-112');
    expect(csv).not.toContain('unv-transport-bus');
    expect(csv).not.toContain('unv-transport-scam');
  });

  it('keeps storage memory-only by default and excludes notes even when opted in', () => {
    const resNoConsent = saveNavigatorState(
      { stateId: 'odisha', districtHint: 'Cuttack', privateNotes: 'secret' },
      { consent: false },
    );
    expect(resNoConsent.saved).toBe(false);

    const resConsent = saveNavigatorState(
      { stateId: 'odisha', districtHint: 'Cuttack', privateNotes: 'secret', aadhaarNumber: '123412341234' },
      { consent: true },
    );
    expect(resConsent.saved).toBe(true);
    const loaded = loadNavigatorState();
    expect(loaded.state.stateId).toBe('odisha');
    expect(loaded.state.privateNotes).toBeUndefined();
    expect(loaded.state.aadhaarNumber).toBeUndefined();
  });
});
