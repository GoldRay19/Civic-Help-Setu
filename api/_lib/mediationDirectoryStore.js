/* global process */
/**
 * api/_lib/mediationDirectoryStore.js
 *
 * Persistent storage adapter for Public Community Mediation Centre Directory and
 * Dispute Suitability Triage Guide (#4905).
 *
 * - In-memory store for unit tests and local dev
 * - Firestore store (via getFirestoreAdmin) when FIREBASE_SERVICE_ACCOUNT is configured
 * - Fail-closed (`null` -> 503 storage_unavailable) in deployed production/preview environments without Firestore
 * - Strictly isolates private saved preparation drafts by pseudonymous `actorRef`
 */

import {
  MEDIATION_CENTRES,
  OFFICIAL_SOURCES,
} from '../../src/data/mediationDirectoryData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const MEDIATION_DIRECTORY_COLLECTIONS = Object.freeze({
  centres: 'mediationCentres',
  sources: 'mediationSources',
  corrections: 'mediationCorrections',
  drafts: 'mediationDrafts',
  audit: 'mediationAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryMediationDirectoryStore({
  initialCentres = MEDIATION_CENTRES,
  initialSources = OFFICIAL_SOURCES,
} = {}) {
  const centres = new Map(initialCentres.map((c) => [c.id, structuredClone(c)]));
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const corrections = new Map();
  const drafts = new Map();
  const audit = [];

  return {
    kind: 'memory',
    persistent: false,

    async listCentres() {
      return Array.from(centres.values()).map((c) => structuredClone(c));
    },
    async getCentre(id) {
      const hit = centres.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putCentre(centre) {
      centres.set(centre.id, structuredClone(centre));
      return structuredClone(centre);
    },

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

    async listCorrections() {
      return Array.from(corrections.values()).map((c) => structuredClone(c));
    },
    async getCorrection(id) {
      const hit = corrections.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putCorrection(correction) {
      corrections.set(correction.id, structuredClone(correction));
      return structuredClone(correction);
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

class FirestoreMediationDirectoryStore {
  constructor(db) {
    this.db = db;
    this.kind = 'firestore';
    this.persistent = true;
  }

  col(name) {
    return this.db.collection(MEDIATION_DIRECTORY_COLLECTIONS[name]);
  }

  async listCentres() {
    const snap = await this.col('centres').get();
    if (snap.empty) {
      return MEDIATION_CENTRES.map((c) => structuredClone(c));
    }
    return snap.docs.map((d) => d.data());
  }

  async getCentre(id) {
    const doc = await this.col('centres').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = MEDIATION_CENTRES.find((c) => c.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putCentre(centre) {
    await this.col('centres').doc(centre.id).set(JSON.parse(JSON.stringify(centre)));
    return centre;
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

  async listCorrections() {
    const snap = await this.col('corrections').get();
    return snap.docs.map((d) => d.data());
  }

  async getCorrection(id) {
    const doc = await this.col('corrections').doc(id).get();
    return doc.exists ? doc.data() : null;
  }

  async putCorrection(correction) {
    await this.col('corrections').doc(correction.id).set(JSON.parse(JSON.stringify(correction)));
    return correction;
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
      .orderBy('createdAt', 'desc')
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

export function resetDevMediationDirectoryStoreForTests() {
  devStore = null;
}

export async function getProductionMediationDirectoryStore(env = process.env || {}) {
  const admin = await getFirestoreAdmin().catch(() => null);
  if (admin?.db) {
    return new FirestoreMediationDirectoryStore(admin.db);
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!devStore) {
    devStore = createMemoryMediationDirectoryStore();
  }
  return devStore;
}
