import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { AUTHORITIES, OFFICIAL_SOURCES } from './catalog.js';
import { findNoticeOverlaps, selectEmergencyNotices } from './emergencyNoticeEngine.js';
import { sanitizeOfficialUrl } from './privacy.js';

const OPERATOR_TIERS = new Set(['central', 'state', 'municipal_operator', 'metro_spv']);
const OPERATOR_IDS = new Set(['indian-railways', 'dmrc-delhi', 'pmpml-pune', 'best-mumbai', 'msrtc', 'dtc-delhi', 'bmtc-bengaluru', 'ksrtc', 'mtc-chennai']);
const OPERATOR_SOURCE_IDS = new Set(['src-railmadad', 'src-ir-grievance', 'src-dmrc', 'src-pmpml-notices', 'src-best', 'src-msrtc', 'src-dtc-charter', 'src-bmtc-notices', 'src-ksrtc', 'src-mtc-advisories', 'src-missing-metro-regional']);
const NOTICE_TYPE_LABELS = {
  temporary_route: 'Temporary route or stop change',
  suspension: 'Service suspension',
  pickup_point: 'Designated pickup point',
  accessibility_advisory: 'Accessible travel advisory',
};
const SERVICE_AREAS = [
  'Bengaluru',
  'Chennai',
  'Delhi NCT',
  'Mumbai',
  'Pune & Pimpri-Chinchwad',
  'All India Railways',
];

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not stated' : `${date.toLocaleString()} (${date.toISOString()})`;
}

function SourceLink({ source, leavesNotice }) {
  const url = sanitizeOfficialUrl(source?.url);
  if (!url || source?.coverage === 'missing' || source?.coverage === 'unsupported') {
    return <span className="ptd-meta">Official source unavailable for this operator in the catalog.</span>;
  }
  return <a className="ptd-link" href={url} target="_blank" rel="noopener noreferrer">{source.title} {leavesNotice}</a>;
}

