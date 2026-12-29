import { Component, lazy, Suspense } from 'react';

const Hub = lazy(() => import('./IndustrialHazardSafetyHub.jsx'));

export class HubErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert">
      <p>The safety information workspace could not be loaded.</p>
      <p>For immediate danger in India, contact emergency services on <a href="tel:112">112</a>.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload workspace</button>
    </div>;
    return this.props.children;
  }
}

export default function Workspace() {
  return <HubErrorBoundary>
    <Suspense fallback={<p role="status">Loading safety information…</p>}>
      <Hub />
    </Suspense>
  </HubErrorBoundary>;
}
