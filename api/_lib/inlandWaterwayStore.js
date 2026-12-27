/* global process */
/**
 * api/_lib/inlandWaterwayStore.js
 *
 * Persistent storage adapter for the Inland Waterway Terminal Facility and
 * Cargo Service Notice Directory API (#6225).
 *
 * - In-memory store for unit/integration tests and local development
 * - Firestore store (via getFirestoreAdmin) when configured
 * - Fail-closed in deployed environments when Firestore Admin SDK is unavailable
 * - Strictly isolates private service enquiry drafts by `actorRef`
 */

import {
  FACILITY_NOTICES,
  OFFICIAL_SOURCES,
  WATERWAY_TERMINALS,
} from '../../src/data/inlandWaterwayData.js';
import { getFirestoreAdmin } from './firebaseAdmin.js';

export const INLAND_WATERWAY_COLLECTIONS = Object.freeze({
  sources: 'waterwaySources',
  terminals: 'waterwayTerminals',
  notices: 'waterwayNotices',
  flags: 'waterwayFlags',
  enquiries: 'waterwayEnquiries',
  audit: 'waterwayAudit',
});

export function isDeployedEnv(env = process.env || {}) {
  return (
    env.NODE_ENV === 'production' ||
    env.VERCEL_ENV === 'production' ||
    env.VERCEL_ENV === 'preview'
  );
}

export function createMemoryInlandWaterwayStore({
  initialSources = OFFICIAL_SOURCES,
  initialTerminals = WATERWAY_TERMINALS,
  initialNotices = FACILITY_NOTICES,
} = {}) {
  const sources = new Map(initialSources.map((s) => [s.id, structuredClone(s)]));
  const terminals = new Map(initialTerminals.map((t) => [t.id, structuredClone(t)]));
  const notices = new Map(initialNotices.map((n) => [n.id, structuredClone(n)]));
  const flags = new Map();
  const enquiries = new Map();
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

    async listTerminals() {
      return Array.from(terminals.values()).map((t) => structuredClone(t));
    },
    async getTerminal(id) {
      const hit = terminals.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putTerminal(terminal) {
      terminals.set(terminal.id, structuredClone(terminal));
      return structuredClone(terminal);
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

    async listFlags() {
      return Array.from(flags.values()).map((f) => structuredClone(f));
    },
    async getFlag(id) {
      const hit = flags.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putFlag(flag) {
      flags.set(flag.id, structuredClone(flag));
      return structuredClone(flag);
    },

    async listEnquiriesByActor(actorRef) {
      return Array.from(enquiries.values())
        .filter((e) => e.actorRef === actorRef)
        .map((e) => structuredClone(e));
    },
    async getEnquiry(id) {
      const hit = enquiries.get(id);
      return hit ? structuredClone(hit) : null;
    },
    async putEnquiry(enquiry) {
      enquiries.set(enquiry.id, structuredClone(enquiry));
      return structuredClone(enquiry);
    },
    async deleteEnquiry(id) {
      return enquiries.delete(id);
    },

    async listAudit() {
      return audit.map((e) => structuredClone(e));
    },
    async appendAudit(entry) {
      audit.push(structuredClone(entry));
      return structuredClone(entry);
    },
  };
}

function createFirestoreCollectionAdapter(db, name) {
  const col = db.collection(name);
  return {
    async list() {
      const snap = await col.get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async get(id) {
      const doc = await col.doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    },
    async put(item) {
      await col.doc(item.id).set(item);
      return item;
    },
    async remove(id) {
      const doc = await col.doc(id).get();
      if (!doc.exists) return false;
      await col.doc(id).delete();
      return true;
    },
    async listWhere(field, value) {
      const snap = await col.where(field, '==', value).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
  };
}

let cachedDevMemoryStore = null;

export async function getProductionInlandWaterwayStore(env = process.env || {}) {
  const db = env.FIREBASE_SERVICE_ACCOUNT ? await getFirestoreAdmin() : null;
  if (db) {
    const sourcesCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.sources);
    const terminalsCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.terminals);
    const noticesCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.notices);
    const flagsCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.flags);
    const enquiriesCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.enquiries);
    const auditCol = createFirestoreCollectionAdapter(db, INLAND_WATERWAY_COLLECTIONS.audit);

    return {
      kind: 'firestore',
      persistent: true,
      listSources: () => sourcesCol.list(),
      getSource: (id) => sourcesCol.get(id),
      putSource: (item) => sourcesCol.put(item),
      listTerminals: () => terminalsCol.list(),
      getTerminal: (id) => terminalsCol.get(id),
      putTerminal: (item) => terminalsCol.put(item),
      listNotices: () => noticesCol.list(),
      getNotice: (id) => noticesCol.get(id),
      putNotice: (item) => noticesCol.put(item),
      listFlags: () => flagsCol.list(),
      getFlag: (id) => flagsCol.get(id),
      putFlag: (item) => flagsCol.put(item),
      listEnquiriesByActor: (actorRef) => enquiriesCol.listWhere('actorRef', actorRef),
      getEnquiry: (id) => enquiriesCol.get(id),
      putEnquiry: (item) => enquiriesCol.put(item),
      deleteEnquiry: (id) => enquiriesCol.remove(id),
      listAudit: () => auditCol.list(),
      appendAudit: (entry) => auditCol.put(entry),
    };
  }
  if (isDeployedEnv(env)) {
    return null;
  }
  if (!cachedDevMemoryStore) {
    cachedDevMemoryStore = createMemoryInlandWaterwayStore();
  }
  return cachedDevMemoryStore;
}
