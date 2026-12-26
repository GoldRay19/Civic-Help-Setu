import { Component, createElement, lazy, Suspense } from 'react';

const Workspace = lazy(() => import('../../features/socialPensionDelay/Workspace.jsx'));

class WorkspaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return createElement(
        'div',
        { role: 'alert', className: 'ng-notice' },
        createElement('strong', null, 'Could not load the pension workspace. '),
        createElement('span', null, 'Check your connection or refresh the page to try again.')
      );
    }
    return this.props.children;
  }
}

export default {
  id: '5437',
  title: 'Multi-Department Social Pension Application Dependency and Delay Resolution Workspace',
  summary: 'Trace a social pension application across offices, match replies to requests and prepare a follow-up about a missing update.',
  workspace() {
    return createElement(
      WorkspaceErrorBoundary,
      null,
      createElement(
        Suspense,
        {
          fallback: createElement('p', { role: 'status', 'aria-busy': 'true' }, 'Loading the pension workspace…'),
        },
        createElement(Workspace)
      )
    );
  },
};
