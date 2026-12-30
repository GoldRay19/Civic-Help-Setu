import {
  AUTHORITY_LEVELS,
  CHECKLIST,
  CONCERNS,
  DOCUMENT_PREP_BY_CONCERN,
  ESCALATION_OPTIONS,
  GOVERNANCE_TIERS,
  LOCAL_AREAS,
  PRIVACY_REMINDERS,
  REGIONS,
  ROUTES,
  RULE_VERSION,
  SOURCES,
  STAGE_GUIDES,
  STAGES,
} from './catalog.js';

export const REFRESH_DAYS = 180;

export const WARNING_DAYS = 150;

const HOSTS = new Set([
  'www.mha.gov.in',
  'sachet.ndma.gov.in',
  'cpcb.gov.in',
  'pgportal.gov.in',
  'www.india.gov.in',
  'mpcb.gov.in',
  'www.tnpcb.gov.in',
  'gpcb.gujarat.gov.in',
  'kspcb.karnataka.gov.in',
  'dpcc.delhigovt.nic.in',
  'www.uppcb.up.gov.in',
  'labour.delhi.gov.in',
  'sdma.maharashtra.gov.in',
  'www.sdma.up.gov.in',
  'labour.maharashtra.gov.in',
  'dm.mcgm.gov.in',
]);

const HOSTS = new Set(['www.mha.gov.in', 'www.india.gov.in', 'mpcb.gov.in', 'www.tnpcb.gov.in', 'labour.delhi.gov.in', 'sdma.maharashtra.gov.in', 'www.sdma.up.gov.in', 'labour.maharashtra.gov.in', 'dm.mcgm.gov.in', 'cpcb.gov.in', 'mpcz.gov.in', 'kspcb.karnataka.gov.in']);


function dayNumber(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 : NaN;
}

function hasSafeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' && HOSTS.has(url.hostname) && !url.username && !url.password && !url.port;
  } catch {
    return false;
  }
}

export function sourceState(source, today, conflict = false) {
  if (conflict || source?.conflicting === true) return 'conflicting';
  if (!source) return 'unavailable';
  const age = dayNumber(today) - dayNumber(source.verified);
  if (
    !hasSafeOfficialUrl(source.url) ||
    !source.title ||
    !source.authority ||
    !source.geography ||
    !source.version ||
    !Number.isFinite(age) ||
    age < 0 ||
    (source.published != null &&
      (!Number.isFinite(dayNumber(source.published)) || dayNumber(source.published) > dayNumber(source.verified)))
  ) {
    return 'unverified';
  }
  return age > REFRESH_DAYS ? 'stale' : 'verified';
}

export function sourceFreshnessMeta(source, today, conflict = false) {
  const status = sourceState(source, today, conflict);
  const rawAge = source ? dayNumber(today) - dayNumber(source.verified) : NaN;
  const ageDays = Number.isFinite(rawAge) && rawAge >= 0 ? Math.floor(rawAge) : null;
  const safeUrl = Boolean(source && hasSafeOfficialUrl(source.url));
  const isNearStale = status === 'verified' && ageDays !== null && ageDays >= WARNING_DAYS;
  const daysRemaining = ageDays !== null ? Math.max(0, REFRESH_DAYS - ageDays) : null;

  let explanation = 'Checked within the 180-day review window.';
  if (status === 'conflicting') {
    explanation = source?.conflictReason || 'Conflicting authority guidance is under review. Link withheld until reconciled.';
  } else if (status === 'stale') {
    explanation = `Outdated: last checked ${ageDays} days ago (over ${REFRESH_DAYS}-day limit). Re-verify directly on the official portal before relying.`;
  } else if (status === 'unverified') {
    explanation = 'Source metadata or host validation failed. Link withheld pending maintainer review.';
  } else if (status === 'unavailable') {
    explanation = 'No verified source is mapped for this selection. Use the official directory to confirm the responsible office.';
  } else if (isNearStale) {
    explanation = `Verified ${ageDays} days ago; due for re-verification within ${daysRemaining} days.`;
  }

  return {
    status,
    ageDays,
    isNearStale,
    daysRemaining,
    safeUrl,
    linkAllowed: status === 'verified',
    displayUrl: safeUrl ? source.url : null,
    ruleVersion: source?.ruleVersion || RULE_VERSION,
    level: AUTHORITY_LEVELS.includes(source?.level) ? source.level : 'Unspecified',
    explanation,
  };
}

