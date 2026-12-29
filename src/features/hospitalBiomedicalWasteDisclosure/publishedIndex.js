import { initialDocuments } from './catalog.js';

// Editorial CLI publishes reviewed snapshots here. Pending records are never included.
export default { documents: initialDocuments, checks: {}, conflicts: [] };
