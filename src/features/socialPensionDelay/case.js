import { hasForbiddenPensionPII } from '../../services/jeevanPramaanReadinessService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import {
  areas,
  citation,
  daysBetween,
  directory,
  isDay,
  resolveJurisdictionConfig,
  sourcesFor,
  validateJurisdictionConfig,
} from './directory.js';

// These are preparation links between records, never eligibility or submission rules.
export const steps = {
  application: {
    title: 'Application',
    needs: [],
    evidence: 'Application copy and dated receipt',
    question: 'Which office registered the application and can confirm its receipt?',
  },
  verification: {
    title: 'Verification',
    needs: ['application'],
    evidence: 'Enquiry notice and proof categories requested by the office',
    question: 'Which check, if any, is pending and which office can confirm it?',
  },
  decision: {
    title: 'Decision',
    needs: ['application', 'verification'],
    evidence: 'Written decision or current status update',
    question: 'Has the decision office received the verification report and issued a written update?',
  },
  payment: {
    title: 'Payment enquiry',
    needs: ['decision'],
    evidence: 'Decision copy and a redacted credit or return record, if available',
    question: 'Can the office reconcile its payment record with the reported credit status?',
  },
};

export const offices = [
  'Application counter',
  'Local body',
  'District welfare office',
  'Verification office',
  'Certificate issuing office',
  'Payment office',
  'Bank',
  'Grievance office',
  'Other or unknown office',
];

export const actors = [
  {
    office: 'Application counter',
    role: 'Intake / portal counter that accepts the application and issues a dated receipt.',
    typicalStages: ['application'],
  },
  {
    office: 'Local body',
    role: 'Grama Panchayat, Municipality, or Corporation office handling local intake, scrutiny, or sanction.',
    typicalStages: ['application', 'decision'],
  },
  {
    office: 'District welfare office',
    role: 'District Social Welfare / welfare department office handling district mapping, verification, sanction, or payment.',
    typicalStages: ['verification', 'decision', 'payment'],
  },
  {
    office: 'Verification office',
    role: 'Field enquiry officer (such as Village Extension Officer or Revenue Inspector) verifying residence, age, or income records.',
    typicalStages: ['verification'],
  },
  {
    office: 'Certificate issuing office',
    role: 'Office issuing supporting age, residence, or income certificates requested during scrutiny.',
    typicalStages: ['verification'],
  },
  {
    office: 'Payment office',
    role: 'Treasury or DBT payment cell reconciling sanction lists and payment files.',
    typicalStages: ['payment'],
  },
  {
    office: 'Bank',
    role: 'Receiving bank branch or DBT clearing bank confirming credit or return reasons (use redacted entries only).',
    typicalStages: ['payment'],
  },
  {
    office: 'Grievance office',
    role: 'Official grievance portal or appellate authority (for example, District Collector or state grievance portal where applicable).',
    typicalStages: ['decision', 'payment'],
  },
  {
    office: 'Other or unknown office',
    role: 'Placeholder when the resident has not yet verified the responsible department from official records.',
    typicalStages: ['application', 'verification', 'decision', 'payment'],
  },
];

export const requirements = [
  'Age evidence',
  'Residence evidence',
  'Income declaration',
  'Jurisdiction correction',
  'Enquiry report',
  'Decision copy',
  'Payment record',
  'Other clarification',
];

export const kinds = ['Personal note', 'Community observation'];

export const actions = {
  request: 'Request sent',
  receipt: 'Acknowledgement received',
  handoff: 'Forwarded to another office',
  notice: 'Clarification notice received',
  correction: 'Correction sent',
  cleared: 'Clarification resolved',
  reply: 'Reply received',
  follow: 'Follow-up sent',
  close: 'Step closed in my log',
  reopen: 'Step reopened in my log',
};

const STRICT_CREDENTIAL_RE =
  /\b(?:otp|login|pin|password|passcode|mpin|cvv|token|aadhar|aadhaar|biometric|fingerprint|iris|account\s*number|ifsc|ppo\s*(?:no|number)|ration\s*card\s*(?:no|number)|passbook)\b/iu;

function check(condition, error) {
  if (!condition) throw new Error(error);
}

