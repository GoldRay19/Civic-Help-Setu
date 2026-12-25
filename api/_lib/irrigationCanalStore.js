/* global process */
/**
 * api/_lib/irrigationCanalStore.js
 *
 * Persistent storage adapter for Irrigation Canal Public Record and
 * Water-Access Grievance Preparation API (#4343).
 *
 * - In-memory store for tests and local development
 * - Firestore store (via getFirestoreAdmin) when FIREBASE_SERVICE_ACCOUNT is configured
 * - Fail-closed in deployed production/preview environments without Firestore
 * - Strictly isolates private grievance drafts by `actorRef`
 */

import {
  OFFICIAL_SOURCES,
  PUBLIC_SCHEDULE_RECORDS,
} from '../../src/data/irrigationCanalData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const IRRIGATION_CANAL_COLLECTIONS = Object.freeze({
  sources: 'canalSources',
  records: 'canalPublicRecords',
  submissions: 'canalSubmissions',
  drafts: 'canalDrafts',
  audit: 'canalAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryIrrigationCanalStore({
  initialSources = OFFICIAL_SOURCES,
  initialRecords = PUBLIC_SCHEDULE_RECORDS,
} = {}) {
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const records = new Map(initialRecords.map((r) => [r.id, structuredClone(r)]));
  const submissions = new Map();
  const drafts = new Map();
  const audit = [];

  return {
    kind: 'memory',
    persistent: false,

    async listSources() {
      return Array.from(sources.values()).map((s) => structuredClone(s));
    },
    async getSource(id) {
      const hit = sources.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putSource(source) {
      sources.set(source.id, structuredClone(source));
      return structuredClone(source);
    },

    async listRecords() {
      return Array.from(records.values()).map((r) => structuredClone(r));
    },
    async getRecord(id) {
      const hit = records.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putRecord(record) {
      records.set(record.id, structuredClone(record));
      return structuredClone(record);
    },

    async listSubmissions() {
      return Array.from(submissions.values()).map((s) => structuredClone(s));
    },
    async getSubmission(id) {
      const hit = submissions.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putSubmission(sub) {
      submissions.set(sub.id, structuredClone(sub));
      return structuredClone(sub);
    },

    async listDraftsByActor(actorRef) {
      return Array.from(drafts.values())
        .filter((d) => d.actorRef === actorRef)
        .map((d) => structuredClone(d));
    },
    async getDraft(id) {
      const hit = drafts.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putDraft(draft) {
      drafts.set(draft.id, structuredClone(draft));
      return structuredClone(draft);
    },
    async deleteDraft(id) {
      return drafts.delete(id);
    },

    async listAudit(limit = 100) {
      return audit.slice(-Math.max(1, limit)).map((a) => structuredClone(a));
    },
    async appendAudit(entry) {
      audit.push(structuredClone(entry));
      return structuredClone(entry);
    },
  };
}

class FirestoreIrrigationCanalStore {
  constructor(db) {
    this.db = db;
    this.kind = 'firestore';
    this.persistent = true;
  }

  col(name) {
    return this.db.collection(IRRIGATION_CANAL_COLLECTIONS[name]);
  }

  async listSources() {
    const snap = await this.col('sources').get();
    if (snap.empty) {
      return OFFICIAL_SOURCES.map((s) => structuredClone(s));
    }
    return snap.docs.map((d) => d.data());
  }

  async getSource(id) {
    const doc = await this.col('sources').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = OFFICIAL_SOURCES.find((s) => s.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putSource(source) {
    await this.col('sources').doc(source.id).set(JSON.parse(JSON.stringify(source)));
    return source;
  }

  async listRecords() {
    const snap = await this.col('records').get();
    if (snap.empty) {
      return PUBLIC_SCHEDULE_RECORDS.map((r) => structuredClone(r));
    }
    return snap.docs.map((d) => d.data());
  }

  async getRecord(id) {
    const doc = await this.col('records').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = PUBLIC_SCHEDULE_RECORDS.find((r) => r.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putRecord(record) {
    await this.col('records').doc(record.id).set(JSON.parse(JSON.stringify(record)));
    return record;
  }

  async listSubmissions() {
    const snap = await this.col('submissions').get();
    return snap.docs.map((d) => d.data());
  }

  async getSubmission(id) {
    const doc = await this.col('submissions').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async putSubmission(sub) {
    await this.col('submissions').doc(sub.id).set(JSON.parse(JSON.stringify(sub)));
    return sub;
  }

  async listDraftsByActor(actorRef) {
    const snap = await this.col('drafts').where('actorRef', '==', actorRef).get();
    return snap.docs.map((d) => d.data());
  }

  async getDraft(id) {
    const doc = await this.col('drafts').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async putDraft(draft) {
    await this.col('drafts').doc(draft.id).set(JSON.parse(JSON.stringify(draft)));
    return draft;
  }

  async deleteDraft(id) {
    await this.col('drafts').doc(id).delete();
    return true;
  }

  async listAudit(limit = 100) {
    const snap = await this.col('audit')
      .orderBy('timestamp', 'desc')
      .limit(Math.max(1, Math.min(500, limit)))
      .get();
    return snap.docs.map((d) => d.data()).reverse();
  }

  async appendAudit(entry) {
    await this.col('audit').doc(entry.id).set(JSON.parse(JSON.stringify(entry)));
    return entry;
  }
}

let devStore = null;

export function resetDevIrrigationCanalStoreForTests() {
  devStore = null;
}

export async function getProductionIrrigationCanalStore(env = process.env || {}) {
  const admin = await getFirestoreAdmin().catch(() => null);
  if (admin?.db) {
    return new FirestoreIrrigationCanalStore(admin.db);
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!devStore) {
    devStore = createMemoryIrrigationCanalStore();
  }
  return devStore;
}