export function validateChoices(values = {}) {
  const errors = {};
  if (!['Immediate danger', 'No immediate danger', 'Unsure'].includes(values.urgency)) {
    errors.urgency = 'Choose the current safety situation.';
  }
  if (!REGIONS.includes(values.region)) errors.region = 'Choose a state or territory.';
  if (!CONCERNS.includes(values.concern)) errors.concern = 'Choose a concern type.';
  if (!STAGES.includes(values.stage)) errors.stage = 'Choose a follow-up stage.';
  if (values.localArea && !LOCAL_AREAS.includes(values.localArea)) {
    errors.localArea = 'Choose a listed local area.';
  }
  return errors;
}

function hydrateSource(id, source, today, conflicts) {
  if (!source) {
    return {
      id,
      title: 'Source unavailable',
      authority: 'Not mapped',
      level: 'Unspecified',
      geography: 'Not mapped',
      version: 'Unknown',
      ruleVersion: RULE_VERSION,
      published: null,
      verified: null,
      url: '',
      status: 'unavailable',
      meta: sourceFreshnessMeta(null, today, false),
    };
  }
  const meta = sourceFreshnessMeta(source, today, conflicts.includes(id));
  return {
    ...source,
    id,
    status: meta.status,
    ruleVersion: meta.ruleVersion,
    level: meta.level,
    meta,
  };
}

function buildGovernanceTiers(values, kind, primaryRecord, today, sources, conflicts) {
  const isMumbai = kind === 'local' && values.region === 'Maharashtra' && values.localArea === 'Mumbai municipal area';
  const districtSourceId = values.region === 'Maharashtra' ? 'maDistrict' : values.region === 'Uttar Pradesh' ? 'upDistrict' : 'directory';
  const stateFallbackId = kind === 'workplace'
    ? (ROUTES[values.region]?.workplace || ROUTES[values.region]?.pollution)
    : (ROUTES[values.region]?.pollution || ROUTES[values.region]?.workplace);

  const localSource = isMumbai && sources.mumbai ? hydrateSource('mumbai', sources.mumbai, today, conflicts) : null;
  const districtSource = sources[districtSourceId] ? hydrateSource(districtSourceId, sources[districtSourceId], today, conflicts) : null;
  const stateSource = stateFallbackId && sources[stateFallbackId] && sources[stateFallbackId].geography === values.region
    ? hydrateSource(stateFallbackId, sources[stateFallbackId], today, conflicts)
    : null;
  const centralSource = sources.cpcb ? hydrateSource('cpcb', sources.cpcb, today, conflicts) : hydrateSource('directory', sources.directory, today, conflicts);

  return GOVERNANCE_TIERS.map((tier) => {
    if (tier.level === 'Central') {
      return {
        ...tier,
        roleStatus: 'National framework & directory',
        matchedAuthority: centralSource.authority,
        source: centralSource,
      };
    }
    if (tier.level === 'State') {
      return {
        ...tier,
        roleStatus: stateSource ? 'Mapped starting point' : 'Not mapped — check CPCB/national directory',
        matchedAuthority: stateSource ? stateSource.authority : 'Jurisdictional SPCB/PCC or Labour Safety Directorate',
        source: stateSource || hydrateSource('cpcb', sources.cpcb, today, conflicts),
      };
    }
    if (tier.level === 'District') {
      const districtMatched = districtSource && districtSource.id !== 'directory' && districtSource.geography === values.region;
      return {
        ...tier,
        roleStatus: districtMatched ? 'Mapped DDMA overview' : 'Confirm district office via directory',
        matchedAuthority: districtMatched ? districtSource.authority : 'District Collector / DDMA (verify locally)',
        source: districtMatched ? districtSource : hydrateSource('directory', sources.directory, today, conflicts),
      };
    }
    return {
      ...tier,
      roleStatus: localSource
        ? 'Mapped municipal reference'
        : (primaryRecord?.id === 'mumbai' ? 'Mapped municipal reference' : 'Local body varies — verify ward or panchayat office'),
      matchedAuthority: localSource ? localSource.authority : 'Municipal Corporation / Ward Office / Gram Panchayat',
      source: localSource || hydrateSource('directory', sources.directory, today, conflicts),
    };
  });
}

