import { describe, expect, it } from 'vitest';
import {
  STALE_AFTER_DAYS, createAction, findConflicts, isStale, moveAction, textProblem,
} from './recovery.js';

const facilities = [
  { id: 'n1', state: 'Sample State', district: 'North' },
  { id: 's1', state: 'Sample State', district: 'South' },
];
const staff = { id: 'staff-1', role: 'hospital', state: 'Sample State' };
const reviewer = { id: 'rev-1', role: 'reviewer', state: 'Sample State' };
const now = '2026-12-26T10:00:00Z';
const input = {
  facilityId: 'n1', state: 'Sample State', district: 'North',
  month: '2026-11', category: 'cleanliness', action: 'Add a second cleaning round',
};
const create = (list = [], extra = {}, actor = staff) =>
  createAction(list, { ...input, ...extra }, { actor, now, facilities });

const advance = (list, steps) => steps.reduce((current, [to, actor]) => {
  const result = moveAction(current, current[0].id, to, { actor, now, note: 'done as recorded' });
  expect(result.errors).toBeUndefined();
  return result.actions;
}, list);
const toDone = () => advance(create().actions, [['acknowledged', staff], ['planned', staff], ['done', staff]]);

describe('creating an action', () => {
  it('starts as reported with one history entry', () => {
    const { actions } = create();
    expect(actions[0].status).toBe('reported');
    expect(actions[0].history).toEqual([{ at: now, actor: 'staff-1', from: null, to: 'reported', note: '' }]);
  });

  it('rejects a duplicate that is still open, whatever the spacing or case', () => {
    const { actions } = create();
    expect(create(actions, { action: '  add a SECOND cleaning   round ' }).errors[0]).toMatch(/already recorded/);
    expect(create(actions, { month: '2026-10' }).errors).toBeUndefined();
  });

  it('keeps jurisdictions apart', () => {
    expect(create([], { district: 'South' }).errors[0]).toMatch(/does not belong/);
    expect(create([], {}, { ...staff, state: 'Other State' }).errors[0]).toMatch(/another state/);
  });

  it('lets only hospital staff record one', () => {
    expect(create([], {}, reviewer).errors[0]).toMatch(/hospital staff/);
  });

  it('rejects empty text, unknown values and identity details', () => {
    for (const bad of [
      { action: '   ' }, { action: 'x'.repeat(301) }, { category: 'other' }, { month: '2026-1' },
      { action: 'Call 9876543210' }, { action: 'Mail a@b.in' }, { action: 'ID 1234 5678 9012' },
      { action: 'PAN ABCDE1234F' },
    ]) {
      expect(create([], bad).errors, JSON.stringify(bad)).toBeDefined();
    }
    expect(textProblem('Repair 2 lifts on floor 3 by 2026-12-30')).toBeNull();
  });
});

describe('workflow', () => {
  it('runs from reported to verified and keeps every step', () => {
    const actions = advance(toDone(), [['verified', reviewer]]);
    expect(actions[0].status).toBe('verified');
    expect(actions[0].history.map((h) => h.to)).toEqual(['reported', 'acknowledged', 'planned', 'done', 'verified']);
  });

  it('does not change the list it was given', () => {
    const { actions } = create();
    moveAction(actions, actions[0].id, 'acknowledged', { actor: staff, now });
    expect(actions[0].status).toBe('reported');
    expect(actions[0].history).toHaveLength(1);
  });

  it('refuses skipped steps, wrong roles and missing notes', () => {
    const { actions } = create();
    const move = (to, actor, note = 'x') => moveAction(actions, actions[0].id, to, { actor, now, note });
    expect(move('done', staff).errors[0]).toMatch(/cannot move/);
    expect(move('acknowledged', reviewer).errors[0]).toMatch(/hospital staff/);
    const acknowledged = advance(actions, [['acknowledged', staff]]);
    expect(moveAction(acknowledged, acknowledged[0].id, 'planned', { actor: staff, now, note: ' ' }).errors[0]).toMatch(/note/i);
    expect(moveAction(actions, 'missing', 'acknowledged', { actor: staff, now }).errors[0]).toMatch(/not found/);
  });

  it('needs a reviewer who is not the person who did the work', () => {
    const done = toDone();
    const self = { ...staff, role: 'reviewer' };
    expect(moveAction(done, done[0].id, 'verified', { actor: self, now, note: 'ok' }).errors[0]).toMatch(/someone else/i);
    const elsewhere = { ...reviewer, state: 'Other State' };
    expect(moveAction(done, done[0].id, 'verified', { actor: elsewhere, now, note: 'ok' }).errors[0]).toMatch(/another state/);
  });

  it('lets the reviewer send work back, and treats verified as final', () => {
    expect(advance(toDone(), [['planned', reviewer]])[0].status).toBe('planned');
    const verified = advance(toDone(), [['verified', reviewer]]);
    expect(moveAction(verified, verified[0].id, 'planned', { actor: reviewer, now, note: 'x' }).errors[0]).toMatch(/cannot move/);
  });
});

