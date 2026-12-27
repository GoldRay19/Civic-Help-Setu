import { createElement, lazy, Suspense } from 'react';

const Register = lazy(() => import('../../features/worksiteRegister/Workspace.jsx'));

export default {
  id: '5441',
  title: 'Public Infrastructure Worksite Notice and Citizen Inspection Evidence Register',
  summary: 'Compare a worksite notice with dated observations, track an enquiry and prepare a follow-up for the responsible office.',
  workspace() {
    return createElement(Suspense, {
      fallback: createElement('p', { role: 'status' }, 'Loading the worksite register…'),
    }, createElement(Register));
  },
};