export function resolveGuide(values = {}, today, sources = SOURCES, conflicts = []) {
  if (['Immediate danger', 'Unsure'].includes(values.urgency)) {
    return { state: 'urgent', sources: [], tiers: [], documents: [], escalationPaths: [], dataNotices: [], ruleVersion: RULE_VERSION };
  }
  if (Object.keys(validateChoices(values)).length) {
    return {
      state: 'incomplete',
      sources: [],
      tiers: [],
      documents: [],
      escalationPaths: [],
      dataNotices: [{ level: 'incomplete', message: 'Complete all required selections before guidance can be resolved.' }],
      ruleVersion: RULE_VERSION,
    };
  }

  const kind = values.concern === CONCERNS[0]
    ? 'pollution'
    : values.concern === CONCERNS[1]
      ? 'workplace'
      : values.concern === CONCERNS[2]
        ? 'local'
        : 'district';

  const mapping = ROUTES[values.region] || {};
  const local = kind === 'local' && values.region === 'Maharashtra' && values.localArea === 'Mumbai municipal area';
  const id = local ? 'mumbai' : mapping[kind] || (kind === 'local' ? mapping.district : undefined);
  const entry = id ? sources[id] : null;
  const expectedGeography = local ? 'Mumbai municipal area, Maharashtra' : values.region;
  const matches = Boolean(entry && entry.geography === expectedGeography);
  const primary = matches ? hydrateSource(id, entry, today, conflicts) : null;
  const status = primary ? primary.status : 'unavailable';

  const directory = hydrateSource('directory', sources.directory, today, conflicts);
  const cpcb = sources.cpcb ? hydrateSource('cpcb', sources.cpcb, today, conflicts) : null;
  const records = primary ? [primary, directory] : [directory];
  if (kind === 'pollution' && cpcb && !records.some((record) => record.id === 'cpcb')) {
    records.push(cpcb);
  }

  const dataNotices = [];
  if (entry && !matches) {
    dataNotices.push({
      level: 'conflicting',
      message: `Geography mismatch detected for ${id}: expected "${expectedGeography}" but found "${entry.geography}". Source withheld.`,
    });
  }
  if (status === 'conflicting') {
    dataNotices.push({
      level: 'conflicting',
      message: primary.meta.explanation,
    });
  } else if (status === 'stale') {
    dataNotices.push({
      level: 'stale',
      message: primary.meta.explanation,
    });
  } else if (status === 'unverified') {
    dataNotices.push({
      level: 'unverified',
      message: primary.meta.explanation,
    });
  } else if (status === 'unavailable') {
    dataNotices.push({
      level: 'unavailable',
      message: 'No jurisdiction-specific source is currently mapped for this combination. Use the verified national directory instead of assuming a local contact.',
    });
  } else if (primary?.meta.isNearStale) {
    dataNotices.push({
      level: 'near-stale',
      message: primary.meta.explanation,
    });
  }

  if (values.concern === CONCERNS[2] && !local) {
    dataNotices.push({
      level: 'info',
      message: 'Municipal corporation, ward office, and Gram Panchayat responsibilities vary locally. Verify which local office serves your area.',
    });
  }

  const tiers = buildGovernanceTiers(values, kind, primary, today, sources, conflicts);
  const documents = {
    safetyAndFacts: CHECKLIST,
    concernSpecific: DOCUMENT_PREP_BY_CONCERN[values.concern] || [],
    privacy: PRIVACY_REMINDERS,
  };
  const escalationPaths = ESCALATION_OPTIONS.map((option) => ({
    ...option,
    source: hydrateSource(option.sourceId, sources[option.sourceId], today, conflicts),
  }));

  return {
    state: status,
    sources: records,
    kind,
    region: values.region,
    ruleVersion: RULE_VERSION,
    tiers,
    documents,
    stageGuide: STAGE_GUIDES[values.stage] || STAGE_GUIDES[STAGES[0]],
    escalationPaths,
    dataNotices,
  };
}

function stripControlChars(value) {
  return [...value]
    .filter((char) => {
      const code = char.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    })
    .join('');
}

