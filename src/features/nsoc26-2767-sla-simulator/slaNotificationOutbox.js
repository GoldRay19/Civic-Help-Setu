/**
 * Idempotent notification outbox with bounded retry and manual fallback.
 * This module does not send messages or accept personal contact destinations.
 */
export {
  SLA_NOTIFICATION_STATES,
  createIdempotencyKey,
  enqueueSlaNotification,
  scheduleNotificationRetry,
  createFallbackRunbook,
} from './slaRiskService';

export function isNotificationReady(item, now = Date.now()) {
  return Boolean(item && ['queued', 'retrying'].includes(item.state) && item.nextAttemptAt <= now);
}

export function notificationDeliveryResult(item, result, now = Date.now()) {
  if (!item) return { ok: false, error: 'Notification record is missing.' };
  if (result?.ok) return { ok: true, value: { ...item, state: 'sent', sentAt: now, lastError: null } };
  return {
    ok: true,
    value: {
      ...item,
      state: 'retrying',
      lastError: String(result?.error || 'Delivery failed').slice(0, 240),
    },
  };
}
