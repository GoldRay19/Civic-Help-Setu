import { Link, useSearchParams } from 'react-router-dom';
import MunicipalParkClosureTracker from './MunicipalParkClosureTracker.jsx';

/**
 * Dedicated route target for `/learn/municipal-park-closure-tracker/report-outdated`
 * so citizens and maintainers can directly open the outdated-record reporting workflow.
 */
export default function ReportOutdatedRoute() {
  const [searchParams] = useSearchParams();
  const parkId = searchParams.get('park') || '';

  return (
    <div>
      <div
        style={{
          maxWidth: 'var(--max-w-content, 1200px)',
          margin: '0 auto',
          padding: '0.75rem var(--page-gutter, 1.25rem) 0',
        }}
      >
        <Link to="/learn/municipal-park-closure-tracker">
          &larr; Back to Municipal Park Closure &amp; Restoration Tracker
        </Link>
      </div>
      <MunicipalParkClosureTracker
        initialTab="report-outdated"
        initialParkId={parkId}
      />
    </div>
  );
}
