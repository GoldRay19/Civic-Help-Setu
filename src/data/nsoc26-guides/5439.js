import { createElement, lazy, Suspense } from 'react';

const Monitor = lazy(() => import('../../features/schoolRepairMonitor/Monitor.jsx'));

export default {
  id: '5439',
  title: 'Public School Infrastructure Safety Disclosure and Repair Follow-up Monitor',
  summary: 'Find the school authority, compare inspection notices and track repair enquiries from first contact to follow-up.',
  workspace() {
    return createElement(Suspense, {
      fallback: createElement('p', { role: 'status' }, 'Loading the school repair monitor…'),
    }, createElement(Monitor));
  },
};
