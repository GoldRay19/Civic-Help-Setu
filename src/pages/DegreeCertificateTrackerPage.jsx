import { useEffect } from 'react';
import DegreeCertificateTracker from '../features/degreeCertificateTracker/DegreeCertificateTracker.jsx';

export default function DegreeCertificateTrackerPage({ initialPolicyId, initialTab } = {}) {
  useEffect(() => {
    document.title =
      'Public University Degree Certificate Dispatch & Duplicate Issuance Tracker | Civic Help Setu';
  }, []);

  return (
    <main aria-label="Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker">
      <DegreeCertificateTracker initialPolicyId={initialPolicyId} initialTab={initialTab} />
    </main>
  );
}