export function detectSensitiveInput(rawText, { strictNoDigits = false } = {}) {
  const normalized = typeof rawText === 'string' ? rawText.trim().normalize('NFKC') : '';
  const reasons = [];

  if (normalized && sanitizePlainText(normalized) !== normalized) {
    reasons.push('html_or_control_chars');
  }
  if (hasForbiddenPensionPII(normalized)) {
    reasons.push('identity_contact_or_credential');
  }
  if (STRICT_CREDENTIAL_RE.test(normalized)) {
    reasons.push('credential_or_identifier_keyword');
  }
  if (/https?:/i.test(normalized)) {
    reasons.push('web_link');
  }
  if (normalized.includes('@')) {
    reasons.push('email_or_handle');
  }
  if (strictNoDigits ? /\p{Nd}/u.test(normalized) : /\b\d{4,}\b/.test(normalized)) {
    reasons.push('numeric_identifier');
  }

  return {
    blocked: reasons.length > 0,
    reasons,
    message:
      reasons.length > 0
        ? strictNoDigits
          ? 'Use a brief reminder without numbers, links, contact details or credentials.'
          : 'Remove identity numbers, contact details, links, HTML, or credentials before saving.'
        : '',
  };
}

export function createCase(area) {
  check(Object.hasOwn(areas, area), 'Choose a scheme or the uncertain option.');
  return {
    area,
    history: [],
    notes: [],
    checks: [],
    flagged: [],
    sourceReports: {},
    customRules: null,
  };
}

export function withNote(item, { kind, text }, day) {
  const value = typeof text === 'string' ? text.trim().normalize('NFKC') : '';
  check(kinds.includes(kind) && isDay(day), 'Check the note type and device date.');
  const privacy = detectSensitiveInput(value, { strictNoDigits: true });
  check(
    value && value.length <= 240 && !privacy.blocked,
    'Use a brief reminder without numbers, links, contact details or credentials.'
  );
  return { ...item, notes: [...item.notes, { day, kind, text: value }] };
}

export function removeNote(item, index) {
  check(Number.isInteger(index) && index >= 0 && index < item.notes.length, 'Select an existing note to remove.');
  return {
    ...item,
    notes: item.notes.filter((_, idx) => idx !== index),
  };
}

const outbound = ['request', 'correction', 'follow'];

export function progress(item, step) {
  const log = item.history.filter((e) => e.step === step);
  const last = log.at(-1);
  const answered = new Set(log.filter((e) => e.type === 'receipt').map((e) => e.link));
  const resolved = new Set(log.filter((e) => e.type === 'cleared').map((e) => e.link));
  const pending = log.filter((e) => outbound.includes(e.type) && !answered.has(e.id));
  const notices = log.filter((e) => e.type === 'notice' && !resolved.has(e.id));
  const closed = last?.type === 'close';
  const available = ['request', 'notice', 'handoff', 'reply'];
  if (log.length) available.push('follow');
  if (pending.length) available.push('receipt');
  if (notices.length) available.push('correction', 'cleared');
  else if (log.length) available.push('close');
  return { last, closed, pending, notices, available: closed ? ['reopen'] : available };
}

function nextEventId(history) {
  let maxNum = history.length;
  for (const entry of history) {
    const match = /^E(\d+)$/.exec(String(entry?.id || ''));
    if (match) maxNum = Math.max(maxNum, Number(match[1]));
  }
  return 'E' + (maxNum + 1);
}

export function addEvent(item, fields, today) {
  const { type, step, date, office, destination = '', link = '', requirement = '' } = fields;
  check(Object.hasOwn(steps, step) && offices.includes(office), 'Choose a stage and office.');
  const state = progress(item, step);
  check(state.available.includes(type), 'Choose an available action. Resolve open notices before closing a step.');
  check(
    isDay(date) && isDay(today) && date <= today && !(date < state.last?.date),
    'Use a real date up to today, in time order within this step.'
  );
  check(
    type === 'handoff' ? offices.includes(destination) && office !== destination : !destination,
    'Choose a different receiving office.'
  );
  check(type === 'notice' ? requirements.includes(requirement) : !requirement, 'Choose the requested document or correction.');
  const linked = type === 'receipt' ? state.pending : ['correction', 'cleared'].includes(type) ? state.notices : null;
  check(linked ? linked.some((e) => e.id === link) : !link, 'Link to an open entry in this step.');
  const entry = { type, step, date, office, destination, link, requirement };
  check(!state.last || !Object.keys(entry).every((key) => state.last[key] === entry[key]), 'This update is already recorded.');
  return { ...item, history: [...item.history, { id: nextEventId(item.history), ...entry }] };
}

