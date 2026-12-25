/** Small transactional Firestore test double; never used as a production fallback. */
export class CommunityFacilityCorrectionFirestoreFixture {
  collections = new Map();
  tail = Promise.resolve();
  failNext = false;

  rows(name) {
    if (!this.collections.has(name)) this.collections.set(name, new Map());
    return this.collections.get(name);
  }

  collection(name) {
    const db = this;
    const query = (filters = [], order = [], cursor = null, max = 1000) => ({
      where: (field, operator, value) => query([...filters, { field, operator, value }], order, cursor, max),
      orderBy: (rawField, direction) => {
        const field = String(rawField) === '__name__' ? '__name__' : rawField;
        return query(filters, [...order, { field, direction }], cursor, max);
      },
      startAfter: (...values) => query(filters, order, values, max),
      limit: (count) => query(filters, order, cursor, count),
      get: async () => {
        const records = [...db.rows(name).entries()]
          .filter(([, row]) => filters.every((filter) => {
            if (filter.operator === '==') return row[filter.field] === filter.value;
            if (filter.operator === 'array-contains') return Array.isArray(row[filter.field]) && row[filter.field].includes(filter.value);
            return false;
          }));
        records.sort(([aId, a], [bId, b]) => {
          for (const criterion of order) {
            const aValue = criterion.field === '__name__' ? aId : a[criterion.field];
            const bValue = criterion.field === '__name__' ? bId : b[criterion.field];
            const diff = String(aValue).localeCompare(String(bValue));
            if (diff) return criterion.direction === 'desc' ? -diff : diff;
          }
          return aId.localeCompare(bId);
        });
        const after = cursor && order.length ? cursor : null;
        const remaining = records.filter(([id, row]) => {
          if (!after) return true;
          const key = [row[order[0].field], id];
          return key[0] < after[0] || (key[0] === after[0] && id < after[1]);
        });
        return {
          docs: remaining.slice(0, max).map(([id, row]) => ({ id, exists: true, data: () => structuredClone(row) })),
        };
      },
    });
    return {
      doc(id) {
        const ref = { id, collection: name };
        ref.get = async () => ({ exists: db.rows(name).has(id), data: () => structuredClone(db.rows(name).get(id)) });
        return ref;
      },
      ...query(),
    };
  }

  runTransaction(work) {
    const execution = this.tail.then(async () => {
      if (this.failNext) {
        this.failNext = false;
        throw new Error('injected Firestore failure');
      }
      const draft = new Map([...this.collections.entries()].map(([name, rows]) => [name, new Map([...rows].map(([id, row]) => [id, structuredClone(row)]))]));
      const rows = (name) => {
        if (!draft.has(name)) draft.set(name, new Map());
        return draft.get(name);
      };
      const result = await work({
        get: async (ref) => ({ exists: rows(ref.collection).has(ref.id), data: () => structuredClone(rows(ref.collection).get(ref.id)) }),
        create: (ref, value) => {
          if (rows(ref.collection).has(ref.id)) throw new Error('document exists');
          rows(ref.collection).set(ref.id, structuredClone(value));
        },
        update: (ref, value) => rows(ref.collection).set(ref.id, { ...rows(ref.collection).get(ref.id), ...structuredClone(value) }),
      });
      this.collections = draft;
      return result;
    });
    this.tail = execution.catch(() => {});
    return execution;
  }
}
