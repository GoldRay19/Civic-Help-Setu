import { useEffect, useState } from 'react';
import PublicChildcareExplorer from '../features/4900-public-childcare-explorer/PublicChildcareExplorer.jsx';

export default function PublicChildcareExplorerPage({ offline: forcedOffline, initialTab } = {}) {
  const [networkOffline, setNetworkOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    document.title = 'Public Childcare Service Quality, Capacity & Inspection Explorer | Civic Help Setu';
    const onOnline = () => setNetworkOffline(false);
    const onOffline = () => setNetworkOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const offline = typeof forcedOffline === 'boolean' ? forcedOffline : networkOffline;

  return (
    <main aria-label="Public Childcare Service Quality, Capacity and Inspection Record Explorer">
      <PublicChildcareExplorer offlineOverride={offline} initialTab={initialTab} />
    </main>
  );
}
