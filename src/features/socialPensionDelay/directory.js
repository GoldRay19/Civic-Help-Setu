import { hasForbiddenPensionPII } from '../../services/jeevanPramaanReadinessService.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DEFAULT_STALE_DAYS = 90;

const kerala = ['local', 'sevana'];
const delhi = ['assistance', 'districts', 'circular', 'grievance'];

export const areas = {
  delhi: {
    label: 'Delhi · Old Age Assistance',
    jurisdictionType: 'state_ut',
    provenance: 'official_directory',
    staleAfterDays: DEFAULT_STALE_DAYS,
    sources: delhi,
    stageAuthorities: {
      application: {
        office: 'Application counter',
        roleNote: 'Verify the active Delhi Social Welfare portal or receiving counter before submitting.',
      },
      verification: {
        office: 'District welfare office',
        roleNote: 'District Social Welfare Officer handles verification; confirm constituency-to-district mapping first.',
      },
      decision: {
        office: 'District welfare office',
        roleNote: 'District Social Welfare Officer handles sanction and deficiency memo resolution.',
      },
      payment: {
        office: 'District welfare office',
        roleNote: 'District Social Welfare Officer handles payment processing; confirm any return status with Bank.',
      },
    },
    documentCategories: [
      'Application copy and dated receipt',
      'Age evidence',
      'Residence evidence',
      'Income declaration',
      'Deficiency memo or district mapping clarification',
      'Written decision or status update',
      'Redacted payment or bank return record',
    ],
    correctionRoute: {
      exists: true,
      title: 'Deficiency clarification and district mapping check',
      authority: 'Department of Social Welfare, GNCT of Delhi',
      sourceId: 'circular',
      url: 'https://www.socialwelfare.delhi.gov.in/sites/default/files/Social/circulars-orders/scan_0027.pdf',
      instructions:
        'Check constituency-to-district mapping in the District Social Welfare directory. Circular points 4 and 8 describe deficiency memos and transfer to the correct district; verify current applicability.',
    },
    escalationRoute: {
      exists: true,
      title: 'CM Jan Sunwai Portal (service grievance)',
      authority: 'Government of NCT of Delhi',
      sourceId: 'grievance',
      url: 'https://cmjansunwai.delhi.gov.in/',
      instructions:
        'Use the Delhi grievance portal for service complaints after confirming the department. Confirm any formal statutory appeal route separately.',
    },
  },
  rural: {
    label: 'Kerala · Indira Gandhi National Old Age Pension · Grama Panchayat',
    jurisdictionType: 'panchayat',
    provenance: 'official_directory',
    staleAfterDays: DEFAULT_STALE_DAYS,
    sources: kerala,
    stageAuthorities: {
      application: {
        office: 'Local body',
        roleNote: 'Grama Panchayat Secretary receives the application.',
      },
      verification: {
        office: 'Verification office',
        roleNote: 'Village Extension Officer or secretary-appointed officer conducts enquiry.',
      },
      decision: {
        office: 'Local body',
        roleNote: 'Grama Panchayat handles the sanction/decision step.',
      },
      payment: {
        office: 'Payment office',
        roleNote: 'Check local body disbursement record and Sevana pension search on the official site.',
      },
    },
    documentCategories: [
      'Application copy and dated receipt',
      'Age evidence',
      'Residence evidence',
      'Income declaration',
      'Village Extension Officer enquiry notice or report',
      'Written decision or sanction update',
      'Sevana payment search note (checked on official portal only)',
    ],
    correctionRoute: {
      exists: true,
      title: 'Grama Panchayat Secretary & Sevana record check',
      authority: 'Local Self Government Department, Kerala',
      sourceId: 'sevana',
      url: 'https://welfarepension.lsgkerala.gov.in/DBTPensionersSearch.aspx',
      instructions:
        'Check payment status only on the official Sevana portal and ask the Grama Panchayat Secretary to explain any missing or inconsistent entry.',
    },
    escalationRoute: {
      exists: true,
      title: 'District Collector appeal route',
      authority: 'Local Self Government Department, Kerala',
      sourceId: 'local',
      url: 'https://lsgkerala.gov.in/en/welfarepension/iop',
      instructions:
        'The department page lists the District Collector for appeals. Confirm current appeal format, timelines, and office procedure directly.',
    },
  },
  urban: {
    label: 'Kerala · Indira Gandhi National Old Age Pension · Municipality or Corporation',
    jurisdictionType: 'municipality',
    provenance: 'official_directory',
    staleAfterDays: DEFAULT_STALE_DAYS,
    sources: kerala,
    stageAuthorities: {
      application: {
        office: 'Local body',
        roleNote: 'Municipality or Corporation Secretary receives the application.',
      },
      verification: {
        office: 'Verification office',
        roleNote: 'Revenue Inspector or secretary-appointed officer conducts enquiry.',
      },
      decision: {
        office: 'Local body',
        roleNote: 'Municipality or Corporation handles the sanction/decision step.',
      },
      payment: {
        office: 'Payment office',
        roleNote: 'Check local body disbursement record and Sevana pension search on the official site.',
      },
    },
    documentCategories: [
      'Application copy and dated receipt',
      'Age evidence',
      'Residence evidence',
      'Income declaration',
      'Revenue Inspector enquiry notice or report',
      'Written decision or sanction update',
      'Sevana payment search note (checked on official portal only)',
    ],
    correctionRoute: {
      exists: true,
      title: 'Municipality / Corporation Secretary & Sevana record check',
      authority: 'Local Self Government Department, Kerala',
      sourceId: 'sevana',
      url: 'https://welfarepension.lsgkerala.gov.in/DBTPensionersSearch.aspx',
      instructions:
        'Check payment status only on the official Sevana portal and ask the Municipality or Corporation Secretary to explain any missing or inconsistent entry.',
    },
    escalationRoute: {
      exists: true,
      title: 'District Collector appeal route',
      authority: 'Local Self Government Department, Kerala',
      sourceId: 'local',
      url: 'https://lsgkerala.gov.in/en/welfarepension/iop',
      instructions:
        'The department page lists the District Collector for appeals. Confirm current appeal format, timelines, and office procedure directly.',
    },
  },
  other: {
    label: 'Other scheme or uncertain jurisdiction',
    jurisdictionType: 'uncertain',
    provenance: 'official_directory',
    staleAfterDays: DEFAULT_STALE_DAYS,
    sources: [],
    stageAuthorities: {
      application: {
        office: 'Other or unknown office',
        roleNote: 'Confirm the receiving office from your State/UT scheme portal or receipt.',
      },
      verification: {
        office: 'Other or unknown office',
        roleNote: 'Confirm which block, municipal, revenue, or welfare office handles enquiry.',
      },
      decision: {
        office: 'Other or unknown office',
        roleNote: 'Confirm which sanctioning committee or district office issues the written decision.',
      },
      payment: {
        office: 'Other or unknown office',
        roleNote: 'Confirm the disbursing treasury or bank reconciliation channel.',
      },
    },
    documentCategories: [
      'Application copy and dated receipt',
      'Age evidence',
      'Residence evidence',
      'Income declaration',
      'Enquiry or clarification notice',
      'Written decision copy',
      'Redacted payment or return status record',
    ],
    correctionRoute: {
      exists: false,
      title: 'Official correction route not preloaded',
      authority: 'Competent State/UT Pension Authority',
      sourceId: null,
      url: '',
      instructions:
        'No local correction route is verified for this jurisdiction. Check services.india.gov.in or your receipt to identify the administering office.',
    },
    escalationRoute: {
      exists: false,
      title: 'Official escalation route not preloaded',
      authority: 'Competent Appellate or Grievance Authority',
      sourceId: null,
      url: '',
      instructions:
        'Do not assume an appeal deadline or authority. Look up the State/UT department on india.gov.in or check whether CPGRAMS (pgportal.gov.in) accepts matters for that department.',
    },
  },
};

