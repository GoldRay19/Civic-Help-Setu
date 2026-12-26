import { validCommand, validReview } from './model';

const endpoint = '/api/municipal-checklists';

async function request(command, token, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, 8000);
  try {
    const response = await fetch(endpoint, {
      method: command ? 'POST' : 'GET',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        ...(command && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: command ? JSON.stringify(command) : undefined,
    });
    if (!response.ok) throw new Error(String(response.status));
    return await response.json();
  } catch (err) {
    if (controller.signal.aborted) throw new Error('Review request timed out. Retry when connected.', { cause: err });
    const messages = {
      400: 'Invalid change. Refresh and check the selected reason.',
      401: 'Sign in again to review this change.',
      403: 'You cannot review this jurisdiction.',
      409: 'The record changed. Refresh and review the new version.',
      429: 'Too many requests. Wait a minute and retry.',
    };
    throw new Error(messages[err.message] || 'Cannot reach the review service. Retry when connected.', { cause: err });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function loadReviews(records, signal) {
  const { reviews } = await request(null, null, signal);
  if (!Array.isArray(reviews)) throw new Error('Invalid review response. Please retry.');
  const result = {};
  for (const record of records) {
    const matches = reviews.filter(r => r?.id === record.id);
    if (matches.length === 1 && validReview(matches[0], record)) result[record.id] = matches[0];
  }
  return result;
}

export async function sendCommand(record, command, getToken) {
  if (!validCommand(command, record)) throw new Error('Choose a correction reason.');
  let token;
  if (command.action !== 'submit') {
    try { token = await getToken?.(); } catch { token = null; }
    if (!token) throw new Error('Sign in as an administrator.');
  }
  const { review } = await request(command, token);
  if (!validReview(review, record)) throw new Error('Change not confirmed. Refresh to check.');
  return review;
}
