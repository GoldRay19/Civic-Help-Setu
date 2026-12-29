/**
 * @file storage.js
 * @description Offline-first localStorage persistence with automatic PII
 * redaction and safe in-memory fallback for the Road Safety Blackspot
 * Reporting and Engineering Review Workflow (#7289).
 */

import { cleanDisplayUrl, redactSafetyNote } from './privacy.js';
import {
  DEFAULT_CLUSTER_RADIUS_METERS,
  ISSUE_TYPE_KEYS,
  REVIEW_STATUS_KEYS,
  ROAD_CLASS_KEYS,
} from './schema.js';

export const STORAGE_KEY = 'civic_help_setu_road_safety_blackspot_v1';

let memoryFallback = null;

export const DEFAULT_SAVED_STATE = {
  stateId: 'MH',
  roadClass: 'unclear_disputed',
  issueType: 'sightline_geometry',
  clusterRadiusMeters: DEFAULT_CLUSTER_RADIUS_METERS,
  includeSampleData: true,
  checkedChecklistIds: [],
  reports: [],
};

function sanitizeReport(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const latNum = raw.lat === null || raw.lat === undefined || raw.lat === '' ? null : Number(raw.lat);
  const lngNum = raw.lng === null || raw.lng === undefined || raw.lng === '' ? null : Number(raw.lng);

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `rpt-${Date.now()}`,
    dataKind: raw.dataKind === 'illustrative_edge_case' ? 'illustrative_edge_case' : 'citizen_observation',
    title: redactSafetyNote(raw.title || '', { max: 160, multiline: false }),
    stateId: typeof raw.stateId === 'string' ? raw.stateId : 'OTHER',
    roadClass: ROAD_CLASS_KEYS.includes(raw.roadClass) ? raw.roadClass : 'unclear_disputed',
    issueType: ISSUE_TYPE_KEYS.includes(raw.issueType) ? raw.issueType : 'unknown_multifactor',
    locationLabel: redactSafetyNote(raw.locationLabel || '', { max: 240, multiline: false }),
    lat: Number.isFinite(latNum) ? latNum : null,
    lng: Number.isFinite(lngNum) ? lngNum : null,
    coordinatesGeneralized: Boolean(raw.coordinatesGeneralized),
    observedDate: typeof raw.observedDate === 'string' ? raw.observedDate.slice(0, 10) : '',
    observationTime: typeof raw.observationTime === 'string' ? raw.observationTime : 'recurring_all_day',
    recurringCount:
      raw.recurringCount === null || raw.recurringCount === undefined || raw.recurringCount === ''
        ? null
        : Number.isInteger(Number(raw.recurringCount))
          ? Number(raw.recurringCount)
          : null,
    immediateHazard: Boolean(raw.immediateHazard),
    description: redactSafetyNote(raw.description || '', { max: 1200, multiline: true }),
    status: REVIEW_STATUS_KEYS.includes(raw.status) ? raw.status : 'observation_logged',
    history: Array.isArray(raw.history)
      ? raw.history.slice(0, 50).map((ev, i) => ({
          id: typeof ev?.id === 'string' ? ev.id : `ev-${i}`,
          status: REVIEW_STATUS_KEYS.includes(ev?.status) ? ev.status : 'observation_logged',
          entryRole: ev?.entryRole === 'official_record_logged' ? 'official_record_logged' : 'citizen_observation',
          date: typeof ev?.date === 'string' ? ev.date.slice(0, 10) : '',
          note: redactSafetyNote(ev?.note || '', { max: 500, multiline: true }),
          evidenceUrl: ev?.evidenceUrl ? cleanDisplayUrl(ev.evidenceUrl) : '',
        }))
      : [],
  };
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SAVED_STATE };
  const radius = Number(raw.clusterRadiusMeters);
  return {
    stateId: typeof raw.stateId === 'string' ? raw.stateId : DEFAULT_SAVED_STATE.stateId,
    roadClass: ROAD_CLASS_KEYS.includes(raw.roadClass) ? raw.roadClass : DEFAULT_SAVED_STATE.roadClass,
    issueType: ISSUE_TYPE_KEYS.includes(raw.issueType) ? raw.issueType : DEFAULT_SAVED_STATE.issueType,
    clusterRadiusMeters:
      Number.isFinite(radius) && radius >= 25 && radius <= 2000
        ? radius
        : DEFAULT_CLUSTER_RADIUS_METERS,
    includeSampleData:
      typeof raw.includeSampleData === 'boolean' ? raw.includeSampleData : true,
    checkedChecklistIds: Array.isArray(raw.checkedChecklistIds)
      ? raw.checkedChecklistIds.filter((id) => typeof id === 'string').slice(0, 30)
      : [],
    reports: Array.isArray(raw.reports)
      ? raw.reports.map(sanitizeReport).filter(Boolean).slice(0, 100)
      : [],
  };
}

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadWorkflowState() {
  const storage = getSafeStorage();
  if (!storage) {
    return memoryFallback ? normalizeState(memoryFallback) : { ...DEFAULT_SAVED_STATE };
  }
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVED_STATE };
    return normalizeState(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SAVED_STATE };
  }
}

export function saveWorkflowState(state) {
  const normalized = normalizeState(state);
  memoryFallback = normalized;
  const storage = getSafeStorage();
  if (!storage) return { savedTo: 'memory' };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return { savedTo: 'localStorage' };
  } catch {
    return { savedTo: 'memory' };
  }
}

export function clearWorkflowState() {
  memoryFallback = null;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}
