import { describe, expect, it } from 'vitest';
import {
  addEvent,
  checklist,
  createCase,
  dependencies,
  detectSensitiveInput,
  exportChecklistText,
  followUp,
  progress,
  removeEvent,
  removeNote,
  searchWorkspace,
  setCustomRules,
  stageOverview,
  status,
  summary,
  switchArea,
  toggleCheck,
  toggleFlagSource,
  withNote,
} from './case.js';

describe('socialPensionDelay workflow, privacy, and exports', () => {
  const TODAY = '2026-12-26';

  it('requires a known jurisdiction key on createCase', () => {
    expect(() => createCase('invalid')).toThrow(/Choose a scheme/i);
    const created = createCase('delhi');
    expect(created.area).toBe('delhi');
    expect(created.history).toEqual([]);
    expect(created.notes).toEqual([]);
  });

  it('enforces valid multi-department workflow transitions, handoffs, notices, acknowledgements, and closure', () => {
    let c = createCase('delhi');

    // Outbound request -> linked receipt
    c = addEvent(c, { type: 'request', step: 'application', date: '2026-12-01', office: 'Application counter' }, TODAY);
    expect(progress(c, 'application').pending).toHaveLength(1);
    expect(progress(c, 'application').available).toContain('receipt');

    // Handoff to same office is rejected
    expect(() =>
      addEvent(
        c,
        { type: 'handoff', step: 'application', date: '2026-12-02', office: 'Application counter', destination: 'Application counter' },
        TODAY
      )
    ).toThrow(/different receiving office/i);

    c = addEvent(
      c,
      { type: 'receipt', step: 'application', date: '2026-12-02', office: 'Application counter', link: 'E1' },
      TODAY
    );
    expect(progress(c, 'application').pending).toHaveLength(0);

    // Verification notice blocks closure until resolved
    c = addEvent(
      c,
      {
        type: 'notice',
        step: 'verification',
        date: '2026-12-05',
        office: 'District welfare office',
        requirement: 'Residence evidence',
      },
      TODAY
    );
    expect(progress(c, 'verification').notices).toHaveLength(1);
    expect(progress(c, 'verification').available).not.toContain('close');
    expect(() =>
      addEvent(c, { type: 'close', step: 'verification', date: '2026-12-06', office: 'District welfare office' }, TODAY)
    ).toThrow(/Resolve open notices/i);

    // Cannot remove E3 while nothing links to it yet, then add correction & cleared and verify link protection
    c = addEvent(
      c,
      {
        type: 'correction',
        step: 'verification',
        date: '2026-12-07',
        office: 'District welfare office',
        link: 'E3',
      },
      TODAY
    );
    expect(() => removeEvent(c, 'E3')).toThrow(/linked acknowledgement or clarification/i);

    c = addEvent(
      c,
      {
        type: 'cleared',
        step: 'verification',
        date: '2026-12-10',
        office: 'District welfare office',
        link: 'E3',
      },
      TODAY
    );
    expect(progress(c, 'verification').notices).toHaveLength(0);
    expect(progress(c, 'verification').available).toContain('close');

    c = addEvent(c, { type: 'close', step: 'verification', date: '2026-12-11', office: 'District welfare office' }, TODAY);
    expect(progress(c, 'verification').closed).toBe(true);
    expect(progress(c, 'verification').available).toEqual(['reopen']);

    // Reopen works
    c = addEvent(c, { type: 'reopen', step: 'verification', date: '2026-12-12', office: 'District welfare office' }, TODAY);
    expect(progress(c, 'verification').closed).toBe(false);
  });

  it('rejects future dates, out-of-order dates in a step, and duplicate consecutive events', () => {
    let c = createCase('rural');
    expect(() =>
      addEvent(c, { type: 'request', step: 'application', date: '2026-12-27', office: 'Local body' }, TODAY)
    ).toThrow(/real date up to today/i);

    c = addEvent(c, { type: 'request', step: 'application', date: '2026-12-10', office: 'Local body' }, TODAY);
    expect(() =>
      addEvent(c, { type: 'reply', step: 'application', date: '2026-12-05', office: 'Local body' }, TODAY)
    ).toThrow(/in time order/i);

    expect(() =>
      addEvent(c, { type: 'request', step: 'application', date: '2026-12-10', office: 'Local body' }, TODAY)
    ).toThrow(/already recorded/i);
  });

  it('surfaces upstream dependencies and follow-up drafts accurately', () => {
    let c = createCase('delhi');
    c = addEvent(
      c,
      {
        type: 'notice',
        step: 'verification',
        date: '2026-12-12',
        office: 'District welfare office',
        requirement: 'Enquiry report',
      },
      TODAY
    );
    expect(dependencies(c, 'decision')).toEqual(['Application · no entry', 'Verification · Enquiry report']);
    expect(followUp(c, 'verification')).toContain('enquiry report (notice dated 2026-12-12)');
    expect(status(c, 'verification', TODAY)).toContain('14 day(s) since last entry');

    const graph = stageOverview(c, TODAY);
    const decisionStage = graph.find((s) => s.key === 'decision');
    expect(decisionStage.upstreamDependencies.map((d) => d.state)).toEqual(['pending', 'notice']);
  });

  it('blocks credentials, OTPs, Aadhaar, PAN, phones, emails, URLs, digits, and HTML in privacy-safe inputs', () => {
    const c = createCase('delhi');
    const unsafeSamples = [
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'Call 9876543210',
      'Mail test@example.org',
      'Shared otp for login',
      'Entered pin password passcode token',
      'Biometric scan stored',
      'Account number pending',
      'See https://example.org',
      'Counter 2 open',
      '<script>alert(1)</script>',
    ];

    for (const sample of unsafeSamples) {
      expect(() => withNote(c, { kind: 'Personal note', text: sample }, TODAY)).toThrow(/brief reminder without numbers/i);
      expect(detectSensitiveInput(sample, { strictNoDigits: true }).blocked).toBe(true);
    }

    let updated = withNote(c, { kind: 'Personal note', text: 'Ask district welfare office about enquiry report' }, TODAY);
    updated = withNote(updated, { kind: 'Community observation', text: 'Neighbours mentioned counter opens Tuesday mornings' }, TODAY);
    expect(updated.notes).toHaveLength(2);
    expect(updated.notes[0].kind).toBe('Personal note');
    expect(updated.notes[1].kind).toBe('Community observation');

    updated = removeNote(updated, 0);
    expect(updated.notes).toHaveLength(1);
    expect(updated.notes[0].kind).toBe('Community observation');
  });

  it('distinguishes official references, user logs, personal notes, community observations, and escalation paths in exports', () => {
    let c = createCase('urban');
    c = addEvent(c, { type: 'request', step: 'application', date: '2026-12-10', office: 'Local body' }, TODAY);
    c = withNote(c, { kind: 'Personal note', text: 'Keep dated counter slip safely' }, TODAY);
    c = withNote(c, { kind: 'Community observation', text: 'Residents saw notice board updated weekly' }, TODAY);
    c = toggleFlagSource(c, 'sevana', 'Portal timed out during check', TODAY);
    const items = checklist(c, 'application');
    c = toggleCheck(c, items[0]);

    const brief = summary(c, 'application', TODAY);
    expect(brief).toContain('Final decisions remain with the competent public authority');
    expect(brief).toContain('[x] ' + items[0]);
    expect(brief).toContain('User-reported events · unverified');
    expect(brief).toContain('Personal notes · unverified');
    expect(brief).toContain('Community observations · unverified (not official findings)');
    expect(brief).toContain('Source correction / unavailability flags (user-reported)');
    expect(brief).toContain('Marked unavailable or disputed by you.');
    expect(brief).toContain('District Collector appeal route');

    const checklistExport = exportChecklistText(c, 'application', TODAY);
    expect(checklistExport).toContain('[x] ' + items[0]);
    expect(checklistExport).toContain('Final decisions remain with the competent public authority');

    // Other jurisdiction never invents an escalation route
    const otherCase = createCase('other');
    const otherBrief = summary(otherCase, 'application', TODAY);
    expect(otherBrief).toContain('Escalation: No verified route preloaded');
  });

  it('supports search across stages, actors, documents, sources, history, and notes and safe removal', () => {
    let c = createCase('delhi');
    c = addEvent(c, { type: 'request', step: 'application', date: '2026-12-10', office: 'Application counter' }, TODAY);
    c = withNote(c, { kind: 'Personal note', text: 'Bring residence record' }, TODAY);

    const hit = searchWorkspace('residence', c, TODAY);
    expect(hit.totalMatches).toBeGreaterThan(0);
    expect(hit.matchedDocuments).toContain('Residence evidence');
    expect(hit.matchedNotes).toHaveLength(1);

    const miss = searchWorkspace('zzzz-no-match', c, TODAY);
    expect(miss.totalMatches).toBe(0);

    c = setCustomRules(c, { label: 'Custom District Rule', staleAfterDays: 45 }, TODAY);
    expect(c.customRules.label).toBe('Custom District Rule');

    c = switchArea(c, 'rural');
    expect(c.area).toBe('rural');
    expect(c.customRules).toBeNull();
  });
});
