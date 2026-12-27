export const normalizeAcronymEntries = (entries) => (Array.isArray(entries) ? entries.filter((entry) => entry && typeof entry === 'object' && typeof entry.acronym === 'string') : []);