// A website update is distinct from the issue date or commencement of a rule.
const reviewed = { published: null, effective: null, checked: '2026-12-26' };
const socialWelfare = { ...reviewed, authority: 'Department of Social Welfare, GNCT of Delhi', scope: 'Delhi' };
export const directory = {
  assistance: {
    ...socialWelfare,
    title: 'Financial Assistance Schemes · Old Age Assistance',
    url: 'https://socialwelfare.delhi.gov.in/social/financial-assistance-schemes',
    guidance:
      'The District Social Welfare Officer handles verification, sanction and payment. The scheme page lists residence and age evidence and an income declaration. Ask the office how to report a change of address or bank details securely.',
  },
  districts: {
    ...socialWelfare,
    title: 'District Social Welfare Addresses and Constituencies',
    updated: '2026-12-23',
    url: 'https://socialwelfare.delhi.gov.in/social/district-social-welfare-addresses-and-constituencies',
    guidance: 'Look up the constituency and confirm which district office holds the application before requesting a correction.',
  },
  circular: {
    ...socialWelfare,
    title: 'Circular · Old Age Assistance applications (PDF)',
    published: '2024-11-29',
    url: 'https://www.socialwelfare.delhi.gov.in/sites/default/files/Social/circulars-orders/scan_0027.pdf',
    guidance:
      'Historical application round only. Points 4 and 8 describe a deficiency memo for missing information and transfer to the correct district for a mapping error. Check whether this circular applies to your case.',
  },
  grievance: {
    ...reviewed,
    authority: 'Government of NCT of Delhi',
    scope: 'Delhi',
    title: 'CM Jan Sunwai Portal',
    url: 'https://cmjansunwai.delhi.gov.in/',
    guidance:
      'For a service complaint, check the department on the Delhi grievance portal. It offers complaint registration and tracking. Confirm any formal appeal route separately.',
  },
  local: {
    ...reviewed,
    title: 'Indira Gandhi National Old Age Pension',
    updated: '2026-12-26',
    authority: 'Local Self Government Department, Kerala',
    scope: 'Kerala',
    url: 'https://lsgkerala.gov.in/en/welfarepension/iop',
    guidance:
      'The local body handles the application and pension process. The department lists the District Collector for appeals. Confirm the current procedure and applicable dates directly before relying on it.',
    variations: {
      rural: 'Apply through the Grama Panchayat Secretary. The page describes enquiry by the Village Extension Officer or a secretary-appointed officer.',
      urban: 'Apply through the Municipality or Corporation Secretary. The page describes enquiry by the Revenue Inspector or a secretary-appointed officer.',
    },
  },
  sevana: {
    ...reviewed,
    title: 'Sevana Pension · പെൻഷൻ തിരച്ചിൽ (pension search)',
    authority: 'Government of Kerala · Sevana',
    scope: 'Kerala',
    url: 'https://welfarepension.lsgkerala.gov.in/DBTPensionersSearch.aspx',
    guidance:
      'This official lookup includes pension payment information. Use identifiers only on the official site. Ask the local body to explain any missing or inconsistent entry.',
  },
};

