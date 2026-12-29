import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { identify, validAction } from './review.js';

export const tasks = [
  'Match the tender reference and issuing authority.',
  'Check the latest official documents, contact restrictions and any missing versions.',
  'Compare changed fields and record a follow-up through the permitted official channel if needed.',
];

export function restore(raw) {
  const value = JSON.parse(raw);
  if (value?.schema !== 1 || !Array.isArray(value.done) ||
    value.done.length !== tasks.length || value.done.some(v => typeof v !== 'boolean') ||
    (value.reminder !== '' && !parseDay(value.reminder))) throw new Error('Invalid draft');
  return { done: value.done, reminder: value.reminder };
}

// Optional local file identification only. No parsing, rendering, storage or upload.
export async function looksLikePdf(file) {
  if (!file || file.type !== 'application/pdf' || !/\.pdf$/i.test(file.name) ||
      file.size < 10 || file.size > 5 * 1024 * 1024) return false;
  try {
    const header = await file.slice(0, 5).text();
    return header === '%PDF-' && (await file.slice(-1024).text()).trimEnd().endsWith('%%EOF');
  } catch {
    return false;
  }
}

export async function requestReview(action, token) {
  if (action && !validAction(action)) throw new Error('Choose a record and reason.');
  const response = await fetch('/api/tender-timeline', {
    method: action ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
    body: action ? JSON.stringify(action) : undefined,
  });
  if (!response.ok) throw new Error('Unable to reach review service');
  const result = await response.json();
  if (action ? result.status !== (action.action === 'report' ? 'received' : 'resolved') :
    !Array.isArray(result.items) || result.items.some(item => !identify(item))) throw new Error('Unconfirmed response');
  return result;
}