export default function EmergencyTransportNoticesPanel({ notices, now, leavesNotice }) {
  const [operatorId, setOperatorId] = useState('all');
  const [serviceArea, setServiceArea] = useState('all');
  const [showHistory, setShowHistory] = useState(false);
  const selected = useMemo(
    () => selectEmergencyNotices(notices, { operatorId, serviceArea, now }),
    [notices, operatorId, serviceArea, now],
  );
  const overlaps = useMemo(() => findNoticeOverlaps(selected.active), [selected.active]);
  const operatorAuthorities = AUTHORITIES.filter((authority) => OPERATOR_TIERS.has(authority.tier) && OPERATOR_IDS.has(authority.id));
  const relevantSources = OFFICIAL_SOURCES.filter((source) => OPERATOR_SOURCE_IDS.has(source.id) &&
    (operatorId === 'all' || source.authorityId === operatorId),
  );

  return (
    <section className="ptd-panel" aria-labelledby="ptd-emergency-notices-title">
      <div className="ptd-card">
        <h2 id="ptd-emergency-notices-title">Emergency transport continuity notices</h2>
        <p>
          Only notices checked against a listed operator source appear as verified here. This page
          does not track vehicles live and does not approve community-submitted routes as evacuation
          services. Confirm the latest instruction with the operator before travelling.
        </p>
        <div className="ptd-controls-grid">
          <div className="ptd-field">
            <label htmlFor="ptd-emergency-operator">Transport operator</label>
            <select id="ptd-emergency-operator" value={operatorId} onChange={(event) => setOperatorId(event.target.value)}>
              <option value="all">All listed operators</option>
              {operatorAuthorities.map((authority) => <option key={authority.id} value={authority.id}>{authority.name}</option>)}
            </select>
          </div>
          <div className="ptd-field">
            <label htmlFor="ptd-emergency-area">District / service area</label>
            <select id="ptd-emergency-area" value={serviceArea} onChange={(event) => setServiceArea(event.target.value)}>
              <option value="all">All service areas</option>
              {SERVICE_AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
            </select>
          </div>
        </div>
      </div>

      {overlaps.length > 0 && (
        <div className="ptd-banner ptd-banner--warning" role="status">
          Separate operators have notices for overlapping service areas and times. These routes are
          kept separate; confirm each instruction with its operator.
        </div>
      )}

      {selected.upcoming.length > 0 && (
        <section className="ptd-card" aria-labelledby="ptd-emergency-upcoming-title">
          <h3 id="ptd-emergency-upcoming-title">Scheduled notices</h3>
          <ul className="ptd-list">
            {selected.upcoming.map((notice) => (
              <li className="ptd-item" key={notice.id}>
                <span className="ptd-badge">Starts {dateLabel(notice.effectiveFrom)}</span>{' '}
                <strong>{notice.operatorName} · {notice.serviceArea}</strong>
                <p>{notice.routeSummary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ptd-card" aria-labelledby="ptd-emergency-active-title">
        <h3 id="ptd-emergency-active-title">Active verified notices</h3>
        {selected.active.length === 0 && selected.stale.length === 0 ? (
          <EmptyState
            title="No current verified emergency transport notices in this catalog"
            message="No route, pickup point, suspension, or accessible travel advisory has been entered as a verified official notice. Use the operator source links below; no live service or vehicle position is inferred."
          />
        ) : (
          <>
          {selected.active.length === 0 ? (
            <p className="ptd-meta">No current notice is available; the stale notice details below are withheld pending a fresh source check.</p>
          ) : <ul className="ptd-list">
            {selected.active.map((notice) => {
              const source = OFFICIAL_SOURCES.find((item) => item.id === notice.sourceId);
              return (
                <li className="ptd-item ptd-item--official" key={notice.id}>
                  <div className="ptd-badge-row">
                    <span className="ptd-badge ptd-badge--official">Verified official notice</span>
                    <span className="ptd-badge">{NOTICE_TYPE_LABELS[notice.noticeType]}</span>
                  </div>
                  <h4>{notice.operatorName} · {notice.serviceArea}</h4>
                  <p>{notice.routeSummary}</p>
                  {notice.pickupPoint && <p><strong>Pickup point:</strong> {notice.pickupPoint}</p>}
                  {notice.accessibilitySummary && <p><strong>Accessible travel:</strong> {notice.accessibilitySummary}</p>}
                  <p className="ptd-meta">
                    Published {dateLabel(notice.publishedAt)} · Last checked {dateLabel(notice.lastVerifiedAt)}
                    {notice.effectiveUntil ? ` · Effective until ${dateLabel(notice.effectiveUntil)}` : ' · End time not stated by the source'}
                  </p>
                  <p className="ptd-meta"><strong>Jurisdiction:</strong> {notice.serviceArea}</p>
                  <p><SourceLink source={source} leavesNotice={leavesNotice} /></p>
                </li>
              );
            })}
          </ul>}
          </>
        )}
        {selected.stale.length > 0 && (
          <div className="ptd-banner ptd-banner--warning" role="status">
            <strong>Stale notices withheld:</strong> {selected.stale.length} notice(s) were last checked
            more than 24 hours ago. Their route details are hidden; check the source directly.
          </div>
        )}
      </section>

      {showHistory && (
        <section className="ptd-card" aria-labelledby="ptd-emergency-history-title">
        <h3 id="ptd-emergency-history-title">Withdrawn, revised, and expired notice history</h3>
          {selected.history.length === 0 ? (
            <p className="ptd-meta">No withdrawn or superseded notices match these filters.</p>
          ) : (
            <ul className="ptd-list">
              {selected.history.map((notice) => (
                <li className="ptd-item" key={notice.id}>
                  <span className="ptd-badge">{notice.displayStatus}</span>{' '}
                  <strong>{notice.operatorName} · {notice.serviceArea}</strong>
                  <p>{notice.routeSummary}</p>
                  <p className="ptd-meta">Last checked {dateLabel(notice.lastVerifiedAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <button className="ptd-btn ptd-btn--secondary" type="button" aria-expanded={showHistory} onClick={() => setShowHistory((value) => !value)}>
        {showHistory ? 'Hide notice history' : 'Show withdrawn, revised, and expired history'}
      </button>

      <section className="ptd-card" aria-labelledby="ptd-emergency-sources-title">
        <h3 id="ptd-emergency-sources-title">Official operator sources and coverage</h3>
        <p>Source links were last checked on the dates shown in the catalog. A checked landing page does not confirm a live route or current pickup point.</p>
        <ul className="ptd-list">
          {relevantSources.map((source) => {
            const authority = AUTHORITIES.find((item) => item.id === source.authorityId);
            const jurisdiction = source.id === 'src-missing-metro-regional'
              ? 'Pune / Bengaluru / Chennai metro operators (source not verified)'
              : authority?.jurisdiction || 'Jurisdiction not stated';
            return (
              <li className="ptd-item" key={source.id}>
                <strong>{source.title}</strong> · {jurisdiction}
                <p className="ptd-meta">Last verified: {source.lastVerifiedDate || 'Not published'} · {source.scopeLimit}</p>
                <SourceLink source={source} leavesNotice={leavesNotice} />
              </li>
            );
          })}
        </ul>
      </section>
    </section>
  );
}
