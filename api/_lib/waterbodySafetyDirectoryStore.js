/* global process */
/**
 * api/_lib/waterbodySafetyDirectoryStore.js
 *
 * Persistent storage adapter for Public Waterbody Recreation Safety Notice and
 * Seasonal Access Restriction Directory API (#4903).
 *
 * - In-memory store for unit tests and local development
 * - Firestore store (via getFirestoreAdmin) when FIREBASE_SERVICE_ACCOUNT is configured
 * - Fail-closed in deployed production/preview environments without Firestore
 * - Strictly isolates private citizen watchlists/drafts by pseudonymous `actorRef`
 */

import {
  INITIAL_COMMUNITY_OBSERVATIONS,
  MANAGING_AUTHORITIES,
  OFFICIAL_NOTICES,
  WATERBODY_SITES,
} from '../../src/data/waterbodySafetyData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const WATERBODY_SAFETY_COLLECTIONS = Object.freeze({
  sites: 'waterbodySafetySites',
  authorities: 'waterbodySafetyAuthorities',
  notices: 'waterbodySafetyNotices',
  observations: 'waterbodySafetyObservations',
  drafts: 'waterbodySafetyDrafts',
  audit: 'waterbodySafetyAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryWaterbodySafetyStore({
  initialSites = WATERBODY_SITES,
  initialAuthorities = MANAGING_AUTHORITIES,
  initialNotices = OFFICIAL_NOTICES,
  initialObservations = INITIAL_COMMUNITY_OBSERVATIONS,
} = {}) {
  const sites = new Map(initialSites.map((s) => [s.id, structuredClone(s)]));
  const authorities = new Map(initialAuthorities.map((a) => [a.id, structuredClone(a)]));
  const notices = new Map(initialNotices.map((n) => [n.id, structuredClone(n)]));
  const observations = new Map(initialObservations.map((o) => [o.id, structuredClone(o)]));
  const drafts = new Map();
  const audit = [];

  return {
    kind: 'memory',
    persistent: false,

    async listSites() {
      return Array.from(sites.values()).map((s) => structuredClone(s));
    },
    async getSite(id) {
      const hit = sites.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async listAuthorities() {
      return Array.from(authorities.values()).map((a) => structuredClone(a));
    },

    async listNotices() {
      return Array.from(notices.values()).map((n) => structuredClone(n));
    },
    async getNotice(id) {
      const hit = notices.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putNotice(notice) {
      notices.set(notice.id, structuredClone(notice));
      return structuredClone(notice);
    },

    async listObservations() {
      return Array.from(observations.values()).map((o) => structuredClone(o));
    },
    async getObservation(id) {
      const hit = observations.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putObservation(observation) {
      observations.set(observation.id, structuredClone(observation));
      return structuredClone(observation);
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

class FirestoreWaterbodySafetyStore {
  constructor(db) {
    this.db = db;
    this.kind = 'firestore';
    this.persistent = true;
  }

  col(name) {
    return this.db.collection(WATERBODY_SAFETY_COLLECTIONS[name]);
  }

  async listSites() {
    const snap = await this.col('sites').get();
    if (snap.empty) return WATERBODY_SITES.map((s) => structuredClone(s));
    return snap.docs.map((d) => d.data());
  }

  async getSite(id) {
    const doc = await this.col('sites').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = WATERBODY_SITES.find((s) => s.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async listAuthorities() {
    const snap = await this.col('authorities').get();
    if (snap.empty) return MANAGING_AUTHORITIES.map((a) => structuredClone(a));
    return snap.docs.map((d) => d.data());
  }

  async listNotices() {
    const snap = await this.col('notices').get();
    if (snap.empty) return OFFICIAL_NOTICES.map((n) => structuredClone(n));
    return snap.docs.map((d) => d.data());
  }

  async getNotice(id) {
    const doc = await this.col('notices').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = OFFICIAL_NOTICES.find((n) => n.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putNotice(notice) {
    await this.col('notices').doc(notice.id).set(JSON.parse(JSON.stringify(notice)));
    return notice;
  }

  async listObservations() {
    const snap = await this.col('observations').get();
    if (snap.empty) return INITIAL_COMMUNITY_OBSERVATIONS.map((o) => structuredClone(o));
    return snap.docs.map((d) => d.data());
  }

  async getObservation(id) {
    const doc = await this.col('observations').doc(id).get();
    if (doc.exists) return doc.data();
    const seed = INITIAL_COMMUNITY_OBSERVATIONS.find((o) => o.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async putObservation(observation) {
    await this.col('observations').doc(observation.id).set(JSON.parse(JSON.stringify(observation)));
    return observation;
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

export function resetDevWaterbodySafetyStoreForTests() {
  devStore = null;
}

export async function getProductionWaterbodySafetyStore(env = process.env || {}) {
  const admin = await getFirestoreAdmin().catch(() => null);
  if (admin?.db) {
    return new FirestoreWaterbodySafetyStore(admin.db);
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!devStore) {
    devStore = createMemoryWaterbodySafetyStore();
  }
  return devStore;
}
