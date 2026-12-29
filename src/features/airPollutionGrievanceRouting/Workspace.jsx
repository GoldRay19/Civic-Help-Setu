/**
 * @file Workspace.jsx
 * @description Lazy-loaded wrapper with accessible error boundary and fallback
 * for the Air Pollution Grievance Evidence and Multi-Authority Routing System (#6883).
 */

import { Component, lazy, Suspense } from 'react';
import { LoadingState } from '../../components/common/AsyncStatePanel.jsx';

const AirPollutionGrievanceRouting = lazy(
  () => import('./AirPollutionGrievanceRouting.jsx')
);

export class GrievanceRoutingErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="apgr-boundary" role="alert">
          <h2>Air pollution routing workspace could not be loaded</h2>
          <p>
            Please reload the page to try again. Civic Help Setu is an information aid only; for
            immediate health or safety danger in India, dial <a href="tel:112">112</a>.
          </p>
          <button
            type="button"
            className="apgr-btn apgr-btn--primary"
            onClick={() => window.location.reload()}
          >
            Reload workspace
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function Workspace(props) {
  return (
    <GrievanceRoutingErrorBoundary>
      <Suspense
        fallback={
          <LoadingState
            title="Loading air pollution grievance router"
            message="Preparing jurisdiction rules and official-source metadata..."
          />
        }
      >
        <AirPollutionGrievanceRouting {...props} />
      </Suspense>
    </GrievanceRoutingErrorBoundary>
  );
}
