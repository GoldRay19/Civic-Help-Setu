import { createElement, lazy, Suspense } from 'react';

const Tracker = lazy(() => import('../../features/districtHospitalGrievance/Tracker.jsx'));

export default {
  id: '5438',
  title: 'District Public Hospital Patient Grievance Routing and Response Tracker',
  summary: 'Find a public hospital contact, prepare an administrative enquiry and keep track of acknowledgements, transfers and replies.',
  workspace() {
    return createElement(Suspense, {
      fallback: createElement('p', { role: 'status' }, 'Loading the hospital grievance tracker…'),
    }, createElement(Tracker));
  },
};
