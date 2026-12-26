// Test-only Firestore double. All identities, review decisions and event times are synthetic.
// Serial transactions mimic the observable ordering of contested Firestore revisions.
export function testDatabase() {
  const rows = new Map();
  const snapshot = ref => ({ data: () => rows.get(ref.path) });
  const collection = name => ({
    doc: id => ({ path: name + '/' + id, collection: key => collection(name + '/' + id + '/' + key) }),
  });
  let tail = Promise.resolve();
  return {
    rows, collection,
    getAll: async (...refs) => refs.map(snapshot),
    runTransaction(fn) {
      const result = tail.then(async () => {
        const writes = new Map();
        const response = await fn({
          get: snapshot,
          set: (ref, data) => writes.set(ref.path, data),
          create(ref, data) {
            if (rows.has(ref.path)) throw new Error('event exists');
            writes.set(ref.path, data);
          },
        });
        writes.forEach((value, key) => rows.set(key, value));
        return response;
      });
      tail = result.catch(() => {});
      return result;
    },
  };
}

export async function invoke(handler, body) {
  const result = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(payload) { this.payload = payload; },
  };
  await handler({ method: body === undefined ? 'GET' : 'POST', body, headers: {} }, result);
  return result;
}