const SENSITIVE_CONFIG_PATTERN =
  /\b(?:otp|login|pin|password|passcode|mpin|cvv|token|aadhar|aadhaar|biometric|fingerprint|iris|account\s*number|ppo\s*(?:no|number)|ifsc)\b|\b\d{4,}\b|@/iu;

function cleanRuleString(value, max = 180) {
  if (typeof value !== 'string') return '';
  const normalized = value.trim().normalize('NFKC');
  const clean = sanitizePlainText(normalized, { max, multiline: false });
  if (clean !== normalized) {
    throw new Error('Remove HTML tags or control characters from jurisdiction rule text.');
  }
  if (hasForbiddenPensionPII(clean) || SENSITIVE_CONFIG_PATTERN.test(clean)) {
    throw new Error('Do not enter personal numbers, contact details, IDs, or credentials in jurisdiction rules.');
  }
  return clean;
}

export function isDay(day) {
  return (
    typeof day === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}

export const daysBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 86400000;

export function validateCustomSource(source, today, staleAfterDays = DEFAULT_STALE_DAYS) {
  if (!source || typeof source !== 'object') {
    throw new Error('Provide source details as an object.');
  }
  const title = cleanRuleString(source.title, 160);
  const authority = cleanRuleString(source.authority, 160);
  const scope = cleanRuleString(source.scope, 120);
  const guidance = cleanRuleString(source.guidance || '', 320);
  const rawUrl = typeof source.url === 'string' ? source.url.trim() : '';
  const cleanUrl = safeHttpUrl(rawUrl);

  if (!title || !authority || !scope) {
    throw new Error('Custom source requires an official title, issuing authority, and jurisdiction.');
  }
  if (!cleanUrl || cleanUrl !== rawUrl) {
    throw new Error('Custom source requires a valid http(s) URL without embedded credentials.');
  }
  const checked = typeof source.checked === 'string' ? source.checked.trim() : '';
  if (!isDay(checked) || !isDay(today) || checked > today) {
    throw new Error('Last-verified date must be a real YYYY-MM-DD date up to today.');
  }
  const published = source.published ? String(source.published).trim() : null;
  const effective = source.effective ? String(source.effective).trim() : null;
  const updated = source.updated ? String(source.updated).trim() : null;

  for (const [label, day] of [
    ['Publication date', published],
    ['Effective date', effective],
    ['Page updated date', updated],
  ]) {
    if (day != null && day !== '' && (!isDay(day) || day > checked)) {
      throw new Error(`${label} must be a real YYYY-MM-DD date on or before the last-verified date.`);
    }
  }

  const threshold = Number.isInteger(staleAfterDays) && staleAfterDays >= 7 && staleAfterDays <= 365
    ? staleAfterDays
    : DEFAULT_STALE_DAYS;
  const isAvailable = source.available !== false;
  const isStale = daysBetween(checked, today) > threshold;
  const isOfficialDomain = /^https:\/\/[\w.-]+\.(?:gov|nic)\.in(?:\/|$)/i.test(cleanUrl);
  const warnings = [
    !isAvailable && 'Source marked unavailable.',
    isStale && `Stale source (verified over ${threshold} days ago). Check for updated instructions.`,
    !isOfficialDomain && 'User-configured URL is outside .gov.in / .nic.in; confirm official ownership.',
  ].filter(Boolean);

  return {
    id: cleanRuleString(source.id || `custom-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`, 48) || 'custom-source',
    title,
    authority,
    scope,
    url: cleanUrl,
    published: published || null,
    effective: effective || null,
    updated: updated || null,
    checked,
    available: isAvailable,
    guidance: isAvailable && !isStale ? guidance : '',
    warning: warnings.join(' '),
    status: !isAvailable ? 'unavailable' : isStale ? 'stale' : 'verified',
    provenance: 'user_configured',
    isOfficialDomain,
  };
}

export function validateJurisdictionConfig(config, today) {
  if (!config || typeof config !== 'object') return null;

  const label = config.label ? cleanRuleString(config.label, 140) : '';
  const staleRaw = config.staleAfterDays ?? DEFAULT_STALE_DAYS;
  const staleAfterDays = Number(staleRaw);
  if (!Number.isInteger(staleAfterDays) || staleAfterDays < 7 || staleAfterDays > 365) {
    throw new Error('Staleness threshold must be a whole number between 7 and 365 days.');
  }

  const stageAuthorities = {};
  if (config.stageAuthorities && typeof config.stageAuthorities === 'object') {
    for (const [stageKey, entry] of Object.entries(config.stageAuthorities)) {
      if (!['application', 'verification', 'decision', 'payment'].includes(stageKey)) continue;
      if (!entry || typeof entry !== 'object') continue;
      const office = entry.office ? cleanRuleString(entry.office, 80) : '';
      const roleNote = entry.roleNote ? cleanRuleString(entry.roleNote, 200) : '';
      if (office || roleNote) {
        stageAuthorities[stageKey] = { office, roleNote };
      }
    }
  }

  let documentCategories;
  if (Array.isArray(config.documentCategories)) {
    const cleaned = config.documentCategories
      .map((item) => cleanRuleString(item, 100))
      .filter(Boolean);
    if (cleaned.length > 0) documentCategories = [...new Set(cleaned)];
  }

  let correctionRoute;
  if (config.correctionRoute && typeof config.correctionRoute === 'object') {
    const instructions = cleanRuleString(config.correctionRoute.instructions || '', 260);
    const title = cleanRuleString(config.correctionRoute.title || '', 120);
    const authority = cleanRuleString(config.correctionRoute.authority || '', 120);
    const rawUrl = typeof config.correctionRoute.url === 'string' ? config.correctionRoute.url.trim() : '';
    const url = rawUrl ? safeHttpUrl(rawUrl) : '';
    if (rawUrl && !url) {
      throw new Error('Correction route URL must be a valid http(s) address.');
    }
    if (title || instructions || url) {
      correctionRoute = {
        exists: Boolean(config.correctionRoute.exists),
        title: title || 'Configured correction route',
        authority: authority || 'Confirm with administering authority',
        sourceId: null,
        url,
        instructions: instructions || 'Verify the correction steps directly with the office.',
      };
    }
  }

  let escalationRoute;
  if (config.escalationRoute && typeof config.escalationRoute === 'object') {
    const instructions = cleanRuleString(config.escalationRoute.instructions || '', 260);
    const title = cleanRuleString(config.escalationRoute.title || '', 120);
    const authority = cleanRuleString(config.escalationRoute.authority || '', 120);
    const rawUrl = typeof config.escalationRoute.url === 'string' ? config.escalationRoute.url.trim() : '';
    const url = rawUrl ? safeHttpUrl(rawUrl) : '';
    if (rawUrl && !url) {
      throw new Error('Escalation route URL must be a valid http(s) address.');
    }
    if (title || instructions || url) {
      escalationRoute = {
        exists: Boolean(config.escalationRoute.exists),
        title: title || 'Configured escalation route',
        authority: authority || 'Confirm with administering authority',
        sourceId: null,
        url,
        instructions: instructions || 'Confirm official appeal rules and timelines separately.',
      };
    }
  }

  const customSources = Array.isArray(config.customSources)
    ? config.customSources.map((src) => validateCustomSource(src, today, staleAfterDays))
    : [];

  return {
    ...(label ? { label } : {}),
    staleAfterDays,
    ...(Object.keys(stageAuthorities).length ? { stageAuthorities } : {}),
    ...(documentCategories ? { documentCategories } : {}),
    ...(correctionRoute ? { correctionRoute } : {}),
    ...(escalationRoute ? { escalationRoute } : {}),
    customSources,
  };
}

export function resolveJurisdictionConfig(area, customRules = null, today = null) {
  const base = Object.hasOwn(areas, area) ? areas[area] : areas.other;
  if (!customRules) {
    return {
      ...base,
      area: Object.hasOwn(areas, area) ? area : 'other',
      isCustom: false,
      provenanceLabel: 'Official directory reference (verify current local notice)',
      customSources: [],
    };
  }
  const validated = today ? validateJurisdictionConfig(customRules, today) : customRules;
  const mergedStages = { ...base.stageAuthorities };
  if (validated.stageAuthorities) {
    for (const [k, v] of Object.entries(validated.stageAuthorities)) {
      mergedStages[k] = {
        office: v.office || mergedStages[k]?.office || 'Other or unknown office',
        roleNote: v.roleNote || mergedStages[k]?.roleNote || '',
      };
    }
  }
  return {
    ...base,
    area: Object.hasOwn(areas, area) ? area : 'other',
    label: validated.label || base.label,
    staleAfterDays: validated.staleAfterDays ?? base.staleAfterDays,
    stageAuthorities: mergedStages,
    documentCategories: validated.documentCategories || base.documentCategories,
    correctionRoute: validated.correctionRoute || base.correctionRoute,
    escalationRoute: validated.escalationRoute || base.escalationRoute,
    customSources: validated.customSources || [],
    isCustom: true,
    provenance: 'user_configured',
    provenanceLabel: 'User-configured jurisdiction rule (unverified — confirm with official circular)',
  };
}

export function sourcesFor(area, today, flagged = [], records = directory, options = {}) {
  if (!Object.hasOwn(areas, area)) return [];
  const staleAfterDays =
    Number.isInteger(options?.staleAfterDays) && options.staleAfterDays >= 7 && options.staleAfterDays <= 365
      ? options.staleAfterDays
      : areas[area].staleAfterDays || DEFAULT_STALE_DAYS;

  const builtIn = areas[area].sources.map((id) => {
    const expected = directory[id];
    const row = records?.[id];
    if (
      !row ||
      row.available === false ||
      !isDay(today) ||
      !isDay(row.checked) ||
      row.checked > today ||
      ['authority', 'scope', 'title', 'url'].some((k) => row[k] !== expected[k]) ||
      ['published', 'effective', 'updated'].some((k) => row[k] != null && (!isDay(row[k]) || row[k] > row.checked)) ||
      safeHttpUrl(row.url) !== row.url ||
      !/^https:\/\/[\w.-]+\.gov\.in\//.test(row.url)
    ) {
      return {
        id,
        title: expected.title,
        authority: expected.authority,
        scope: expected.scope,
        published: expected.published ?? null,
        effective: expected.effective ?? null,
        updated: expected.updated ?? null,
        checked: row?.checked ?? null,
        provenance: 'official_directory',
        status: 'unavailable',
        warning: 'Source unavailable or inconsistent. Confirm with the pension office.',
      };
    }
    const isFlagged = flagged.includes(id);
    const isStale = daysBetween(row.checked, today) > staleAfterDays;
    const warning = [
      isFlagged && 'Marked unavailable or disputed by you.',
      isStale && 'Stale source. Check for updated instructions.',
    ]
      .filter(Boolean)
      .join(' ');
    return {
      ...row,
      id,
      provenance: 'official_directory',
      status: isFlagged ? 'unavailable' : isStale ? 'stale' : 'verified',
      warning,
      guidance: warning ? '' : [row.variations?.[area], row.guidance].filter(Boolean).join(' '),
    };
  });

  const customSources = Array.isArray(options?.customSources)
    ? options.customSources.map((src) => {
        const isFlagged = flagged.includes(src.id);
        const warning = [isFlagged && 'Marked unavailable or disputed by you.', src.warning].filter(Boolean).join(' ');
        return {
          ...src,
          warning,
          status: isFlagged ? 'unavailable' : src.status,
          guidance: warning ? '' : src.guidance,
        };
      })
    : [];

  return [...builtIn, ...customSources];
}

export function citation(row) {
  return [
    row.title,
    row.authority,
    row.scope,
    row.url || 'Link unavailable',
    'Published ' + (row.published || 'unknown'),
    'Effective ' + (row.effective || 'unknown'),
    row.updated && 'Page updated ' + row.updated,
    'Last verified ' + (row.checked || 'unknown'),
    row.provenance === 'user_configured' && 'User-configured rule (unverified)',
    row.warning,
  ]
    .filter(Boolean)
    .join(' · ');
}
