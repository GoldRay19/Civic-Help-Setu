// Driving-licence test slot and RTO process guide (#3153).
// The portal service list and local rules differ by State/RTO. This workspace
// gives preparation steps and records user-entered milestones without deciding
// what a licensing authority will accept or charging a fee.
import { daysBetween, isIsoDay, val } from '../../services/recordWorkspaceService.js';

export const SOURCE_CHECKED_ON = '2026-12-24';
export const SOURCE_FRESH_DAYS = 90;

export const JOURNEYS = Object.freeze({
  learnerTest: 'Learner licence knowledge test',
  permanentTest: 'Permanent driving-licence skill test',
  renewal: 'Driving-licence renewal',
  endorsement: 'Add a vehicle class or endorsement',
});

export const APPOINTMENT_EVENTS = Object.freeze({
  prepared: 'Preparation started',
  paymentPending: 'Payment status pending',
  paymentFailed: 'Payment marked failed',
  paymentConfirmed: 'Payment confirmed in portal',
  booked: 'Test appointment booked',
  rescheduleNeeded: 'Rescheduling or rebooking needed',
  cancelled: 'Appointment cancelled',
  missed: 'Appointment date missed',
  testFailed: 'Test marked failed',
  retestReview: 'Retest route needs checking',
  testPassed: 'Test marked passed',
  rtoConfirmed: 'RTO or portal confirmed next step',
  statusMismatch: 'Portal status mismatch',
  other: 'Other user-entered update',
});

const FLOW_TRANSITIONS = Object.freeze({
  prepared: ['paymentPending', 'booked', 'statusMismatch', 'other'],
  paymentPending: ['paymentPending', 'paymentFailed', 'paymentConfirmed', 'statusMismatch', 'other'],
  paymentFailed: ['paymentPending', 'paymentConfirmed', 'statusMismatch', 'other'],
  paymentConfirmed: ['prepared', 'booked', 'statusMismatch', 'other'],
  booked: ['rescheduleNeeded', 'cancelled', 'missed', 'testFailed', 'testPassed', 'statusMismatch', 'other'],
  rescheduleNeeded: ['booked', 'cancelled', 'statusMismatch', 'other'],
  cancelled: ['prepared', 'booked', 'statusMismatch', 'other'],
  missed: ['prepared', 'booked', 'rescheduleNeeded', 'statusMismatch', 'other'],
  testFailed: ['retestReview', 'statusMismatch', 'other'],
  retestReview: ['paymentPending', 'booked', 'rtoConfirmed', 'statusMismatch', 'other'],
  testPassed: ['rtoConfirmed', 'statusMismatch', 'other'],
  rtoConfirmed: ['prepared', 'other'],
  statusMismatch: ['prepared', 'paymentPending', 'paymentConfirmed', 'booked', 'rtoConfirmed', 'other'],
  other: Object.keys(APPOINTMENT_EVENTS),
});

export function canTransitionAppointmentStatus(previous, next) {
  if (!previous) return ['prepared', 'paymentPending', 'booked', 'statusMismatch', 'other'].includes(next);
  if (previous === next) return true;
  return FLOW_TRANSITIONS[previous]?.includes(next) || false;
}

/** Compare a portal appointment date with the user's local day, including today. */
export function appointmentDatePosition(appointmentOn, today) {
  if (!isIsoDay(appointmentOn) || !isIsoDay(today)) return { status: 'unknown', days: null };
  if (appointmentOn === today) return { status: 'today', days: 0 };
  if (appointmentOn < today) return { status: 'past', days: daysBetween(appointmentOn, today) };
  return { status: 'future', days: daysBetween(today, appointmentOn) };
}

export function sourceFreshness(checkedOn, today, maxAgeDays = SOURCE_FRESH_DAYS) {
  if (!isIsoDay(checkedOn) || !isIsoDay(today)) return { status: 'unknown', ageDays: null };
  const ageDays = daysBetween(checkedOn, today);
  if (ageDays < 0) return { status: 'invalid', ageDays };
  return { status: ageDays > maxAgeDays ? 'stale' : 'fresh', ageDays };
}

