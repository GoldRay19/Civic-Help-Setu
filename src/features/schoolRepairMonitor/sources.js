import { evaluateSourceProvenance } from '../government-school-building-safety/schemas/governmentSchoolBuildingSafetySchema.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

export const jurisdictions = {
  delhi: { label: 'Delhi · Directorate of Education government schools', links: ['inspection', 'complaint'] },
  maharashtra: { label: 'Maharashtra · state or local government schools', links: ['grievance'] },
  unknown: { label: 'Other or uncertain school authority', links: [] },
};

export const directory = {
  school: {
    title: 'Know Your School', authority: 'UDISE+ · Ministry of Education', jurisdiction: 'India',
    url: 'https://kys.udiseplus.gov.in/', published: null, effective: null, reviewedAt: '2026-12-26',
    guidance: 'Check the public school listing and confirm which authority manages the school. A listing alone cannot establish current building conditions.',
  },
  inspection: {
    title: 'Routine School Inspection (2026–27) · circular 181–186 (PDF)',
    authority: 'Directorate of Education, Inspection Cell', jurisdiction: 'Delhi',
    url: 'https://www.edudel.nic.in/upload/upload_2025_26/InspectionCell_RegardingRoutineSchoolInspection2026_27_dt_01042026_181_186.PDF',
    published: '2026-04-01', effective: '2026–27 school year', reviewedAt: '2026-12-26',
    guidance: 'Page 1 covers building safety and basic facilities. District and zone Deputy Directors of Education are asked to address reported deficiencies. Ask the school which office handles its inspection.',
  },
  complaint: {
    title: 'Online Complaint/Grievance Registration', authority: 'Directorate of Education', jurisdiction: 'Delhi',
    url: 'https://edudel.nic.in/mis/schoolplant/FrmComplaintMaster.aspx',
    published: null, effective: null, reviewedAt: '2026-12-26',
    guidance: 'Check whether the school appears in the official form before reporting a concern or requesting a correction. The external form asks for contact details.',
  },
  grievance: {
    title: 'Aaple Sarkar grievance redressal portal', authority: 'Government of Maharashtra', jurisdiction: 'Maharashtra',
    url: 'https://grievances.maharashtra.gov.in/en/',
    published: null, effective: null, updated: '2026-12-26', reviewedAt: '2026-12-26',
    guidance: 'Check the department and category. The portal directs local office issues to District Level. It offers tracking and reminders, and escalation after dissatisfied feedback on a resolution.',
  },
};

export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function publicLink(value) {
  const link = safeHttpUrl(value);
  if (!link || link.length > 500 || /[%?#\\\s]/.test(value)) return '';
  const url = new URL(link);
  return url.protocol === 'https:' && !url.port && /\.(gov|nic)\.in$/.test(url.hostname) ? link : '';
}

export function freshness(source, today) {
  if (!validDate(today) || !validDate(source.reviewedAt) || source.reviewedAt > today) return 'Check date unavailable or invalid';
  return evaluateSourceProvenance(source, today, 90).isStale ? 'Stale source — check for a newer notice' : '';
}

// Only the curated URL for a given office can supply procedural guidance.
export function sourcesFor(area, today, records = directory) {
  const keys = Object.hasOwn(jurisdictions, area) ? jurisdictions[area].links : [];
  return ['school', ...keys].map(key => {
    const source = records[key];
    const expected = directory[key];
    if (!source || source.available === false || typeof source.title !== 'string' || !source.title.trim() ||
        source.authority !== expected.authority ||
        source.jurisdiction !== expected.jurisdiction || publicLink(source.url) !== expected.url ||
        (source.published != null && (!validDate(source.published) || source.published > source.reviewedAt))) {
      return { key, title: expected.title, jurisdiction: expected.jurisdiction, warning: 'Source unavailable — confirm with the school office' };
    }
    const warning = freshness(source, today);
    return { ...source, key, warning, guidance: warning ? '' : source.guidance };
  });
}

export function citation(source) {
  return [source.title, source.authority, source.jurisdiction, source.url || 'Link unavailable',
    'Published ' + (source.published || 'unknown'), 'Effective ' + (source.effective || 'unknown'),
    source.updated && 'Page updated ' + source.updated,
    (source.key ? 'Last verified ' : 'Checked by resident ') + (source.reviewedAt || 'unknown'),
    source.warning].filter(Boolean).join(' · ');
}
