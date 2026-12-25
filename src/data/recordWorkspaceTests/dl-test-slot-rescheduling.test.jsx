// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import workspace, {
  APPOINTMENT_EVENTS,
  SOURCE_CHECKED_ON,
  SOURCE_FRESH_DAYS,
  analyseDrivingLicenceTest,
  appointmentDatePosition,
  canTransitionAppointmentStatus,
  routeDrivingLicenceAppointment,
  sourceFreshness,
} from '../recordWorkspaces/dl-test-slot-rescheduling.js';
import { RecordWorkspace } from '../../pages/RecordWorkspacePage.jsx';
import { buildPacket, buildRecord, findWorkspace, loadExample, validateWorkspace, wordingProblem } from '../../services/recordWorkspaceService.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function event(id, changes = {}) {
  const defaults = {
    journey: 'permanentTest', event: 'booked', eventOn: '2026-12-20', appointmentOn: '2027-01-08',
    vehicleClass: 'lmv', state: 'maharashtra', rto: 'Example RTO',
  };
  const fields = {};
  for (const [key, value] of Object.entries({ ...defaults, ...changes })) {
    fields[key] = value && typeof value === 'object' ? value : { raw: String(value) };
  }
  const { record, errors } = buildRecord(workspace, 'event', { fields, provenance: 'portal' });
  if (!record) throw new Error(JSON.stringify(errors));
  return { ...record, id };
}

const find = (records, suffix) => records.find((item) => item.id.endsWith(suffix));

