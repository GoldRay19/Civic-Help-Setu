
import ToiletAuditWorkspace from '../features/toiletAudit/ToiletAuditWorkspace';

import ToiletAuditNetworkWorkspace from '../features/toiletAuditNetwork/ToiletAuditNetworkWorkspace';


export default function PublicToiletAuditNetworkPage() {
  return (
    <div className="section">
      <div className="container" style={{ maxWidth: '1180px', margin: '0 auto', width: '100%' }}>

        <ToiletAuditWorkspace />

        <ToiletAuditNetworkWorkspace />

      </div>
    </div>
  );
}