function journeyCopy(journey) {
  if (journey === 'learnerTest') return {
    title: 'Learner licence knowledge test',
    text: 'The learner-test booking is a knowledge-test journey. Choose the learner-test appointment service shown after selecting your State on Sarathi.',
    reasons: ['The portal may show a separate online test or RTO appointment route for the selected State.', 'If the learner test was missed or failed, read the current application status and State portal instructions before making another payment.'],
  };
  if (journey === 'permanentTest') return {
    title: 'Permanent driving-licence skill test',
    text: 'This is the driving-skill test journey. Use the service and vehicle class shown on the current Sarathi acknowledgement for your selected State and RTO.',
    reasons: ['The RTO may show different available services or document instructions by State, office and vehicle class.', 'Use the acknowledgement and current portal instructions to confirm whether a test vehicle or specific documents are required.'],
  };
  if (journey === 'renewal') return {
    title: 'Licence renewal',
    text: 'Renewal is a separate service journey. Follow the renewal application status and use a test appointment route only when the selected State/RTO portal explicitly assigns one.',
    reasons: ['Do not treat a renewal application as a new permanent-licence test by default.', 'Check the current State/RTO acknowledgement for any appointment, medical or document step that applies to that application.'],
  };
  if (journey === 'endorsement') return {
    title: 'Additional vehicle class or endorsement',
    text: 'An additional class or endorsement is a separate service. The selected State/RTO portal and acknowledgement determine whether a test appointment is part of this application.',
    reasons: ['Choose the exact service and vehicle class displayed by Sarathi.', 'This guide does not infer that a test is required for every endorsement.'],
  };
  return {
    title: 'Choose the licence journey first',
    text: 'Learner tests, permanent-licence skill tests, renewals and additional-class endorsements use different application routes.',
    reasons: ['Select the service shown on your current Sarathi application or acknowledgement.', 'If the service is unclear, confirm it with the selected RTO or State Transport Department.'],
  };
}

const ISSUE_COPY = Object.freeze({
  reschedule: {
    text: 'Open the selected State on Sarathi and check Appointments for the same service. The official FAQ says appointment rescheduling availability can depend on State policy. Follow the live screen: it may offer a change or require cancellation before a new booking.',
    sources: ['sarathi', 'appointmentfaq'],
  },
  missed: {
    text: 'Check the application status and the selected State appointment service, then follow the reappointment option shown there. A missed date does not tell this workspace whether a fee is retained or refunded.',
    sources: ['sarathi', 'appointmentfaq'],
  },
  cancelled: {
    text: 'Check the live appointment and application status after cancellation. Confirm whether the State portal requires a fresh booking and what happens to any payment before paying again.',
    sources: ['sarathi', 'appointmentfaq', 'payments'],
  },
  testFailed: {
    text: 'Read the result and next-step instructions in the application. Sarathi payment help names a retest-fee option for failed learner-licence tests. Do not apply that learner-test instruction to a permanent skill test unless the current portal says it applies.',
    sources: ['sarathi', 'payments'],
  },
  noSlots: {
    text: 'Check the appointment availability for the selected State and RTO again, then contact that RTO or State Transport Department if the portal has no suitable slot. Availability and handling are local decisions.',
    sources: ['sarathi', 'appointmentfaq'],
  },
  payment: {
    text: 'Use Sarathi Fee Payments to verify payment status and print or retain the receipt. If the payment is pending, check its status before trying again. The payable amount is the amount shown for the selected service and State.',
    sources: ['payments', 'sarathi'],
  },
  statusMismatch: {
    text: 'Compare the application status, appointment acknowledgement and payment status screens. If they disagree or remain unavailable, ask the selected RTO or use the grievance/contact route shown on the official Sarathi portal.',
    sources: ['sarathi', 'payments'],
  },
  unsure: {
    text: 'The next step is not clear from the selected information. Check the current State/RTO application status and confirm the route with the office before cancelling, rebooking or paying again.',
    sources: ['sarathi', 'appointmentfaq', 'payments'],
  },
});

