import { useEffect, useState } from 'react';
import ApprenticeshipComplianceExplorer from '../features/4904-apprenticeship-compliance-explorer/ApprenticeshipComplianceExplorer.jsx';

export default function ApprenticeshipComplianceExplorerPage({ offline: forcedOffline, initialTab } = {}) {
  const [networkOffline, setNetworkOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  useEffect(() => {
    document.title = 'Public Apprenticeship Employer Compliance & Training Quality Evidence Explorer | Civic Help Setu';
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
    <main aria-label="Public Apprenticeship Employer Compliance and Training Quality Evidence Explorer">
      <ApprenticeshipComplianceExplorer offlineOverride={offline} initialTab={initialTab} />
    </main>
  );
}
