import { addCommitment, addObservation, addSource, advanceCommitment, createWorkspace, DOCUMENTS, safeText, SCHEMA_VERSION } from './model.js';

export const STORAGE_KEY = 'civic.public-building-barrier-tracker.v1';

// Replay saved entries through the same validators used by the forms.
export function restoreWorkspace(raw, today) {
  try {
    const saved = JSON.parse(raw);
    if (!saved || saved.schemaVersion !== SCHEMA_VERSION || !['sources', 'observations', 'commitments', 'history', 'checks'].every((key) => Array.isArray(saved[key]) && saved[key].length <= (key === 'history' ? 800 : 200))) return null;
    let result = createWorkspace(saved.state, saved.district, saved.building);
    if (result.error) return null;
    let data = result.data;
    for (const source of saved.sources) {
      result = addSource(data, source, today);
      if (result.error || result.data.sources.at(-1).id !== source.id) return null;
      data = result.data;
    }
    for (const observation of saved.observations) {
      result = addObservation(data, observation, today);
      if (result.error || result.data.observations.at(-1).id !== observation.id) return null;
      data = result.data;
    }
    for (const commitment of saved.commitments) {
      result = addCommitment(data, commitment);
      if (result.error || result.data.commitments.at(-1).id !== commitment.id) return null;
      data = result.data;
    }
    for (const entry of saved.history) {
      result = advanceCommitment(data, entry.commitmentId, entry.date, entry.note, entry.stage);
      if (result.error || result.data.history.at(-1).stage !== entry.stage || entry.date > today) return null;
      data = result.data;
    }
    if (saved.commitments.some((item, index) => item.stage !== data.commitments[index].stage)) return null;
    const draft = typeof saved.draft === 'string' && safeText(saved.draft, 1200) ? saved.draft : '';
    return { ...data, checks: DOCUMENTS.filter((item) => saved.checks.includes(item)), draft };
  } catch { return null; }
}
export function readWorkspace(storage, today) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    const data = raw ? restoreWorkspace(raw, today) : null;
    return { data, error: raw && !data ? 'Saved draft could not be read. You can clear it and start again.' : '' };
  } catch { return { data: null, error: 'Browser storage is unavailable. You can still work in this page.' }; }
}
export function saveWorkspace(storage, data) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify(data)); return ''; }
  catch { return 'Browser storage is unavailable. Download a reviewed summary to keep your work.'; }
}
export function clearWorkspace(storage) {
  try { storage.removeItem(STORAGE_KEY); return ''; }
  catch { return 'Could not clear the browser copy. Check your browser storage settings.'; }
}