describe('definition and source provenance', () => {
  it('is registered and passes the shared workspace contract', () => {
    expect(findWorkspace('dl-test-slot-rescheduling')).toBe(workspace);
    expect(validateWorkspace(workspace, { today: SOURCE_CHECKED_ON })).toEqual([]);
    expect(workspace.issue).toBe(3153);
    expect(workspace.sources.every((source) => source.checkedOn === SOURCE_CHECKED_ON)).toBe(true);
    expect(workspace.sources.every((source) => source.publishedOn === null && source.effectiveFrom === null && source.expiresOn === null)).toBe(true);
  });

  it('uses official HTTPS transport sources and identifies the FAQ mirror limitation', () => {
    expect(workspace.sources.map((source) => source.id)).toEqual(['sarathi', 'payments', 'appointmentfaq']);
    for (const source of workspace.sources) expect(source.url).toMatch(/^https:\/\/[^/]*(gov\.in|nic\.in)\//);
    expect(workspace.sources.find((source) => source.id === 'appointmentfaq').dateNote).toMatch(/staging mirror/);
    expect(workspace.reviewNote).toMatch(/does not collect a driving-licence number/);
  });

  it('has an invented example and plain, non-promissory findings', () => {
    const { state, errors } = loadExample(workspace);
    expect(errors).toEqual([]);
    const findings = analyseDrivingLicenceTest(state.records, { today: workspace.example.today });
    expect(findings.length).toBeGreaterThan(0);
    for (const finding of findings) expect(wordingProblem(finding.text)).toBeNull();
  });
});

describe('journey and issue routing', () => {
  it('distinguishes learner knowledge test from permanent skill test after state selection', () => {
    const learner = routeDrivingLicenceAppointment({ journey: 'learnerTest', issue: 'reschedule', stateReady: 'yes' });
    expect(learner.title).toMatch(/knowledge test/);
    expect(learner.text).toMatch(/State policy/);
    expect(learner.uncertain).toBe(false);

    const skill = routeDrivingLicenceAppointment({ journey: 'permanentTest', issue: 'reschedule', stateReady: 'yes', vehicleClass: 'lmv' });
    expect(skill.title).toMatch(/skill test/);
    expect(skill.reasons.join(' ')).toMatch(/vehicle class/);
    expect(skill.uncertain).toBe(false);
  });

  it('keeps renewal and endorsement routes separate and conditional', () => {
    expect(routeDrivingLicenceAppointment({ journey: 'renewal', issue: 'statusMismatch', stateReady: 'yes' }).text).toMatch(/renewal/);
    expect(routeDrivingLicenceAppointment({ journey: 'endorsement', issue: 'reschedule', stateReady: 'yes' }).text).toMatch(/additional class or endorsement/);
    expect(routeDrivingLicenceAppointment({ journey: 'renewal', issue: 'statusMismatch', stateReady: 'yes' }).uncertain).toBe(false);
  });

  it('leaves unknown State/RTO and class choices unresolved', () => {
    const unknown = routeDrivingLicenceAppointment({ journey: 'permanentTest', issue: 'reschedule', stateReady: 'unsure', vehicleClass: 'unsure' });
    expect(unknown.uncertain).toBe(true);
    expect(unknown.reasons.join(' ')).toMatch(/State\/RTO has not been confirmed/);
    expect(routeDrivingLicenceAppointment({ journey: 'unsure', issue: 'unsure', stateReady: 'unsure', vehicleClass: 'unsure' }).uncertain).toBe(true);
  });

  it('distinguishes failed learner test payment from a permanent skill-test result', () => {
    const learner = routeDrivingLicenceAppointment({ journey: 'learnerTest', issue: 'testFailed', stateReady: 'yes' });
    expect(learner.text).toMatch(/retest-fee option/);
    const skill = routeDrivingLicenceAppointment({ journey: 'permanentTest', issue: 'testFailed', stateReady: 'yes', vehicleClass: 'lmv' });
    expect(skill.text).toMatch(/Do not apply that learner-test instruction/);
  });
});

describe('payment status and fee source freshness', () => {
  it('covers pending, failed and confirmed payment states without repeating amounts', () => {
    const pending = analyseDrivingLicenceTest([event('p1', { event: 'paymentPending' })], { today: SOURCE_CHECKED_ON });
    expect(find(pending, '-payment').text).toMatch(/Verify Pay Status/);
    expect(find(pending, '-payment').text).toMatch(/before starting another payment/);

    const failed = analyseDrivingLicenceTest([event('p2', { event: 'paymentFailed' })], { today: SOURCE_CHECKED_ON });
    expect(find(failed, '-payment').text).toMatch(/does not establish any refund entitlement/);

    const confirmed = analyseDrivingLicenceTest([event('p3', { event: 'paymentConfirmed' })], { today: SOURCE_CHECKED_ON });
    expect(find(confirmed, '-payment').text).toMatch(/Keep the official receipt/);
    expect(JSON.stringify([pending, failed, confirmed])).not.toMatch(/₹\s?\d/);
  });

  it('marks source age at the freshness boundary and when the checked date is missing', () => {
    expect(sourceFreshness('2026-09-25', '2026-12-24')).toEqual({ status: 'fresh', ageDays: SOURCE_FRESH_DAYS });
    expect(sourceFreshness('2026-09-24', '2026-12-24').status).toBe('stale');
    expect(sourceFreshness('', '2026-12-24').status).toBe('unknown');
    expect(sourceFreshness('2026-12-25', '2026-12-24').status).toBe('invalid');
    expect(analyseDrivingLicenceTest([], { today: '2027-03-25' }).some((finding) => finding.id === 'sarathi-stale')).toBe(true);
  });
});

describe('appointment date boundaries and workflow transitions', () => {
  it('treats dates before, on and after the appointment day distinctly', () => {
    expect(appointmentDatePosition('2026-12-23', '2026-12-24')).toEqual({ status: 'past', days: 1 });
    expect(appointmentDatePosition('2026-12-24', '2026-12-24')).toEqual({ status: 'today', days: 0 });
    expect(appointmentDatePosition('2026-12-25', '2026-12-24')).toEqual({ status: 'future', days: 1 });
    expect(appointmentDatePosition('2026-02-30', '2026-12-24').status).toBe('unknown');
  });

  it('flags a passed booked appointment without deciding whether the person attended', () => {
    const findings = analyseDrivingLicenceTest([event('past', { eventOn: '2026-12-20', appointmentOn: '2026-12-23' })], { today: '2026-12-24' });
    expect(find(findings, '-appointment-date').text).toMatch(/does not determine the result/);
  });

  it('accepts common transitions and flags an inconsistent user-entered sequence', () => {
    expect(canTransitionAppointmentStatus(null, 'prepared')).toBe(true);
    expect(canTransitionAppointmentStatus('booked', 'missed')).toBe(true);
    expect(canTransitionAppointmentStatus('testFailed', 'retestReview')).toBe(true);
    expect(canTransitionAppointmentStatus('paymentFailed', 'paymentPending')).toBe(true);
    expect(canTransitionAppointmentStatus('testPassed', 'paymentFailed')).toBe(false);
    const findings = analyseDrivingLicenceTest([
      event('one', { event: 'testPassed', eventOn: '2026-12-20' }),
      event('two', { event: 'paymentFailed', eventOn: '2026-12-21' }),
    ], { today: '2026-12-24' });
    expect(find(findings, '-transition').text).toMatch(/cannot confirm what the RTO recorded/);
  });
});

describe('privacy, packet and accessible workspace', () => {
  it('does not define fields for licence/application identifiers, DOB, OTP or payment references', () => {
    const labels = workspace.recordTypes.flatMap((type) => type.fields.map((field) => field.label)).join(' | ').toLowerCase();
    expect(labels).not.toMatch(/licence number|application number|date of birth|otp|payment reference|credentials/);
    expect(workspace.recordTypes.flatMap((type) => type.fields).some((field) => field.kind === 'longtext')).toBe(false);
  });

  it('exports dates, broad statuses and source verification dates', () => {
    const { state } = loadExample(workspace);
    const packet = buildPacket(workspace, state, { today: SOURCE_CHECKED_ON });
    expect(packet).toContain('DRIVING-LICENCE TEST SLOT AND RTO PROCESS GUIDE');
    expect(packet).toContain('Test appointment booked');
    expect(packet).toContain('2026-12-24');
    expect(packet).toContain('https://sarathi.parivahan.gov.in/sarathiservice/');
    expect(packet).not.toMatch(/\b\d{12}\b|(?:DL|application)\s*(?:no|number)\s*:\s*\w+/i);
    expect(Object.values(APPOINTMENT_EVENTS)).toContain('Portal status mismatch');
  });

  let root;
  let host;
  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('renders keyboard-operable question choices and labelled status fields', () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    const storage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    act(() => root.render(<MemoryRouter><RecordWorkspace workspace={workspace} storage={storage} today={SOURCE_CHECKED_ON} /></MemoryRouter>));
    expect(host.querySelector('input[type="radio"][name="rw-q-journey"]')).not.toBeNull();
    const addStatus = [...host.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Add a status update');
    expect(addStatus).toBeDefined();
    act(() => addStatus.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(host.querySelector('label[for="rw-event-eventOn"]')?.textContent).toMatch(/Date you saw or recorded this status/);
    expect(host.querySelector('label[for="rw-event-state"]')?.textContent).toMatch(/State or Union Territory/);
    expect(host.querySelector('input[aria-label="State or Union Territory selected on Sarathi: what the document shows"]')).toBeNull();
  });
});