export function routeDrivingLicenceAppointment(answers = {}) {
  const journey = journeyCopy(answers.journey);
  const issue = ISSUE_COPY[answers.issue] || ISSUE_COPY.unsure;
  const stateReady = answers.stateReady === 'yes';
  const classNeeded = answers.journey === 'permanentTest';
  const classKnown = !classNeeded || (answers.vehicleClass && answers.vehicleClass !== 'unsure');
  const uncertain = !['learnerTest', 'permanentTest', 'renewal', 'endorsement'].includes(answers.journey)
    || !Object.hasOwn(ISSUE_COPY, answers.issue)
    || !stateReady
    || !classKnown;
  const reasons = [...journey.reasons];
  if (!stateReady) reasons.push('The State/RTO has not been confirmed in the portal yet, so local appointment, fee and refund details remain unknown.');
  if (classNeeded && !classKnown) reasons.push('The vehicle class is not known. Check the class named on the acknowledgement before preparing the test vehicle or documents.');
  reasons.push(issue.text);
  reasons.push('No fee amount, refund, number of reschedules or eligibility outcome is inferred here.');
  return {
    title: journey.title,
    text: `${journey.text} ${issue.text}`,
    reasons,
    sourceIds: [...new Set([...issue.sources, 'sarathi'])],
    uncertain,
  };
}

function paymentFinding(event) {
  const statusText = {
    paymentPending: 'Payment is marked pending. Use Sarathi Fee Payments → Verify Pay Status and check the application before starting another payment.',
    paymentFailed: 'Payment is marked failed. Check Verify Pay Status and follow the current portal instructions. A failed payment does not establish any refund entitlement.',
    paymentConfirmed: 'Payment is marked confirmed by the user. Keep the official receipt and check that the application status reflects it.',
  };
  if (!statusText[val(event, 'event')]) return null;
  return { id: `${event.id}-payment`, level: 'check', recordIds: [event.id], text: statusText[val(event, 'event')], calculation: ['Source: Sarathi Fee Payments help; checked 2026-12-24.'] };
}

export function analyseDrivingLicenceTest(records, { today = SOURCE_CHECKED_ON } = {}) {
  const events = (records || []).filter((record) => record.type === 'event');
  const out = [];
  for (const source of WORKSPACE_SOURCES) {
    const freshness = sourceFreshness(source.checkedOn, today);
    if (freshness.status === 'stale') out.push({ id: `${source.id}-stale`, level: 'check', text: `${source.label} was checked ${freshness.ageDays} days ago. Recheck the live portal before using it.` });
    if (freshness.status === 'unknown' || freshness.status === 'invalid') out.push({ id: `${source.id}-date`, level: 'gap', text: `${source.label} has no valid last-checked date. Treat this source as unverified until reviewed.` });
  }
  if (!events.length) out.push({ id: 'no-events', level: 'gap', text: 'No appointment or application status updates have been recorded. Add only a date and a broad status; do not enter application numbers, licence numbers, OTPs or payment credentials.' });

  for (const event of events) {
    const status = val(event, 'event');
    const appointmentOn = val(event, 'appointmentOn');
    if (appointmentOn) {
      const position = appointmentDatePosition(appointmentOn, today);
      if (position.status === 'past' && ['booked', 'rescheduleNeeded'].includes(status)) {
        out.push({ id: `${event.id}-appointment-date`, level: 'check', recordIds: [event.id], text: `The appointment date entered (${appointmentOn}) has passed. Confirm the portal status and record whether the test was attended, missed or changed; this date alone does not determine the result.` });
      } else if (position.status === 'today') {
        out.push({ id: `${event.id}-appointment-date`, level: 'note', recordIds: [event.id], text: `The appointment date entered is today (${appointmentOn}). Follow the time and instructions on the current acknowledgement.` });
      } else if (position.status === 'future') {
        out.push({ id: `${event.id}-appointment-date`, level: 'note', recordIds: [event.id], text: `The appointment date entered is ${position.days} day${position.days === 1 ? '' : 's'} away (${appointmentOn}). Recheck the acknowledgement for any portal changes.` });
      }
    }
    const payment = paymentFinding(event);
    if (payment) out.push(payment);
  }

  const ordered = [...events].sort((a, b) => (val(a, 'eventOn') || '').localeCompare(val(b, 'eventOn') || '') || a.id.localeCompare(b.id, 'en', { numeric: true }));
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = val(ordered[index - 1], 'event');
    const next = val(ordered[index], 'event');
    if (!canTransitionAppointmentStatus(previous, next)) {
      out.push({
        id: `${ordered[index - 1].id}-${ordered[index].id}-transition`,
        level: 'check',
        recordIds: [ordered[index - 1].id, ordered[index].id],
        text: `The entered status history moves from “${APPOINTMENT_EVENTS[previous] || 'unknown'}” to “${APPOINTMENT_EVENTS[next] || 'unknown'}”. Check the dates and current portal status; this workspace cannot confirm what the RTO recorded.`,
      });
    }
  }
  return out;
}

