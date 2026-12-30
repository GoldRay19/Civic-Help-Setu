export function buildTransferOfficeQuestions() {
  return [
    'Which transfer certificate form is currently accepted?',
    'Is any school clearance still pending?',
    'What is the expected processing time?',
    'How can the acknowledgement be used to check status?',
    'Which authority handles an unresolved delay?',
  ];
}
export function summarizeTransferStatus({ stage, requestedOn, acknowledgement }) {
  return {
    stage: stage || 'Preparation',
    requestedOn: requestedOn || null,
    hasAcknowledgement: Boolean(String(acknowledgement || '').trim()),
    reminder: 'Confirm current requirements with the school office.',
  };
}
export function isTransferFollowUpDue(requestedOn, days = 7, now = new Date()) {
  const start = new Date(requestedOn);
  if (Number.isNaN(start.getTime())) return false;
  const elapsed = now.getTime() - start.getTime();
  return elapsed >= days * 24 * 60 * 60 * 1000;
}
