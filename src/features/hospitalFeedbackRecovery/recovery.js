/**
 * Service recovery actions: who did what, who checked it, and what is stale
 * or contradictory. Every function returns new data and leaves its input alone.
 */
import { sanitizeGrievanceStatement } from '../../services/publicHospitalGrievanceNavigatorService.js';
import { CATEGORIES, MONTH_PATTERN } from './trends.js';

export const STATUSES = Object.freeze({
  reported: 'Reported',
  acknowledged: 'Acknowledged',
  planned: 'Action planned',
  done: 'Done, waiting for review',
  verified: 'Verified by reviewer',
  duplicate: 'Closed as duplicate',
});

export const TRANSITIONS = Object.freeze({
  reported: [{ to: 'acknowledged', role: 'hospital', label: 'Acknowledge' }],
  acknowledged: [{ to: 'planned', role: 'hospital', label: 'Plan action', needsNote: true }],
  planned: [{ to: 'done', role: 'hospital', label: 'Mark done', needsNote: true }],
  done: [
    { to: 'verified', role: 'reviewer', label: 'Verify', needsNote: true },
    { to: 'planned', role: 'reviewer', label: 'Send back', needsNote: true },
  ],
  verified: [],
  duplicate: [],
});

// Open to a reviewer only while another live record describes the same action.
export const CLOSE_DUPLICATE = Object.freeze({
  to: 'duplicate', role: 'reviewer', label: 'Close as duplicate', needsNote: true,
});

// This page's own rule for drawing attention, not an official time limit.
export const STALE_AFTER_DAYS = 30;
const MAX_TEXT = 300;
const ROLE_NAMES = { hospital: 'hospital staff', reviewer: 'a reviewer' };

export function textProblem(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Write a short description.';
  if (text.length > MAX_TEXT) return `Keep it under ${MAX_TEXT} characters.`;
  // Join spaced or hyphenated digits so "98765 43210" is seen as one number. Dates are left out.
  const digits = text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, 'date').replace(/(?<=\d)[\s().+-]+(?=\d)/g, '');
  const hasIdentifier = sanitizeGrievanceStatement(text) !== text
    || /(?<!\d)(?:(?:91|0)?[6-9]\d{9}|0\d{10})(?!\d)/.test(digits)
    || /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text);
  return hasIdentifier ? 'Remove phone numbers, email addresses and identity numbers.' : null;
}

const normalise = (text) => String(text).trim().replace(/\s+/g, ' ').toLowerCase();
const subject = (a) => [a.facilityId, a.month, a.category].join('|');
const sameWork = (a, b) => subject(a) === subject(b) && normalise(a.action) === normalise(b.action);
const isLive = (a) => a.status !== 'duplicate';

export const hasTwin = (actions, action) => isLive(action)
  && actions.some((other) => other.id !== action.id && isLive(other) && sameWork(other, action));

export function createAction(actions, input, { actor, now, facilities }) {
  const fail = (message) => ({ errors: [message] });
  if (actor.role !== 'hospital') return fail('Only hospital staff can record an action.');
  const facility = facilities.find((f) => f.id === input.facilityId);
  if (!facility || facility.state !== input.state || facility.district !== input.district) {
    return fail('That facility does not belong to the chosen state and district.');
  }
  if (facility.state !== actor.state) return fail('This facility is in another state.');
  if (!Object.hasOwn(CATEGORIES, input.category)) return fail('Choose a category.');
  if (!MONTH_PATTERN.test(input.month)) return fail('Choose a month.');
  if (input.month > now.slice(0, 7)) return fail('The feedback month cannot be in the future.');
  const problem = textProblem(input.action);
  if (problem) return fail(problem);
  const duplicate = actions.find((a) => isLive(a) && sameWork(a, input));
  if (duplicate) return fail(`This action is already recorded (${duplicate.id}).`);

  const highest = Math.max(0, ...actions.map((a) => Number(a.id.replace(/\D/g, '')) || 0));
  const action = {
    id: `R-${String(highest + 1).padStart(3, '0')}`,
    facilityId: facility.id,
    state: facility.state,
    district: facility.district,
    month: input.month,
    category: input.category,
    action: input.action.trim(),
    status: 'reported',
    updatedAt: now,
    history: [{ at: now, actor: actor.id, from: null, to: 'reported', note: '' }],
  };
  return { actions: [...actions, action], action };
}

export function moveAction(actions, id, to, { actor, now, note = '' }) {
  const fail = (message) => ({ errors: [message] });
  const action = actions.find((a) => a.id === id);
  if (!action) return fail('Action not found.');
  if (action.state !== actor.state) return fail('This action is in another state.');
  const closing = to === CLOSE_DUPLICATE.to;
  const step = closing ? CLOSE_DUPLICATE : TRANSITIONS[action.status].find((t) => t.to === to);
  if (!step) return fail(`An action cannot move from ${action.status} to ${to}.`);
  if (step.role !== actor.role) return fail(`Only ${ROLE_NAMES[step.role]} can do this.`);
  if (closing && !hasTwin(actions, action)) return fail('No other record describes the same action.');
  if (step.needsNote) {
    const problem = textProblem(note);
    if (problem) return fail(`Note: ${problem}`);
  }
  if (step.role === 'reviewer' && action.history.some((h) => h.to === 'done' && h.actor === actor.id)) {
    return fail('Someone else has to review work you marked done.');
  }
  const updated = {
    ...action,
    status: to,
    updatedAt: now,
    history: [...action.history, { at: now, actor: actor.id, from: action.status, to, note: note.trim() }],
  };
  return { actions: actions.map((a) => (a.id === id ? updated : a)) };
}

export function isStale(action, now) {
  if (action.status === 'verified' || !isLive(action)) return false;
  return Date.parse(now) - Date.parse(action.updatedAt) > STALE_AFTER_DAYS * 86400000;
}

// Records about the same facility, month, category and action that disagree on status.
export function findConflicts(actions) {
  const groups = new Map();
  actions.filter(isLive).forEach((a) => {
    const key = `${subject(a)}|${normalise(a.action)}`;
    groups.set(key, [...(groups.get(key) || []), a]);
  });
  return new Set([...groups.values()]
    .filter((group) => new Set(group.map((a) => a.status)).size > 1)
    .flatMap((group) => group.map((a) => a.id)));
}