export function removeEvent(item, eventId) {
  const target = item.history.find((entry) => entry.id === eventId);
  check(Boolean(target), 'Choose a recorded entry to remove.');
  const hasDependent = item.history.some((entry) => entry.link === eventId);
  check(!hasDependent, 'Remove linked acknowledgement or clarification entries before removing this entry.');
  return {
    ...item,
    history: item.history.filter((entry) => entry.id !== eventId),
  };
}

export function toggleCheck(item, label) {
  check(typeof label === 'string' && label.trim().length > 0, 'Select a valid checklist item.');
  const exists = item.checks.includes(label);
  return {
    ...item,
    checks: exists ? item.checks.filter((row) => row !== label) : [...item.checks, label],
  };
}

export function toggleFlagSource(item, sourceId, reason = '', day = '') {
  check(typeof sourceId === 'string' && sourceId.trim().length > 0, 'Choose a source to report.');
  const isAlreadyFlagged = item.flagged.includes(sourceId);
  if (isAlreadyFlagged) {
    const nextReports = { ...(item.sourceReports || {}) };
    delete nextReports[sourceId];
    return {
      ...item,
      flagged: item.flagged.filter((id) => id !== sourceId),
      sourceReports: nextReports,
    };
  }
  const cleanReason = typeof reason === 'string' ? reason.trim().normalize('NFKC') : '';
  if (cleanReason) {
    const privacy = detectSensitiveInput(cleanReason, { strictNoDigits: false });
    check(cleanReason.length <= 200 && !privacy.blocked, privacy.message || 'Keep the source report brief and non-sensitive.');
  }
  if (day) check(isDay(day), 'Use a real calendar date.');
  return {
    ...item,
    flagged: [...item.flagged, sourceId],
    sourceReports: {
      ...(item.sourceReports || {}),
      [sourceId]: {
        reason: cleanReason || 'Reported unavailable or needing verification by resident',
        day: day || null,
      },
    },
  };
}

export function setCustomRules(item, customRules, today) {
  if (!customRules) {
    return { ...item, customRules: null };
  }
  const validated = validateJurisdictionConfig(customRules, today);
  return { ...item, customRules: validated };
}

export function switchArea(item, nextArea) {
  check(Object.hasOwn(areas, nextArea), 'Choose a valid jurisdiction option.');
  return {
    ...item,
    area: nextArea,
    customRules: null,
  };
}

export function chronological(item) {
  return [...item.history].sort((a, b) => a.date.localeCompare(b.date));
}