export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  return stripControlChars(input)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]')
    .trim();
}

export function getChecklistItems(concern) {
  const concernItems = DOCUMENT_PREP_BY_CONCERN[concern] || [];
  return [
    ...CHECKLIST.map((text, index) => ({ id: 'core-' + index, group: 'Safety and facts', text })),
    ...concernItems.map((text, index) => ({ id: 'doc-' + index, group: 'Observation and document prep', text })),
    ...PRIVACY_REMINDERS.map((text, index) => ({ id: 'priv-' + index, group: 'Privacy and redaction', text })),
  ];
}

export function buildChecklist(values = {}, checked = {}, today, sources = SOURCES, conflicts = []) {
  const guide = resolveGuide(values, today, sources, conflicts);
  if (guide.state === 'incomplete' || guide.state === 'urgent') return '';
  const safeSources = guide.sources.filter((source) => source.status === 'verified');
  const flaggedSources = guide.sources.filter((source) => source.status !== 'verified');
  const coreLines = CHECKLIST.map((item, index) => (checked[index] || checked['core-' + index] ? '[x] ' : '[ ] ') + item);
  const concernLines = (guide.documents?.concernSpecific || []).map(
    (item, index) => (checked['doc-' + index] ? '[x] ' : '[ ] ') + item,
  );
  const privacyLines = PRIVACY_REMINDERS.map(
    (item, index) => (checked['priv-' + index] ? '[x] ' : '[ ] ') + item,
  );

  return [
    'Industrial hazard reporting preparation — ' + today,
    'Rule version: ' + guide.ruleVersion,
    'Area: ' + values.region + (values.region === 'Maharashtra' && values.concern === CONCERNS[2] && values.localArea ? ' / ' + values.localArea : '') + ' | Concern: ' + values.concern + ' | Stage: ' + values.stage,
    'Source status: ' + guide.state,
    'This is a personal preparation checklist. No report has been submitted and no government service is delivered or approved by Civic Help Setu.',
    'Stage context: ' + guide.stageGuide.statusLabel,
    '--- Safety and facts ---',
    ...coreLines,
    '--- Observation and document prep ---',
    ...concernLines,
    '--- Privacy and redaction ---',
    ...privacyLines,
    '--- Official references (verified only) ---',
    ...safeSources.map((source) => `${source.level} | ${source.title} | ${source.authority} | ${source.geography} | ${source.url} | Checked ${source.verified} | Rule ${source.ruleVersion}`),
    ...(flaggedSources.length
      ? [
          '--- Flagged references (verify directly) ---',
          ...flaggedSources.map((source) => `${source.title} | Status: ${source.status} | Checked ${source.verified || 'unknown'} | Link withheld`),
        ]
      : []),
  ].join('\n');
}

export function buildCorrectionReport({ sourceId, issueType, region, sources = SOURCES, today, conflicts = [] } = {}) {
  const safeRegion = REGIONS.includes(region) ? region : 'Not specified';
  const allowedIssue = typeof issueType === 'string' && issueType.length > 0 && issueType.length <= 80
    ? redactSensitiveText(issueType)
    : 'Not specified';
  const entry = Object.prototype.hasOwnProperty.call(sources, sourceId) ? sources[sourceId] : null;
  const meta = sourceFreshnessMeta(entry, today, Boolean(sourceId && conflicts.includes(sourceId)));
  const publicUrl = meta.safeUrl ? entry.url : 'URL invalid or withheld';

  return [
    'PUBLIC SOURCE CORRECTION REPORT (PRIVACY-SAFE)',
    'Rule version: ' + RULE_VERSION,
    'Prepared date: ' + (today || 'unknown'),
    'Source ID: ' + (entry ? sourceId : 'Not specified'),
    'Authority: ' + (entry?.authority || 'Not specified'),
    'Level: ' + (entry ? meta.level : 'Not specified'),
    'Jurisdiction: ' + safeRegion,
    'Public source URL: ' + publicUrl,
    'Last verified date: ' + (entry?.verified || 'unknown'),
    'Freshness status: ' + meta.status,
    'Issue type: ' + allowedIssue,
    'Reminder: Do NOT attach personal details, names, addresses, or incident evidence to the public issue tracker.',
  ].join('\n');
}
