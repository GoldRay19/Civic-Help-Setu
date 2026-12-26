import { duplicate, emptyVisit, problem, todayInIndia } from './tracker';

const key = 'chs.desludging.v1';
export const lifetime = 7 * 86400000;

export function clearSnapshot() {
  window.localStorage.removeItem(key);
}

function validate(data, now) {
  const { visit, history, editing, savedAt } = data;
  const today = todayInIndia(new Date(now));
  if (Object.keys(data).length !== 4 || !Number.isSafeInteger(savedAt) || savedAt > now ||
      !Array.isArray(history) || !Number.isInteger(editing) || editing < -1 || editing >= history.length ||
      history.some((item, i) => problem(item, today) || history.slice(0, i).some(row => duplicate(item, row)))) {
    throw new Error('Invalid history');
  }
  if (JSON.stringify(visit) !== JSON.stringify(emptyVisit) && problem(visit, today, true)) {
    throw new Error('Invalid draft');
  }
}

export function saveSnapshot({ visit, history, editing }, now = Date.now()) {
  const data = { visit, history, editing, savedAt: now };
  validate(data, now);
  window.localStorage.setItem(key, JSON.stringify(data));
  return now + lifetime;
}

export function readSnapshot(now = Date.now()) {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return null;
  const data = JSON.parse(raw);
  if (Number.isSafeInteger(data.savedAt) && now >= data.savedAt + lifetime) {
    clearSnapshot();
    return null;
  }
  validate(data, now);
  return data;
}
