export const TREE_NOTICE_STORAGE_KEY = 'civic-help-setu.tree-felling-notices.v1';
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const SAFE_ATTACHMENT_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

export function normalizeTreeText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateTreeNoticeSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Permission authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official notice / rule URL must use HTTPS.');
  if (!source?.publishedAt || !Number.isFinite(Date.parse(source.publishedAt))) errors.push('Notice publication date is required.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function validateTreeNotice(input) {
  const errors = [];
  if (!input?.jurisdiction?.trim() || input.jurisdiction.length > 120) errors.push('State / city / local jurisdiction is required.');
  if (!input?.applicationReference?.trim() || input.applicationReference.length > 100) errors.push('Application / notice reference is required.');
  if (!input?.treeDescription?.trim() || input.treeDescription.length > 300) errors.push('Tree description is required and must be 300 characters or fewer.');
  if (!input?.locationDescription?.trim() || input.locationDescription.length > 240) errors.push('Public location description is required.');
  if (!input?.objectionDeadline || !Number.isFinite(Date.parse(input.objectionDeadline))) errors.push('Objection deadline is required.');
  if (input?.objectionDeadline && input?.source?.publishedAt && Date.parse(input.objectionDeadline) < Date.parse(input.source.publishedAt)) errors.push('Objection deadline cannot be earlier than the notice publication date.');
  if ((input?.purpose || '').length > 300) errors.push('Stated purpose must be 300 characters or fewer.');
  errors.push(...validateTreeNoticeSource(input?.source));
  return [...new Set(errors)];
}

export function createTreeNotice(input, id = 'tree-notice-' + Date.now()) {
  const errors = validateTreeNotice(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    notice: {
      id,
      jurisdiction: input.jurisdiction.trim(),
      applicationReference: input.applicationReference.trim(),
      treeDescription: input.treeDescription.trim(),
      locationDescription: input.locationDescription.trim(),
      objectionDeadline: input.objectionDeadline,
      purpose: String(input.purpose || '').trim(),
      source: { ...input.source },
      revision: 1,
      amendmentHistory: [],
      recordOrigin: 'community-entered-notice',
      reviewStatus: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

function utcDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime();
}

export function daysUntilDeadline(deadline, today = new Date().toISOString().slice(0, 10)) {
  const due = utcDay(deadline);
  const current = utcDay(today);
  if (due === null || current === null) return null;
  return Math.round((due - current) / 86400000);
}

export function getDeadlineState(deadline, today = new Date().toISOString().slice(0, 10)) {
  const days = daysUntilDeadline(deadline, today);
  if (days === null) return { status: 'unknown', label: 'Deadline unknown', days: null };
  if (days < 0) return { status: 'passed', label: 'Deadline passed', days };
  if (days === 0) return { status: 'today', label: 'Deadline is today', days };
  return { status: 'open', label: days + ' day(s) remaining', days };
}

export function amendTreeNotice(notice, amendment, id = 'tree-amendment-' + Date.now()) {
  if (!notice?.id) return { ok: false, error: 'Choose an existing notice.' };
  if (!amendment?.reason?.trim() || amendment.reason.length > 240) return { ok: false, error: 'Enter an amendment reason of 240 characters or fewer.' };
  if (amendment.objectionDeadline && !Number.isFinite(Date.parse(amendment.objectionDeadline))) return { ok: false, error: 'Amended deadline is invalid.' };
  if (amendment.objectionDeadline && amendment.objectionDeadline < notice.source.publishedAt) return { ok: false, error: 'Amended deadline cannot precede the notice publication date.' };
  const entry = {
    id,
    previousDeadline: notice.objectionDeadline,
    nextDeadline: amendment.objectionDeadline || notice.objectionDeadline,
    reason: amendment.reason.trim(),
    sourceUrl: amendment.sourceUrl || '',
    recordedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    notice: {
      ...notice,
      objectionDeadline: entry.nextDeadline,
      revision: notice.revision + 1,
      amendmentHistory: [...notice.amendmentHistory, entry],
    },
  };
}

export function findTreeNoticeConflicts(notices) {
  const groups = new Map();
  for (const notice of notices || []) {
    const key = normalizeTreeText(notice.jurisdiction) + '|' + normalizeTreeText(notice.applicationReference);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(notice);
  }
  const conflicts = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const deadlines = new Set(group.map((item) => item.objectionDeadline));
    const authorities = new Set(group.map((item) => normalizeTreeText(item.source?.authority)));
    if (deadlines.size > 1 || authorities.size > 1) {
      conflicts.push({ reference: group[0].applicationReference, noticeIds: group.map((item) => item.id), reason: 'Multiple records for the same reference disagree on deadline or authority.' });
    }
  }
  return conflicts;
}

export function createObjectionDraft(input) {
  if (!input?.noticeId) return { ok: false, error: 'Choose a notice.' };
  if (!input?.observations?.trim() || input.observations.length > 1200) return { ok: false, error: 'Enter factual observations (max 1,200 characters).' };
  if (!input?.requestedAction?.trim() || input.requestedAction.length > 500) return { ok: false, error: 'Enter the action or clarification requested.' };
  if ((input?.assumptions || '').length > 500) return { ok: false, error: 'Assumptions field must be 500 characters or fewer.' };
  const sensitive = /\b(?:phone number|aadhaar|house number|full name|personal address)\b/i;
  if (sensitive.test(input.observations) || sensitive.test(input.requestedAction) || sensitive.test(input.assumptions || '')) {
    return { ok: false, error: 'Remove personal names, identity details, phone numbers and private addresses.' };
  }
  return {
    ok: true,
    draft: {
      noticeId: input.noticeId,
      observations: input.observations.trim(),
      assumptions: String(input.assumptions || '').trim(),
      requestedAction: input.requestedAction.trim(),
      generatedAt: new Date().toISOString(),
      status: 'draft-not-submitted',
    },
  };
}

export function validateAttachmentFile(file) {
  if (!file) return { ok: false, error: 'Choose an image file.' };
  if (!SAFE_ATTACHMENT_TYPES.includes(file.type)) return { ok: false, error: 'Only JPEG, PNG and WebP images are accepted. SVG, PDF and other file types are not supported.' };
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) return { ok: false, error: 'Image must be larger than zero and no more than 8 MB.' };
  return { ok: true };
}

export function getAttachmentPrivacyNotice() {
  return 'Images are re-encoded to PNG in the browser before export, which removes embedded EXIF metadata. Attachments remain in page memory and are not uploaded or saved in the notice workspace. Avoid including faces, vehicle plates, private property or personal documents.';
}

export function readTreeWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(TREE_NOTICE_STORAGE_KEY) || '{}');
    return { notices: Array.isArray(value.notices) ? value.notices : [] };
  } catch {
    return { notices: [], error: 'Saved tree notice workspace could not be read.' };
  }
}

export function writeTreeWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TREE_NOTICE_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Export or copy notice references before leaving.' };
  }
}