export function eventText(event) {
  return [
    event.id,
    event.date,
    steps[event.step].title,
    actions[event.type],
    event.office,
    event.destination && 'To ' + event.destination,
    event.requirement,
    event.link && 'For ' + event.link,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function dependencies(item, step) {
  return steps[step].needs.flatMap((key) => {
    const { last, closed, notices } = progress(item, key);
    if (closed) return [];
    const detail = notices.length ? notices.map((e) => e.requirement).join(', ') : last ? 'check progress' : 'no entry';
    return [steps[key].title + ' · ' + detail];
  });
}

export function stageOverview(item, today, rulesConfig = null) {
  const rules = rulesConfig || resolveJurisdictionConfig(item.area, item.customRules, today);
  const keys = Object.keys(steps);
  return keys.map((key) => {
    const spec = steps[key];
    const stageProgress = progress(item, key);
    const configuredOffice = rules.stageAuthorities?.[key];
    const latestOffice = stageProgress.last?.destination || stageProgress.last?.office || configuredOffice?.office || 'Other or unknown office';

    const upstreamDependencies = spec.needs.map((depKey) => {
      const depProgress = progress(item, depKey);
      let state = 'pending';
      let summaryText = 'No update logged yet';
      if (depProgress.closed) {
        state = 'closed';
        summaryText = 'Closed in personal log';
      } else if (depProgress.notices.length) {
        state = 'notice';
        summaryText = 'Open notice: ' + depProgress.notices.map((n) => n.requirement).join(', ');
      } else if (depProgress.pending.length) {
        state = 'awaiting_receipt';
        summaryText = 'Awaiting acknowledgement (' + depProgress.pending.length + ')';
      } else if (depProgress.last) {
        state = 'active';
        summaryText = actions[depProgress.last.type] + ' (' + depProgress.last.date + ')';
      }
      return {
        key: depKey,
        title: steps[depKey].title,
        state,
        summaryText,
      };
    });

    const downstreamImpacts = keys
      .filter((otherKey) => steps[otherKey].needs.includes(key))
      .map((otherKey) => ({ key: otherKey, title: steps[otherKey].title }));

    return {
      key,
      ...spec,
      progress: stageProgress,
      statusText: status(item, key, today),
      responsibleOffice: latestOffice,
      configuredOffice: configuredOffice?.office || 'Other or unknown office',
      roleNote: configuredOffice?.roleNote || '',
      upstreamDependencies,
      downstreamImpacts,
    };
  });
}

export function followUp(item, step) {
  const { last, pending, notices, closed } = progress(item, step);
  if (closed) return 'Please confirm where the final record for this step can be obtained.';
  if (notices.length) {
    return (
      'Please confirm what remains outstanding for ' +
      notices.map((e) => e.requirement.toLowerCase() + ' (notice dated ' + e.date + ')').join(', ') +
      ' and how to respond securely.'
    );
  }
  if (last?.type === 'handoff') return 'Please confirm whether the receiving office recorded the transfer dated ' + last.date + '.';
  if (pending.length) {
    return (
      'Please confirm receipt of correspondence dated ' +
      [...new Set(pending.map((e) => e.date))].join(', ') +
      ' and the current status.'
    );
  }
  return steps[step].question;
}

export function status(item, step, today) {
  const { last } = progress(item, step);
  if (!last) return 'No update recorded';
  const age = daysBetween(last.date, today);
  return [
    actions[last.type],
    last.destination || last.office,
    last.date,
    age >= 0 && last.type !== 'close' && age + ' day(s) since last entry',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function checklist(item, step) {
  const rows = [
    'Confirm the scheme, jurisdiction and office holding the file',
    ...[...steps[step].needs, step].map((key) => steps[key].evidence),
    'Keep acknowledgement and response copies privately',
    'Remove identifiers before sharing',
  ];
  for (const key of Object.keys(steps)) {
    for (const notice of progress(item, key).notices) rows.push(notice.id + ' · Check requested item — ' + notice.requirement);
  }
  return rows;
}

export function checklistWithRequirements(item, step, today, rulesConfig = null) {
  const rules = rulesConfig || resolveJurisdictionConfig(item.area, item.customRules, today);
  const sources = sourcesFor(item.area, today, item.flagged, directory, {
    staleAfterDays: rules.staleAfterDays,
    customSources: rules.customSources,
  });
  const firstVerifiedSource = sources.find((row) => !row.warning && row.url);
  const rows = checklist(item, step);
  return rows.map((label) => {
    if (label === 'Confirm the scheme, jurisdiction and office holding the file') {
      return {
        label,
        type: 'conditional',
        condition: 'always confirm the local circular or office before submitting or following up',
        source: firstVerifiedSource ? { name: firstVerifiedSource.title, url: firstVerifiedSource.url } : null,
      };
    }
    if (label === 'Keep acknowledgement and response copies privately' || label === 'Remove identifiers before sharing') {
      return {
        label,
        type: 'optional',
        condition: null,
        source: null,
      };
    }
    if (/^E\d+\s·\sCheck requested item/.test(label)) {
      return {
        label,
        type: 'conditional',
        condition: 'listed in a user-logged clarification notice; verify exact wording on the written notice',
        source: null,
      };
    }
    if (firstVerifiedSource && !rules.isCustom) {
      return {
        label,
        type: 'unverified',
        condition: null,
        source: null,
      };
    }
    return {
      label,
      type: 'unverified',
      condition: null,
      source: null,
    };
  });
}

export function searchWorkspace(query, item, today, rulesConfig = null) {
  const needle = sanitizePlainText(String(query || ''), { max: 120, multiline: false }).toLowerCase();
  const rules = rulesConfig || resolveJurisdictionConfig(item.area, item.customRules, today);
  const stages = stageOverview(item, today, rules);
  const sources = sourcesFor(item.area, today, item.flagged, directory, {
    staleAfterDays: rules.staleAfterDays,
    customSources: rules.customSources,
  });
  const docCategories = [...new Set([...(rules.documentCategories || []), ...requirements])];
  const historyRows = chronological(item);

  const matchText = (...parts) =>
    !needle || parts.filter(Boolean).join(' ').toLowerCase().includes(needle);

  const matchedStages = stages.filter((s) =>
    matchText(s.title, s.evidence, s.question, s.responsibleOffice, s.roleNote, s.statusText)
  );
  const matchedActors = actors.filter((a) =>
    matchText(a.office, a.role, a.typicalStages.map((k) => steps[k]?.title).join(' '))
  );
  const matchedDocuments = docCategories.filter((doc) => matchText(doc));
  const matchedSources = sources.filter((src) =>
    matchText(src.title, src.authority, src.scope, src.guidance, src.warning, src.url)
  );
  const matchedHistory = historyRows.filter((ev) => matchText(eventText(ev)));
  const matchedNotes = item.notes
    .map((note, index) => ({ ...note, index }))
    .filter((note) => matchText(note.kind, note.text, note.day));

  const totalMatches =
    matchedStages.length +
    matchedActors.length +
    matchedDocuments.length +
    matchedSources.length +
    matchedHistory.length +
    matchedNotes.length;

  return {
    query: needle,
    matchedStages,
    matchedActors,
    matchedDocuments,
    matchedSources,
    matchedHistory,
    matchedNotes,
    totalMatches,
  };
}

export function exportChecklistText(item, step, today) {
  const rules = resolveJurisdictionConfig(item.area, item.customRules, today);
  const rows = checklist(item, step);
  return [
    'Social Pension Preparation Checklist · ' + today,
    'Jurisdiction: ' + rules.label,
    'Rule source: ' + rules.provenanceLabel,
    'Focus stage: ' + steps[step].title,
    'Privacy reminder: Keep identifiers, Aadhaar numbers, OTPs, and bank passwords out of exported notes.',
    '',
    ...rows.map((row) => (item.checks.includes(row) ? '[x] ' : '[ ] ') + row),
    '',
    'This checklist is a resident preparation aid only. Final decisions remain with the competent public authority.',
  ].join('\n');
}

export function summary(item, step, today) {
  const rules = resolveJurisdictionConfig(item.area, item.customRules, today);
  const sources = sourcesFor(item.area, today, item.flagged, directory, {
    staleAfterDays: rules.staleAfterDays,
    customSources: rules.customSources,
  });
  const personalNotes = item.notes.filter((n) => n.kind === 'Personal note');
  const communityNotes = item.notes.filter((n) => n.kind === 'Community observation');
  const flaggedEntries = Object.entries(item.sourceReports || {});

  return [
    'Social pension enquiry · ' + today,
    rules.label,
    'Jurisdiction rule provenance · ' + rules.provenanceLabel,
    'Focus · ' + steps[step].title + ' (' + (rules.stageAuthorities?.[step]?.office || 'Confirm office') + ')',
    'Resident preparation only. No filing or entitlement decision. Final decisions remain with the competent public authority.',
    '',
    'Draft for the responsible office',
    followUp(item, step),
    ...dependencies(item, step).map((row) => 'Please clarify the related record — ' + row + '.'),
    '',
    'Preparation checklist',
    ...checklist(item, step).map((row) => (item.checks.includes(row) ? '[x] ' : '[ ] ') + row),
    '',
    'User-reported events · unverified',
    ...(item.history.length ? chronological(item).map(eventText) : ['No events recorded']),
    '',
    'Personal notes · unverified',
    ...(personalNotes.length ? personalNotes.map((n) => n.day + ' · ' + n.text) : ['No personal notes recorded']),
    '',
    'Community observations · unverified (not official findings)',
    ...(communityNotes.length ? communityNotes.map((n) => n.day + ' · ' + n.text) : ['No community observations recorded']),
    '',
    'Official references',
    ...(sources.length ? sources.map(citation) : ['Local route unverified. Confirm with the pension office.']),
    ...(flaggedEntries.length
      ? [
          '',
          'Source correction / unavailability flags (user-reported)',
          ...flaggedEntries.map(([id, info]) => id + ' · ' + (info.day || today) + ' · ' + info.reason),
        ]
      : []),
    '',
    'Correction and escalation routes',
    rules.correctionRoute.exists
      ? 'Correction: ' + rules.correctionRoute.title + ' — ' + rules.correctionRoute.instructions + (rules.correctionRoute.url ? ' (' + rules.correctionRoute.url + ')' : '')
      : 'Correction: No verified route preloaded. ' + rules.correctionRoute.instructions,
    rules.escalationRoute.exists
      ? 'Escalation: ' + rules.escalationRoute.title + ' — ' + rules.escalationRoute.instructions + (rules.escalationRoute.url ? ' (' + rules.escalationRoute.url + ')' : '')
      : 'Escalation: No verified route preloaded. ' + rules.escalationRoute.instructions,
  ].join('\n');
}
