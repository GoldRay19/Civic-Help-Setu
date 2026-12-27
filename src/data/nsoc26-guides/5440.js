import { createElement, lazy, Suspense } from 'react';

const Navigator = lazy(() => import('../../features/labourWelfareBoard/Navigator.jsx'));

export default {
  id: '5440',
  title: 'State Labour Welfare Board Registration, Contribution and Benefit Decision Navigator',
  summary: 'Check the board for your workplace, compare contribution records and prepare questions about a registration or benefit decision.',
  workspace() {
    return createElement(Suspense, {
      fallback: createElement('p', { role: 'status' }, 'Loading labour welfare guidance…'),
    }, createElement(Navigator));
  },
};
