import { Component, lazy, Suspense } from 'react';

const Navigator = lazy(() => import('./Navigator.jsx'));

export class WorkspaceBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div role="alert">
      <p>The ration guidance workspace could not be loaded.</p>
      <p>Check the official <a href="https://www.nfsa.gov.in/portal/State_Food_Portals">State/UT food portal directory</a> for your state.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload workspace</button>
    </div>;
    return this.props.children;
  }
}

export default function Workspace() {
  return <WorkspaceBoundary>
    <Suspense fallback={<p role="status" aria-busy="true">Loading ration guidance…</p>}>
      <Navigator />
    </Suspense>
  </WorkspaceBoundary>;
}
