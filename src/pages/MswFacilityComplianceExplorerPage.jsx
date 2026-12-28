import { useEffect, useState } from 'react';
import MswFacilityComplianceExplorer from '../features/mswFacilityComplianceExplorer/MswFacilityComplianceExplorer.jsx';

export default function MswFacilityComplianceExplorerPage({
  offline: forcedOffline,
  initialTab,
  loadSnapshot,
} = {}) {
  const [networkOffline, setNetworkOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );

  useEffect(() => {
    document.title =
      'Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer | Civic Help Setu';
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
    <MswFacilityComplianceExplorer
      offlineOverride={offline}
      initialTab={initialTab}
      loadSnapshot={loadSnapshot}
    />
  );
}