export const WORKSPACE_SOURCES = Object.freeze([
  Object.freeze({
    id: 'sarathi',
    label: 'Sarathi Parivahan — live State/RTO licence services',
    url: 'https://sarathi.parivahan.gov.in/sarathiservice/',
    authority: 'Ministry of Road Transport and Highways, Government of India; National Informatics Centre',
    checkedOn: SOURCE_CHECKED_ON,
    publishedOn: null,
    effectiveFrom: null,
    expiresOn: null,
    dateNote: 'The portal page does not publish an effective or expiry date for its menu and service availability.',
    covers: 'Select a State and inspect its current learner, driving licence, renewal, appointment, application-status, fee-payment and grievance services. The selected State/RTO screen controls the current route.',
  }),
  Object.freeze({
    id: 'payments',
    label: 'Sarathi — LL/DL payment instructions and payment-status help',
    url: 'https://sarathi.parivahan.gov.in/paymentscov/HELP.htm',
    authority: 'Ministry of Road Transport and Highways, Government of India; Sarathi Parivahan',
    checkedOn: SOURCE_CHECKED_ON,
    publishedOn: null,
    effectiveFrom: null,
    expiresOn: null,
    dateNote: 'No publication, effective or expiry date is displayed on this help page.',
    covers: 'Application fee, additional fee, retest-fee menu, Verify Pay Status and receipt instructions. It does not provide a state-specific current amount or a universal refund rule.',
  }),
  Object.freeze({
    id: 'appointmentfaq',
    label: 'Parivahan appointment FAQ — official staging mirror',
    url: 'https://staging.parivahan.nic.in/parivahan/en/faq/appointment-of-slot-for-driver-license?page=1',
    authority: 'Ministry of Road Transport and Highways, Government of India; National Informatics Centre',
    checkedOn: SOURCE_CHECKED_ON,
    publishedOn: null,
    effectiveFrom: null,
    expiresOn: null,
    dateNote: 'The FAQ is served from a staging mirror and does not display an effective date. Confirm current behavior in the live Sarathi State/RTO portal.',
    covers: 'Appointment booking, missed learner-test reappointment, rescheduling availability by State policy, and direction to the concerned RTO when slots or fees need local confirmation.',
  }),
]);

