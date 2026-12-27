export function normaliseReference(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function validateReference(value) {
  const cleaned = normaliseReference(value);
  if (!cleaned) return { valid: false, message: 'Enter the acknowledgement or application reference.' };
  if (cleaned.length > 80) return { valid: false, message: 'Reference must be 80 characters or fewer.' };
  return { valid: true, value: cleaned, message: '' };
}

export function getProgress(steps, completed) {
  const total = steps.reduce((sum, group) => sum + group.tasks.length, 0);
  const done = Object.values(completed).filter(Boolean).length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
}

export function filterTasks(groups, query) {
  const term = normaliseReference(query).toLocaleLowerCase();
  if (!term) return groups;
  return groups.map((group) => ({
    ...group,
    tasks: group.tasks.filter((task) => task.toLocaleLowerCase().includes(term)),
  })).filter((group) => group.tasks.length > 0);
}

export function buildFollowUpNote(reference, authority, issue) {
  const ref = normaliseReference(reference);
  const office = normaliseReference(authority) || 'the designated authority';
  const concern = normaliseReference(issue) || 'request for an application status update';
  if (!ref) return { valid: false, message: 'Add an acknowledgement reference before preparing a follow-up.' };
  return {
    valid: true,
    text: [
      'Subject: Request for application status update',
      '',
      `To: ${office}`,
      '',
      `I am requesting an update regarding: ${concern}.`,
      `Acknowledgement/reference: ${ref}`,
      '',
      'Please advise whether any action or document is pending and provide the appropriate next step.',
      '',
      'I have not included passwords, OTPs, PINs or full identity numbers in this message.',
    ].join('\\n'),
  };
}
