import { useEffect, useState } from 'react';
import { catalog, usable, validReview } from './catalog';

export const records = usable(catalog);

async function request(command, token, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  const timer = setTimeout(abort, 8000);
  try {
    const response = await fetch('/api/land-acquisition', {
      method: command ? 'POST' : 'GET', cache: 'no-store', signal: controller.signal,
      headers: {
        ...(command && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: command ? JSON.stringify(command) : undefined,
    });
    if (!response.ok) throw Error(String(response.status));
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function useReviews() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const [reviews, setReviews] = useState({});
  const [status, setStatus] = useState('loading');
  const [refresh, setRefresh] = useState(0);
  const reload = () => {
    setStatus('loading');
    setRefresh(n => n + 1);
  };

  useEffect(() => {
    const connect = () => { setOnline(true); reload(); };
    const disconnect = () => setOnline(false);
    window.addEventListener('online', connect);
    window.addEventListener('offline', disconnect);
    return () => {
      window.removeEventListener('online', connect);
      window.removeEventListener('offline', disconnect);
    };
  }, []);

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    request(null, null, controller.signal).then(({ reviews: rows }) => {
      if (controller.signal.aborted) return;
      const data = {};
      for (const record of records) {
        const matches = rows.filter(row => row?.id === record.id);
        if (matches.length === 1 && validReview(record, matches[0])) data[record.id] = matches[0];
      }
      setReviews(data);
      setStatus(Object.keys(data).length === catalog.length ? '' : 'partial');
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('failed');
    });
    return () => controller.abort();
  }, [online, refresh]);

  async function change(record, revision, action, reason, admin) {
    const token = action === 'report' ? null : await admin?.getSessionToken();
    if (action !== 'report' && !token) throw Error('401');
    const { id, version } = record;
    const { review } = await request({ id, version, revision, action, reason }, token);
    if (!validReview(record, review) || review.revision < revision) throw Error('409');
    setReviews(old => ({ ...old, [id]: review }));
  }

  return { reviews, status: online ? status : 'offline', reload, change };
}
