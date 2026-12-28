import { useEffect, useState } from 'react';
import { validCommand, validReview } from '../services/sourceReviewContract';

async function request(endpoint, command, token, signal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, 8000);
  try {
    const response = await fetch(endpoint, {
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
    signal?.removeEventListener('abort', cancel);
  }
}

export function useSourceReviews(endpoint, directory) {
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
    request(endpoint, null, null, controller.signal).then(({ reviews: rows }) => {
      if (controller.signal.aborted) return;
      const current = {};
      for (const record of directory.records) {
        const matches = rows.filter(item => item?.id === record.id);
        if (matches.length === 1 && validReview(matches[0], record)) current[record.id] = matches[0];
      }
      setReviews(current);
      setStatus(directory.partial || Object.keys(current).length !== directory.records.length ? 'partial' : '');
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('failed');
    });
    return () => controller.abort();
  }, [online, refresh, endpoint, directory]);

  async function submit(record, revision, action, reason, admin) {
    const command = { id: record.id, version: record.version, action, reason, revision };
    if (!validCommand(command, record)) throw Error('Invalid command');
    const token = action === 'submit' ? null : await admin?.getSessionToken();
    if (action !== 'submit' && !token) throw Error('Authentication required');
    const { review } = await request(endpoint, command, token);
    if (!validReview(review, record) || review.revision < revision) throw Error('Invalid review');
    setReviews(old => old[record.id]?.revision > review.revision ? old : { ...old, [record.id]: review });
  }

  return { reviews, status: online ? status : 'offline', reload, submit };
}
