import { safeHttpUrl } from '../../../utils/safeContent.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function EscalationCorrectionPanel({ rules, sourceReports, onClearFlag }) {
  const correctionUrl = safeHttpUrl(rules.correctionRoute?.url);
  const escalationUrl = safeHttpUrl(rules.escalationRoute?.url);
  const flaggedList = Object.entries(sourceReports || {});

  return (
    <SectionCard
      id="spd-escalation-heading"
      kicker="05 · Correction, reporting & official escalation routes"
      title="Correction & escalation paths"
      badge={<ProvenanceBadge tone={rules.isCustom ? 'user_configured' : 'official'} />}
    >
      <p className="spd-muted">
        Escalation and record-correction options are shown only where an official route is documented for the chosen jurisdiction. Never pay unofficial agents or assume automatic deadlines.
      </p>

      <div className="spd-two-col">
        <div className="spd-subpanel">
          <div className="spd-subpanel-head">
            <h3>Record / jurisdiction correction route</h3>
            <ProvenanceBadge
              tone={rules.correctionRoute?.exists ? (rules.isCustom ? 'user_configured' : 'official') : 'unavailable'}
              text={rules.correctionRoute?.exists ? 'Documented route' : 'Unverified locally'}
            />
          </div>
          <p>
            <strong>{rules.correctionRoute?.title}</strong>
          </p>
          <p className="spd-muted">Authority: {rules.correctionRoute?.authority}</p>
          <p>{rules.correctionRoute?.instructions}</p>
          {correctionUrl ? (
            <p>
              <a href={correctionUrl} target="_blank" rel="noreferrer">
                Open official correction reference
              </a>
            </p>
          ) : (
            <p className="spd-muted">No direct URL preloaded; verify the responsible office through official portals.</p>
          )}
        </div>

        <div className="spd-subpanel">
          <div className="spd-subpanel-head">
            <h3>Grievance / appellate escalation route</h3>
            <ProvenanceBadge
              tone={rules.escalationRoute?.exists ? (rules.isCustom ? 'user_configured' : 'official') : 'unavailable'}
              text={rules.escalationRoute?.exists ? 'Documented route' : 'Unverified locally'}
            />
          </div>
          <p>
            <strong>{rules.escalationRoute?.title}</strong>
          </p>
          <p className="spd-muted">Authority: {rules.escalationRoute?.authority}</p>
          <p>{rules.escalationRoute?.instructions}</p>
          {escalationUrl ? (
            <p>
              <a href={escalationUrl} target="_blank" rel="noreferrer">
                Open official grievance / appeal reference
              </a>
            </p>
          ) : (
            <p className="spd-muted">
              Confirm applicability on{' '}
              <a href={safeHttpUrl('https://services.india.gov.in/')} target="_blank" rel="noreferrer">
                services.india.gov.in
              </a>{' '}
              or{' '}
              <a href={safeHttpUrl('https://pgportal.gov.in/')} target="_blank" rel="noreferrer">
                pgportal.gov.in
              </a>
              .
            </p>
          )}
        </div>
      </div>

      <div className="spd-subpanel">
        <h3>Flagged / reported source issues ({flaggedList.length})</h3>
        {flaggedList.length === 0 ? (
          <p className="spd-empty-inline">No official source has been flagged as unavailable or needing correction.</p>
        ) : (
          <ul className="spd-compact-list">
            {flaggedList.map(([sourceId, info]) => (
              <li key={sourceId}>
                <div>
                  <strong>{sourceId}</strong> · {info.day || 'Recorded locally'}
                  <p>{info.reason}</p>
                </div>
                <button
                  type="button"
                  className="spd-btn-link"
                  onClick={() => onClearFlag(sourceId)}
                >
                  Clear flag
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}
