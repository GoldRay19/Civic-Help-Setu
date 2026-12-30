import { Component, lazy, Suspense } from 'react';

const Guide = lazy(() => import('./DistrictFactorySafetyGuide.jsx'));

export class FactorySafetyErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div role="alert" style={{ padding: '1.5rem', maxWidth: '720px', margin: '0 auto' }}>
          <h1>Factory safety guide could not be loaded</h1>
          <p>
            For immediate workplace danger in India, leave the hazard zone and call{' '}
            <a href="tel:112">112</a>. For free legal aid, call <a href="tel:15100">15100</a>.
          </p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload guide
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Workspace() {
  return (
    <FactorySafetyErrorBoundary>
      <Suspense fallback={<p role="status">Loading factory safety guide…</p>}>
        <Guide />
      </Suspense>
    </FactorySafetyErrorBoundary>
  );
}