const STATE_OPTIONS = [
  ['andhra-pradesh', 'Andhra Pradesh'], ['arunachal-pradesh', 'Arunachal Pradesh'], ['assam', 'Assam'], ['bihar', 'Bihar'],
  ['chhattisgarh', 'Chhattisgarh'], ['goa', 'Goa'], ['gujarat', 'Gujarat'], ['haryana', 'Haryana'], ['himachal-pradesh', 'Himachal Pradesh'],
  ['jharkhand', 'Jharkhand'], ['karnataka', 'Karnataka'], ['kerala', 'Kerala'], ['madhya-pradesh', 'Madhya Pradesh'], ['maharashtra', 'Maharashtra'],
  ['manipur', 'Manipur'], ['meghalaya', 'Meghalaya'], ['mizoram', 'Mizoram'], ['nagaland', 'Nagaland'], ['odisha', 'Odisha'],
  ['punjab', 'Punjab'], ['rajasthan', 'Rajasthan'], ['sikkim', 'Sikkim'], ['tamil-nadu', 'Tamil Nadu'], ['telangana', 'Telangana'],
  ['tripura', 'Tripura'], ['uttar-pradesh', 'Uttar Pradesh'], ['uttarakhand', 'Uttarakhand'], ['west-bengal', 'West Bengal'],
  ['andaman-nicobar', 'Andaman and Nicobar Islands'], ['chandigarh', 'Chandigarh'], ['dadra-nagar-haveli-daman-diu', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['delhi', 'Delhi'], ['jammu-kashmir', 'Jammu and Kashmir'], ['ladakh', 'Ladakh'], ['lakshadweep', 'Lakshadweep'], ['puducherry', 'Puducherry'],
].map(([id, label]) => ({ id, label }));

export default {
  slug: 'dl-test-slot-rescheduling',
  issue: 3153,
  title: 'Driving-licence test slot and RTO process guide',
  summary: 'Prepare for learner and permanent licence tests, check rescheduling and payment status, and keep a private date-only timeline for State/RTO follow-up.',
  jurisdiction: 'India. Sarathi is the national portal, while appointment availability, cancellation or rebooking, fees, refund handling, vehicle-class documents and local grievance routes can depend on the selected State and RTO. This guide does not publish State-specific rules that it has not verified.',
  reviewNote: 'A qualified transport-law or RTO reviewer has not reviewed this guide. It does not collect a driving-licence number, application number, date of birth, OTP, payment reference or identity document. Do not enter these details in notes or exports. Portal status and all user-entered events must be confirmed with Sarathi or the RTO.',
  intro: [
    'First identify the service shown on your Sarathi application: learner licence knowledge test, permanent driving-licence skill test, renewal, or an additional vehicle class/endorsement. These are separate journeys.',
    'Select your State on the live Sarathi portal, then follow the appointment, application-status and fee-payment options currently shown for that State and RTO. Reschedule options and local document instructions can differ.',
    'Use this workspace to prepare a checklist and record dates with broad status labels. Saving is optional and stays in this browser. Never enter licence or application numbers, date of birth, OTPs, payment references or credentials.',
  ],
  persistence: 'device',
  exportNote: 'The packet contains only the broad status labels and dates you entered. Do not add application references or identity details to a filename or any notes outside this workspace.',
  findingsNote: 'Date and workflow checks use only your entries. They do not confirm a booking, fee, test result or RTO decision.',
  sources: WORKSPACE_SOURCES,
  provenance: [
    { id: 'portal', label: 'I saw this status on the official portal' },
    { id: 'receipt', label: 'I checked an official receipt or acknowledgement' },
    { id: 'own', label: 'I entered this from my own recollection' },
  ],
  questionsTitle: 'Which licence journey and issue apply?',
  questionsNote: 'These choices stay on this page and are not saved. Select “not sure” when the State portal does not make the route clear.',
  questions: [
    { id: 'journey', text: 'Which service is this about?', options: [
      { id: 'learnerTest', label: 'Learner licence knowledge test' }, { id: 'permanentTest', label: 'Permanent driving-licence skill test' },
      { id: 'renewal', label: 'Renewal' }, { id: 'endorsement', label: 'Additional vehicle class or endorsement' }, { id: 'unsure', label: 'Not sure' },
    ] },
    { id: 'issue', text: 'What happened or needs attention?', options: [
      { id: 'reschedule', label: 'Need to change or rebook a slot' }, { id: 'missed', label: 'The appointment was missed' },
      { id: 'cancelled', label: 'The appointment was cancelled' }, { id: 'testFailed', label: 'The test was marked failed' },
      { id: 'payment', label: 'Payment is pending or unclear' }, { id: 'statusMismatch', label: 'Portal, payment or acknowledgement statuses disagree' },
      { id: 'noSlots', label: 'No suitable slots are shown' }, { id: 'unsure', label: 'Not sure' },
    ] },
    { id: 'stateReady', text: 'Have you selected the correct State and RTO in the live Sarathi portal?', options: [
      { id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }, { id: 'unsure', label: 'Not sure' },
    ] },
    { id: 'vehicleClass', text: 'For a permanent skill test, do you know the vehicle class shown on the acknowledgement?', options: [
      { id: 'motorcycle', label: 'Motorcycle or two-wheeler class' }, { id: 'lmv', label: 'Light motor vehicle class' },
      { id: 'transport', label: 'Transport vehicle class' }, { id: 'other', label: 'Another class' }, { id: 'unsure', label: 'Not sure' },
    ] },
  ],
  route: routeDrivingLicenceAppointment,
  steps: [
    { title: 'Open the live Sarathi portal and select your State', what: 'Check that the State and RTO match the application. Use the service menu and status page shown there; do not rely on a link or message from an unofficial agent.', who: 'Sarathi Parivahan', sources: ['sarathi'] },
    { title: 'Confirm the licence journey', what: 'Choose learner test, permanent skill test, renewal or additional class/endorsement based on the service and acknowledgement. If the service is unclear, ask the selected RTO before changing a booking.', who: 'Selected RTO or State Transport Department', sources: ['sarathi', 'appointmentfaq'] },
    { title: 'Check appointment options before cancelling', what: 'Use the current Appointments service for the same application type. Follow the live State/RTO screen if it offers a direct change or requires cancellation before a fresh slot. Availability and reschedule limits are not assumed here.', who: 'Selected State/RTO portal', sources: ['sarathi', 'appointmentfaq'] },
    { title: 'Resolve payment status before paying again', what: 'Use Fee Payments → Verify Pay Status and retain the official receipt safely. The portal help page describes a retest-fee option for failed learner-test cases; it does not establish a universal skill-test fee or refund. Ask the RTO about a State-specific refund or adjustment.', who: 'Sarathi Fee Payments and selected RTO', sources: ['payments', 'appointmentfaq'] },
    { title: 'Prepare the appointment-day papers and vehicle', what: 'Use the current acknowledgement/status page to see the documents and vehicle-class instructions for that appointment. Carry or bring a vehicle only if the selected State/RTO instructions require it.', who: 'Selected RTO', sources: ['sarathi', 'appointmentfaq'] },
    { title: 'Ask for help when the portal does not match your records', what: 'Keep a private copy of the acknowledgement and receipt. Use the grievance/contact route shown in the official portal or contact the selected RTO/State Transport Department. This workspace does not contact them or submit a grievance.', who: 'Sarathi support or selected State/RTO', sources: ['sarathi', 'appointmentfaq', 'payments'] },
  ],
  sections: [
    { id: 'fees-and-refunds', title: 'Fees, failed payments and refunds', paragraphs: [
      'No fixed fee or refund amount is shown here. The payable amount is the one displayed for the selected State, service and vehicle class in the live Sarathi fee screen.',
      'If a transaction is pending or the portal did not return to the application, check Verify Pay Status and application status before retrying. Keep a receipt or bank confirmation privately; this workspace does not ask for its reference number.',
      'A refund or adjustment after cancellation, a missed test or unavailable slots is not universal in the sources reviewed. Confirm the current rule with the selected State Transport Department or RTO.',
    ] },
    { id: 'state-specific', title: 'State and RTO differences', paragraphs: [
      'The official Parivahan FAQ says appointment services and rescheduling can vary by State. Its appointment FAQ copy is hosted on a staging mirror, so use it only as a dated reference and confirm the live State/RTO screen.',
      'The guide does not publish a national reschedule count, refund promise, fee, deadline or universal vehicle document list. A missing service or conflicting status needs confirmation from the responsible RTO.',
    ] },
  ],
  checklists: [
    { id: 'appointmentday', title: 'Appointment day — use the current acknowledgement', note: 'Check the acknowledgement for the selected State, RTO, appointment type and vehicle class. Only follow items that the portal or RTO requests.', items: [
      'Current appointment acknowledgement showing the date, time, service and selected RTO',
      'Application status or instructions page checked recently',
      'Documents listed on the current acknowledgement, in the format the RTO asks for',
      'Official payment receipt, if the service requires a payment',
      'Vehicle of the applicable class only if the selected RTO instructs you to bring one',
      'Vehicle papers only as listed by the selected RTO for that test class',
    ] },
    { id: 'learnertest', title: 'Learner licence knowledge test', note: 'The learner test is a knowledge-test service. Use the instructions and test mode shown for your State.', items: [
      'Learner test appointment or online-test instructions from the selected State portal',
      'Current acknowledgement and application status',
      'Any setup or identity verification steps shown by the official test instructions',
      'Retest-fee status checked only if the official learner-test result says retest is needed',
    ] },
    { id: 'skilltest', title: 'Permanent licence skill test', note: 'The class and vehicle instructions are set out in the current acknowledgement/RTO instructions.', items: [
      'Permanent licence skill-test appointment acknowledgement',
      'Vehicle class exactly as printed on the current application or acknowledgement',
      'Whether the RTO requires a vehicle to be provided and which papers to bring',
      'Any current learner licence or other records explicitly requested by the RTO',
    ] },
    { id: 'renewalendorsement', title: 'Renewal or additional class/endorsement', note: 'Use only if the selected application explicitly assigns a test appointment.', items: [
      'Service type and current application status checked on Sarathi',
      'Any appointment instruction issued for the selected State/RTO',
      'Any class-specific documents listed on that application’s acknowledgement',
    ] },
  ],
  glossary: [
    { term: 'Learner licence (LL)', meaning: 'A learner-stage licence. Its appointment may be a knowledge test or another State-specific step.' },
    { term: 'Driving-licence skill test', meaning: 'An appointment to demonstrate driving for the vehicle class shown by the application.' },
    { term: 'RTO', also: 'Regional Transport Office', meaning: 'The local licensing/transport office responsible for the application area.' },
    { term: 'Acknowledgement', meaning: 'The service or appointment receipt shown by the portal. Check its current version before attending.' },
  ],
  recordTypes: [
    {
      id: 'event', label: 'Status update', plural: 'Status timeline', description: 'Record only the date, broad service and status. Do not add application or licence identifiers, DOB, OTP, payment references or credentials.', provenance: ['portal', 'receipt', 'own'],
      dates: [{ field: 'eventOn', label: 'Status recorded' }, { field: 'appointmentOn', label: 'Appointment date' }],
      summary: (record) => `${JOURNEYS[val(record, 'journey')] || 'Licence service'} — ${APPOINTMENT_EVENTS[val(record, 'event')] || 'Status update'}`,
      fields: [
        { id: 'journey', label: 'Licence service', kind: 'select', options: Object.entries(JOURNEYS).map(([id, label]) => ({ id, label })) },
        { id: 'event', label: 'Broad status', kind: 'select', options: Object.entries(APPOINTMENT_EVENTS).map(([id, label]) => ({ id, label })) },
        { id: 'eventOn', label: 'Date you saw or recorded this status', kind: 'date', required: true },
        { id: 'appointmentOn', label: 'Appointment date, if one is shown', kind: 'date', states: ['unknown', 'na'] },
        { id: 'vehicleClass', label: 'Vehicle class shown on acknowledgement', kind: 'select', states: ['unknown', 'na'], options: [
          { id: 'motorcycle', label: 'Motorcycle or two-wheeler class' }, { id: 'lmv', label: 'Light motor vehicle class' },
          { id: 'transport', label: 'Transport vehicle class' }, { id: 'other', label: 'Another class' },
        ] },
        { id: 'state', label: 'State or Union Territory selected on Sarathi', kind: 'select', states: ['unknown'], options: STATE_OPTIONS },
        { id: 'rto', label: 'RTO name, if useful (do not enter personal details)', kind: 'text', maxLength: 80, states: ['unknown'] },
      ],
    },
  ],
  analyse: analyseDrivingLicenceTest,
  example: {
    title: 'Invented example — remove before using your own timeline', today: SOURCE_CHECKED_ON,
    records: [{
      type: 'event', provenance: 'own', values: {
        journey: 'permanentTest', event: 'booked', eventOn: '2026-12-10', appointmentOn: '2027-01-08',
        vehicleClass: 'lmv', state: 'maharashtra', rto: 'Example RTO',
      },
    }],
  },
};
