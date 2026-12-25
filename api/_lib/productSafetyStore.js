/* global process */
/**
 * api/_lib/productSafetyStore.js
 *
 * Persistent storage adapter for Public Consumer Product Safety Incident Evidence and
 * Regulator Routing Workspace (#4902).
 *
 * - In-memory store for tests and local development
 * - Firestore store when FIREBASE_SERVICE_ACCOUNT is configured
 * - Fail-closed in deployed production/preview environments without Firestore
 * - Strictly isolates private chronologies & drafts by `actorRef`
 */

import {
  COMMUNITY_INCIDENT_OBSERVATIONS,
  OFFICIAL_RECALL_NOTICES,
  OFFICIAL_SOURCES,
} from '../../src/data/productSafetyData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const PRODUCT_SAFETY_COLLECTIONS = Object.freeze({
  sources: 'productSafetySources',
  recalls: 'productSafetyRecalls',
  incidents: 'productSafetyIncidents',
  submissions: 'productSafetySubmissions',
  drafts: 'productSafetyDrafts',
  audit: 'productSafetyAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryProductSafetyStore({
  initialSources = OFFICIAL_SOURCES,
  initialRecalls = OFFICIAL_RECALL_NOTICES,
  initialIncidents = COMMUNITY_INCIDENT_OBSERVATIONS,
} = {}) {
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const recalls = new Map(initialRecalls.map((r) => [r.id, structuredClone(r)]));
  const incidents = new Map(initialIncidents.map((i) => [i.id, structuredClone(i)]));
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

    async listRecalls() {
      return Array.from(recalls.values()).map((r) => structuredClone(r));
    },

    async listIncidents() {
      return Array.from(incidents.values()).map((i) => structuredClone(i));
    },
    async getIncident(id) {
      const hit = incidents.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putIncident(incident) {
      incidents.set(incident.id, structuredClone(incident));
      return structuredClone(incident);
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

class FirestoreProductSafetyStore {
  constructor(db) {
    this.db = db;
    this.kind = 'firestore';
    this.persistent = true;
  }

  col(name) {
    return this.db.collection(PRODUCT_SAFETY_COLLECTIONS[name]);
  }

  async listSources() {
    const snap = await this.col('sources').get();
    return snap.empty ? OFFICIAL_SOURCES.map((s) => structuredClone(s)) : snap.docs.map((d) => d.data());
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

  async listRecalls() {
    const snap = await this.col('recalls').get();
    return snap.empty ? OFFICIAL_RECALL_NOTICES.map((r) => structuredClone(r)) : snap.docs.map((d) => d.data());
  }

  async listIncidents() {
    const snap = await this.col('incidents').get();
    return snap.empty
      ? COMMUNITY_INCIDENT_OBSERVATIONS.map((i) => structuredClone(i))
      : snap.docs.map((d) => d.data());
  }

  async getIncident(id) {
    const doc = await this.col('incidents').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = COMMUNITY_INCIDENT_OBSERVATIONS.find((i) => i.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putIncident(incident) {
    await this.col('incidents').doc(incident.id).set(JSON.parse(JSON.stringify(incident)));
    return incident;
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

export function resetDevProductSafetyStoreForTests() {
  devStore = null;
}

export async function getProductionProductSafetyStore(env = process.env || {}) {
  const admin = await getFirestoreAdmin().catch(() => null);
  if (admin?.db) {
    return new FirestoreProductSafetyStore(admin.db);
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!devStore) {
    devStore = createMemoryProductSafetyStore();
  }
  return devStore;
}
