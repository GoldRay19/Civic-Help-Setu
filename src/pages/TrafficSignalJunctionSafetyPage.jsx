import JunctionSafetyCoordinator from '../features/trafficSignalSafety/JunctionSafetyCoordinator';

export default function TrafficSignalJunctionSafetyPage() {
  return (
    <div className="section">
      <div className="container" style={{ maxWidth: '1180px', margin: '0 auto', width: '100%' }}>
        <JunctionSafetyCoordinator />
      </div>
    </div>
  );
}
