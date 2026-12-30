import { PARK_SETTINGS } from './data.js';

export function normalize(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase();
}

export function filterIssueTopics(topics, category = 'all', query = '') {
  const term = normalize(query);
  return topics.filter((topic) => {
    const matchesCategory = category === 'all' || topic.category === category;
    const matchesQuery =
      !term ||
      normalize(topic.title).includes(term) ||
      normalize(topic.examples).includes(term) ||
      normalize(topic.likelyUnit).includes(term);
    return matchesCategory && matchesQuery;
  });
}

export function filterChecklist(items, category = 'all') {
  if (category === 'all') return items;
  return items.filter((item) => item.category === 'all' || item.category === category);
}

export function getChecklistProgress(items, checkedIds = []) {
  const checked = new Set(checkedIds);
  const total = items.length;
  const complete = items.filter((item) => checked.has(item.id)).length;
  const requiredItems = items.filter((item) => item.required);
  const requiredComplete = requiredItems.filter((item) => checked.has(item.id)).length;
  return {
    total,
    complete,
    percent: total ? Math.round((complete / total) * 100) : 0,
    required: requiredItems.length,
    requiredComplete,
  };
}

export function findResponsibleAuthority(settingId) {
  return PARK_SETTINGS.find((setting) => setting.id === settingId) || PARK_SETTINGS[0];
}

export function isValidHttpsUrl(value) {
  try {
    const parsed = new URL(String(value || ''));
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function validateFollowUpEntry(entry) {
  const errors = [];
  if (!String(entry?.referenceId || '').trim()) {
    errors.push('Enter the complaint or ticket reference number.');
  }
  if (!String(entry?.parkName || '').trim()) {
    errors.push('Enter the park name or gate landmark.');
  }
  if (!String(entry?.authority || '').trim()) {
    errors.push('Enter the authority or department where you reported the issue.');
  }
  if (entry?.submittedDate && !Number.isFinite(Date.parse(entry.submittedDate))) {
    errors.push('Enter a valid submission date.');
  }
  return { valid: errors.length === 0, errors };
}

export function readDraft(storage, key) {
  const fallback = {
    parkSettingId: 'urban-municipal',
    parkLocation: '',
    checked: [],
    notes: '',
    followUps: [],
  };
  try {
    const raw = storage?.getItem(key);
    if (!raw) return fallback;
    const saved = JSON.parse(raw);
    return {
      parkSettingId:
        typeof saved.parkSettingId === 'string' && PARK_SETTINGS.some((s) => s.id === saved.parkSettingId)
          ? saved.parkSettingId
          : fallback.parkSettingId,
      parkLocation: typeof saved.parkLocation === 'string' ? saved.parkLocation : '',
      checked: Array.isArray(saved.checked) ? saved.checked.filter((id) => typeof id === 'string') : [],
      notes: typeof saved.notes === 'string' ? saved.notes : '',
      followUps: Array.isArray(saved.followUps) ? saved.followUps : [],
    };
  } catch {
    return fallback;
  }
}

export function buildReportSummary(feature, checklist, draft) {
  const setting = findResponsibleAuthority(draft.parkSettingId);
  const progress = getChecklistProgress(checklist, draft.checked);
  const doneItems = checklist.filter((item) => draft.checked.includes(item.id));
  const pendingItems = checklist.filter((item) => !draft.checked.includes(item.id));

  const lines = [
    feature.title,
    '='.repeat(Math.min(feature.title.length, 64)),
    '',
    'Park location: ' + (draft.parkLocation.trim() || 'Not entered'),
    'Park setting: ' + setting.label,
    'Likely responsible authority: ' + setting.primaryAuthority,
    'Checklist complete: ' + progress.complete + '/' + progress.total + ' (' + progress.percent + '%)',
    '',
    'Checked items:',
    ...(doneItems.length ? doneItems.map((item) => '- [x] ' + item.label) : ['- None checked yet.']),
    '',
    'Still to check:',
    ...(pendingItems.length ? pendingItems.map((item) => '- [ ] ' + item.label) : ['- All listed items checked.']),
  ];

  if (draft.followUps.length > 0) {
    lines.push('', 'Saved complaint references (local only):');
    draft.followUps.forEach((entry) => {
      lines.push(
        '- ' +
          entry.referenceId +
          ' | ' +
          entry.parkName +
          ' | ' +
          entry.authority +
          ' | ' +
          (entry.submittedDate || 'date not recorded') +
          ' | ' +
          entry.status,
      );
    });
  }

  lines.push(
    '',
    'Notes:',
    draft.notes.trim() || 'None added.',
    '',
    'Reminder: Do not include sensitive personal data, passwords, or children’s faces in photos.',
    'Immediate hazards: Keep clear and call 112 (https://112.gov.in/).',
    'Personal preparation summary only — not an official complaint submission or confirmation.',
  );

  return lines.join('\n');
}