describe('stale and conflicting records', () => {
  const day = (n) => new Date(Date.parse(now) + n * 86400000).toISOString();

  it('marks an open action stale after the limit, never a verified one', () => {
    const [action] = create().actions;
    expect(isStale(action, day(STALE_AFTER_DAYS))).toBe(false);
    expect(isStale(action, day(STALE_AFTER_DAYS + 1))).toBe(true);
    expect(isStale({ ...action, status: 'verified' }, day(400))).toBe(false);
  });

  it('flags records about the same problem that disagree on status', () => {
    const [a] = create().actions;
    const conflicting = [a, { ...a, id: 'b', status: 'verified' }, { ...a, id: 'c', month: '2026-10' }];
    expect([...findConflicts(conflicting)].sort()).toEqual([a.id, 'b'].sort());
    expect(findConflicts([a, { ...a, id: 'b' }]).size).toBe(0);
  });
});

describe('harder cases', () => {
  it('does not accept a verified action again, which would look like a conflict', () => {
    const verified = advance(toDone(), [['verified', reviewer]]);
    expect(create(verified).errors[0]).toMatch(/already recorded/);
    expect(create(verified, { month: '2026-12' }).errors).toBeUndefined();
  });

  it('catches phone numbers however they are spaced, but not dates', () => {
    for (const text of ['Call 98765 43210', 'Call +91 98765-43210', 'Ring 0674 239 0000']) {
      expect(textProblem(text), text).toMatch(/phone numbers/);
    }
    expect(textProblem('Closed 2026-12-20 - 2026-12-30 for repair')).toBeNull();
  });

  it('rejects a feedback month in the future', () => {
    expect(create([], { month: '2027-01' }).errors[0]).toMatch(/future/);
  });

  it('never reuses an id when the loaded records have gaps', () => {
    const [first] = create().actions;
    const { action } = create([{ ...first, id: 'R-007', month: '2026-10' }]);
    expect(action.id).toBe('R-008');
  });

  it('lets a reviewer close one of two records of the same action', () => {
    const [a] = create().actions;
    const actions = [a, { ...a, id: 'R-002', status: 'planned' }];
    expect(findConflicts(actions).size).toBe(2);
    const close = (list, id, actor = reviewer, note = 'same work as the other one') =>
      moveAction(list, id, 'duplicate', { actor, now, note });
    expect(close(actions, a.id, staff).errors[0]).toMatch(/reviewer/);
    expect(close(actions, a.id, reviewer, '').errors[0]).toMatch(/note/i);
    const closed = close(actions, a.id).actions;
    expect(closed[0].status).toBe('duplicate');
    expect(closed[0].history.at(-1).from).toBe('reported');
    expect(findConflicts(closed).size).toBe(0);
    expect(isStale(closed[0], '2027-06-01T00:00:00Z')).toBe(false);
    expect(close(closed, 'R-002').errors[0]).toMatch(/no other record/i);
    expect(create(closed).errors[0]).toMatch(/already recorded \(R-002\)/);
  });
});
