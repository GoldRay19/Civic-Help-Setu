/* global process */
/**
 * api/_lib/cemeteryNavigatorStore.js
 *
 * Persistent storage adapter for Public Cemetery Land Record, Plot Allocation and
 * Maintenance Grievance Evidence Navigator API (#4901).
 *
 * - In-memory store for tests and local development
 * - Firestore store (via getFirestoreAdmin) when FIREBASE_SERVICE_ACCOUNT is configured
 * - Fail-closed in deployed production/preview environments without Firestore
 * - Strictly isolates private drafts by pseudonymous `actorRef`
 */

import {
  OFFICIAL_CEMETERY_SOURCES,
  PUBLISHED_CEMETERY_RULES,
} from '../../src/data/cemeteryNavigatorData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const CEMETERY_NAVIGATOR_COLLECTIONS = Object.freeze({
  sources: 'cemeteryNavigatorSources',
  rules: 'cemeteryNavigatorRules',
  submissions: 'cemeteryNavigatorSubmissions',
  drafts: 'cemeteryNavigatorDrafts',
  audit: 'cemeteryNavigatorAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryCemeteryNavigatorStore({
  initialSources = OFFICIAL_CEMETERY_SOURCES,
  initialRules = PUBLISHED_CEMETERY_RULES,
} = {}) {
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const rules = new Map(initialRules.map((r) => [r.id, structuredClone(r)]));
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

    async listRules() {
      return Array.from(rules.values()).map((r) => structuredClone(r));
    },
    async getRule(id) {
      const hit = rules.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putRule(rule) {
      rules.set(rule.id, structuredClone(rule));
      return structuredClone(rule);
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

class FirestoreCemeteryNavigatorStore {
  constructor(db) {
    this.db = db;
    this.kind = 'firestore';
    this.persistent = true;
  }

  col(name) {
    return this.db.collection(CEMETERY_NAVIGATOR_COLLECTIONS[name]);
  }

  async listSources() {
    const snap = await this.col('sources').get();
    if (snap.empty) {
      return OFFICIAL_CEMETERY_SOURCES.map((s) => structuredClone(s));
    }
    return snap.docs.map((d) => d.data());
  }

  async getSource(id) {
    const doc = await this.col('sources').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = OFFICIAL_CEMETERY_SOURCES.find((s) => s.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putSource(source) {
    await this.col('sources').doc(source.id).set(JSON.parse(JSON.stringify(source)));
    return source;
  }

  async listRules() {
    const snap = await this.col('rules').get();
    if (snap.empty) {
      return PUBLISHED_CEMETERY_RULES.map((r) => structuredClone(r));
    }
    return snap.docs.map((d) => d.data());
  }

  async getRule(id) {
    const doc = await this.col('rules').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = PUBLISHED_CEMETERY_RULES.find((r) => r.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putRule(rule) {
    await this.col('rules').doc(rule.id).set(JSON.parse(JSON.stringify(rule)));
    return rule;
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
      .orderBy('at', 'desc')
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

export function resetDevCemeteryNavigatorStoreForTests() {
  devStore = null;
}

export async function getProductionCemeteryNavigatorStore(env = process.env || {}) {
  const admin = await getFirestoreAdmin().catch(() => null);
  if (admin?.db) {
    return new FirestoreCemeteryNavigatorStore(admin.db);
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!devStore) {
    devStore = createMemoryCemeteryNavigatorStore();
  }
  return devStore;
}
