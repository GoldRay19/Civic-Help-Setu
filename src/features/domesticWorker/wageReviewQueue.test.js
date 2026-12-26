import { describe, expect, it, vi } from 'vitest';
import { handlerFor } from '../../../api/_lib/handlers/domestic-worker-support.js';
import { indexRecords, records } from './catalog';
import {
  CENTRAL_WORKER_SOURCES,
  WAGE_NOTIFICATION_SOURCES,
  wageSourcesAsReviewRecords,
} from './wageNotifications';

function response() {
  return {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      return { code: this.code, data };
    },
  };
}

function database() {
  const reviews = new Map();
  const audit = [];
  const db = {
    collection: () => ({
      doc: (id) => ({ id, collection: () => ({ doc: () => ({}) }) }),
    }),
    getAll: async (...refs) => refs.map((ref) => ({ id: ref.id, data: () => reviews.get(ref.id) })),
    runTransaction: async (work) => work({
      get: async (ref) => ({ data: () => reviews.get(ref.id) }),
      set: (ref, value) => reviews.set(ref.id, value),
      create: (_, value) => audit.push(value),
    }),
  };
  return { db, reviews, audit };
}

describe('domestic-worker wage source review queue', () => {
  it('validates versioned state source records with the same catalogue contract', () => {
    const sources = wageSourcesAsReviewRecords();
    expect(indexRecords([...records, ...sources])).toHaveLength(records.length + sources.length);
    expect(sources.map((source) => source.id)).toEqual([
      ...CENTRAL_WORKER_SOURCES,
      ...WAGE_NOTIFICATION_SOURCES,
    ].map((source) => source.id));
    expect(sources.every((source) => source.version === 1 && source.checked &&
      (source.published === null || source.published))).toBe(true);
  });

  it('exposes source review state and accepts a data-minimised correction category', async () => {
    const { db, reviews, audit } = database();
    const limiter = { take: vi.fn(() => ({ allowed: true })) };
    const handler = handlerFor({ store: async () => db, limiter });
    const get = await handler({ method: 'GET', headers: {} }, response());
    expect(get.data['in-eshram-registration-reference']).toEqual({ state: 'approved', revision: 0, reason: null });
    expect(get.data['dl-minimum-wage-index-april']).toEqual({ state: 'approved', revision: 0, reason: null });
    expect(get.data['mh-domestic-worker-board-establishment']).toEqual({ state: 'approved', revision: 0, reason: null });

    const report = await handler({
      method: 'POST',
      headers: {},
      body: {
        id: 'dl-minimum-wage-index-april',
        revision: 0,
        action: 'report',
        reason: 'Outdated guidance',
      },
    }, response());
    expect(report.code).toBe(200);
    expect(reviews.get('dl-minimum-wage-index-april')).toEqual({ state: 'pending', revision: 1, reason: 'Outdated guidance' });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      actorId: null,
      action: 'report',
      source: expect.objectContaining({ id: 'dl-minimum-wage-index-april' }),
    });
  });
});
