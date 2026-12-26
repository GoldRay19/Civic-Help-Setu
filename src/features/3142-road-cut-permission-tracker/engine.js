/**
 * Helper functions for the Road-Cut Permission and Post-Utility Excavation Restoration Guarantee Tracker.
 */

export function buildPermitRecord({ permitId, roadSegment, utilityPurpose, issuingAuthority, validityStart, validityEnd, notes, completed }) {
  return [
    'Permit ID: ', permitId || 'Not provided',
    '', 'Road / landmark: ', roadSegment || 'Not provided',
    '', 'Utility purpose: ', utilityPurpose || 'Not specified',
    '', 'Issuing authority: ', issuingAuthority || 'Not identified',
    '', 'Valid from: ', validityStart || 'Not recorded',
    '', 'Valid until: ', validityEnd || 'Not recorded',
    '', 'Permit / restoration notes:', notes || 'None recorded',
    '', 'Completed checks:', completed.length ? completed.map(x => '- ' + x) : ['- None recorded'],
    '', 'This is a preparation note only, not a permit, inspection or restoration certification.',
  ].join('\n');
}

export function buildDefectRecord({ defectId, roadSegment, defectDescription, restorationDeadline, inspectionOutcome, completed }) {
  return [
    'Defect ID: ', defectId || 'Not provided',
    '', 'Road / landmark: ', roadSegment || 'Not provided',
    '', 'Defect description: ', defectDescription || 'None recorded',
    '', 'Restoration deadline: ', restorationDeadline || 'Not set',
    '', 'Inspection outcome: ', inspectionOutcome || 'Pending',
    '', 'Completed checks:', completed.length ? completed.map(x => '- ' + x) : ['- None recorded'],
    '', 'This is a post-restoration defect observation, tracked separately from the original excavation.',
  ].join('\n');
}

export function getProgress(items, ids) {
  const completed = items.filter(x => ids.includes(x.permitId || x.defectId)).length;

  return {
    total: items.length,
    completed,
    percent: items.length ? Math.round(completed / items.length * 100) : 0,
  };
}

export function matchesQuery(item, q, isDefect = false) {
  const s = String(q || '').trim().toLowerCase();
  const itemStr = isDefect
    ? [item.defectId, item.roadSegment, item.defectDescription, item.fact, item.tip].some(v => String(v || '').toLowerCase().includes(s))
    : [item.permitId, item.roadSegment, item.utilityPurpose, item.issuingAuthority, item.fact, item.tip].some(v => String(v || '').toLowerCase().includes(s));

  return !s || itemStr;
}

export function validatePermitDateRange(validityStart, validityEnd) {
  if (!validityStart || !validityEnd) return { valid: true, message: 'Dates not fully specified' };

  const start = new Date(validityStart);
  const end = new Date(validityEnd);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { valid: false, message: 'Invalid date format. Use YYYY-MM-DD.' };
  }

  if (start > end) {
    return { valid: false, message: 'Validity start date cannot be after end date.' };
  }

  if (start < new Date('2000-01-01')) {
    return { valid: false, message: 'Validity start date seems too early. Please verify.' };
  }

  return { valid: true, message: 'Date range is valid' };
}

export function validateRestorationDeadline(restorationDeadline, validityEnd) {
  if (!restorationDeadline) return { valid: true, message: 'No restoration deadline set' };

  const deadline = new Date(restorationDeadline);
  const end = new Date(validityEnd);

  if (isNaN(deadline.getTime())) {
    return { valid: false, message: 'Invalid restoration deadline date format. Use YYYY-MM-DD.' };
  }

  if (validityEnd && deadline > end) {
    return { valid: false, message: 'Restoration deadline cannot be after permit validity end date.' };
  }

  return { valid: true, message: 'Restoration deadline is valid' };
}

export function formatDate(dateString) {
  if (!dateString) return 'Not recorded';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isPermitExpired(validityEnd) {
  if (!validityEnd) return false;
  const end = new Date(validityEnd);
  return new Date() > end && !isNaN(end.getTime());
}

export function isDefectOverdue(restorationDeadline) {
  if (!restorationDeadline) return false;
  const deadline = new Date(restorationDeadline);
  return new Date() > deadline && !isNaN(deadline.getTime());
}