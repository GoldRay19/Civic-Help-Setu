import { useMemo, useRef, useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { useSourceReviews } from '../../hooks/useSourceReviews';
import { istDay } from '../../services/issue2356ScholarshipAlertService.js';
import { officialSources, sourceReasons } from './catalog.js';
import {
  assetStatus, assessOfficialSource, blankDatasetTemplate, exportJourneySummary, filterStations, findJourneys,
  latestById, parseDatasetJSON, sourceAge,
} from './model.js';
import './workspace.css';

const EMPTY_FILTERS = { query: '', state: '', district: '', authority: '', liftStatus: '', freshness: '' };
const OBSERVATION_TYPES = [
  ['lift-unavailable', 'Lift appears unavailable'],
  ['step-free-gap', 'Step-free path may be interrupted'],
  ['transfer-wayfinding', 'Transfer directions or signs need checking'],
  ['boarding-gap', 'Boarding point needs checking'],
  ['other', 'Other accessibility detail needs review'],
];
const PER_PAGE = 25;
const SOURCE_DIRECTORY = Object.freeze({ records: officialSources, partial: false });
const dateLabel = value => value || 'Not stated by source';
const modeStatus = value => value === 'step-free' ? 'Step-free stated in source' : value === 'stairs' ? 'Stairs stated in source' : 'Unknown · confirm with operator';
const stateLabel = status => ({
  verified: 'Source-reviewed', unverified: 'Imported · unverified', unknown: 'Unknown', constraint: 'Source-reviewed constraint',
  'unverified-unknown': 'Imported · unknown or stale', 'unverified-constraint': 'Imported · recorded constraint not confirmed',
}[status] || status);

function downloadText(name, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function SourceReview({ record, row, data, admin }) {
  const [reason, setReason] = useState('changed');
  const [confirmed, setConfirmed] = useState(false);
  const [message, setMessage] = useState('');
  const busy = message === 'Sending…';
  async function submit(action) {
    setMessage('Sending…');
    try {
      await data.submit(record, row.review?.revision || 0, action, action === 'publish' ? 'verified' : reason, admin);
      setMessage(action === 'submit' ? 'Source flag sent to the editorial queue. This did not contact the operator.' : 'Editorial source status updated.');
    } catch {
      setMessage('The update was not confirmed. Refresh the review status and check permissions before retrying.');
    }
  }
  return <details className="tia-review">
    <summary>Report a source problem{admin ? ' or review source' : ''}</summary>
    <p>Only the fixed source ID, version, review revision, and selected reason are sent. No journey or passenger details are sent.</p>
    <label>Reason
      <select value={reason} onChange={event => { setReason(event.target.value); setMessage(''); }} disabled={busy}>
        {Object.entries(sourceReasons).filter(([key]) => key !== 'appeal').map(([key, value]) => <option value={key} key={key}>{value}</option>)}
      </select>
    </label>
    <button type="button" disabled={busy || data.status === 'offline'} onClick={() => submit('submit')}>Send source flag</button>
    {admin && <fieldset>
      <legend>Editorial review · administrator only</legend>
      <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I checked this source with its issuing authority today.</label>
      <button type="button" disabled={!confirmed || busy} onClick={() => submit('publish')}>Record source check</button>
      <button type="button" className="tia-secondary" disabled={busy} onClick={() => submit('withhold')}>Withhold source card</button>
    </fieldset>}
    <p role="status">{message}</p>
  </details>;
}

function SourceCard({ record, row, data, admin }) {
  return <article className="tia-source-card">
    <p className="tia-kicker">{record.state} · {record.authority}</p>
    <h3>{record.source.availability === 'available'
      ? <a href={record.source.url} target="_blank" rel="noopener noreferrer">{record.source.title} ↗</a>
      : record.source.title}</h3>
    <p>{record.scope}</p>
    {record.contactLabel && <p><strong>Operator contact:</strong> {record.contactUrl
      ? <a href={record.contactUrl} target="_blank" rel="noopener noreferrer">{record.contactLabel} ↗</a>
      : record.contactLabel}</p>}
    <dl className="tia-source-meta">
      <div><dt>Jurisdiction</dt><dd>{record.jurisdiction}</dd></div>
      <div><dt>Published</dt><dd>{dateLabel(record.source.published)}</dd></div>
      <div><dt>Effective</dt><dd>{dateLabel(record.source.effective)}</dd></div>
      <div><dt>Last checked</dt><dd>{row.checked || 'Unavailable'}</dd></div>
    </dl>
    <p className={row.alerts.length ? 'tia-alert' : 'tia-good'} role="status">
      {row.alerts.length ? row.alerts.join(' · ') : 'Source listed; check the operator’s current details before travel.'}
    </p>
    {row.pending.length > 0 && <p>Unverified flags queued: {row.pending.map(code => sourceReasons[code]).join(', ')}</p>}
    <SourceReview record={record} row={row} data={data} admin={admin} />
  </article>;
}

function SourceCitation({ dataset, sourceId }) {
  const source = dataset?.sources.find(item => item.id === sourceId);
  if (!source) return <span>Source record unavailable</span>;
  const link = source.url;
  return <span className="tia-citation">
    {link && <a href={link} target="_blank" rel="noopener noreferrer">{source.title} ↗</a>}
    <small>{source.jurisdiction.state || source.jurisdiction.country} · published {dateLabel(source.publishedAt)} · retrieved {dateLabel(source.retrievedAt)} · last verified {dateLabel(source.lastVerifiedAt)}</small>
  </span>;
}

function JourneyCard({ journey, index, dataset }) {
  return <article className="tia-journey-card">
    <h3>Option {index + 1}: {stateLabel(journey.status)}</h3>
    <ol className="tia-station-chain">
      {journey.stations.map((station, stationIndex) => <li key={station.id}>
        <strong>{station.name}</strong>
        <span>{[station.jurisdiction.locality, station.jurisdiction.district, station.jurisdiction.state].filter(Boolean).join(' · ')}</span>
        <small>Step-free station access: {modeStatus(station.access.stepFree)}</small>
        <small>Station record last verified: {station.lastVerifiedAt || 'Unknown'}</small>
        <SourceCitation dataset={dataset} sourceId={station.sourceId} />
        {stationIndex < journey.parts.length && <div className="tia-transfer">
          <p><strong>Transfer {stationIndex + 1}:</strong> {journey.parts[stationIndex].transfer.description}</p>
          <p>{modeStatus(journey.parts[stationIndex].transfer.stepFreeStatus)} · record last verified {journey.parts[stationIndex].transfer.lastVerifiedAt || 'unknown'}</p>
          {journey.parts[stationIndex].assets.length > 0 && <ul>
            {journey.parts[stationIndex].assets.map((asset, assetIndex) => {
              const status = journey.parts[stationIndex].statuses[assetIndex];
              return <li key={asset?.id || assetIndex}>
                Required {asset?.type || 'accessibility asset'}: {asset?.id || 'record unavailable'} · {status?.status || 'unknown'}
                {status?.freshness !== 'current' && ' · status stale or not time-verified'}
                <small>Asset last verified: {asset?.lastVerifiedAt || 'unknown'}</small>
                {asset?.sourceId && <SourceCitation dataset={dataset} sourceId={asset.sourceId} />}
                {status?.notice && <p>Related notice: {status.notice.title} · {status.notice.status} · effective {status.notice.effectiveFrom || 'unknown'} to {status.notice.effectiveUntil || 'not stated'} · checked {status.notice.lastVerifiedAt || 'unknown'}<SourceCitation dataset={dataset} sourceId={status.notice.sourceId} /></p>}
              </li>;
            })}
          </ul>}
          <SourceCitation dataset={dataset} sourceId={journey.parts[stationIndex].transfer.sourceId} />
        </div>}
      </li>)}
    </ol>
    {journey.status === 'verified' && <p className="tia-alert">This dataset indicates a source-reviewed route. Confirm live conditions with the operator before travel.</p>}
    {journey.status === 'unverified' && <p className="tia-alert">This route is based on locally imported data not reviewed by Civic Help Setu. Do not rely on it as confirmed accessible.</p>}
    {journey.status === 'unknown' && <p className="tia-alert">At least one transfer or lift status is unknown or stale. Unknown does not mean operational.</p>}
    {journey.status === 'constraint' && <p className="tia-alert">A source records stairs or a lift outage on this option. Ask the operator about another transfer path.</p>}
    {journey.status === 'unverified-unknown' && <p className="tia-alert">Imported data has an unknown or stale access step. Confirm the path and lift status with the operator.</p>}
    {journey.status === 'unverified-constraint' && <p className="tia-alert">The imported, unverified file reports stairs or a lift outage. Confirm that constraint directly with the operator.</p>}
  </article>;
}

function ObservationPanel({ stations }) {
  const [stationId, setStationId] = useState('');
  const [observedAt, setObservedAt] = useState(istDay(new Date()));
  const [category, setCategory] = useState(OBSERVATION_TYPES[0][0]);
  const [items, setItems] = useState([]);
  const [message, setMessage] = useState('');
  function addObservation(event) {
    event.preventDefault();
    if (!stationId || !observedAt || observedAt > istDay(new Date())) {
      setMessage('Choose a station and a valid observation date.');
      return;
    }
    setItems(previous => [{ id: 'local-' + Date.now(), stationId, observedAt, category, status: 'unverified-local' }, ...previous]);
    setMessage('Saved in this page only. It was not sent to an operator or published.');
  }
  const stationName = id => stations.find(station => station.id === id)?.name || 'Station no longer in imported data';
  return <section className="tia-panel" aria-labelledby="tia-observation-title">
    <p className="tia-kicker">Local notes · not published</p>
    <h2 id="tia-observation-title">Record an accessibility observation</h2>
    <p>Notes remain in this page’s memory and are cleared when you reload or close it. They are not service reports or official findings.</p>
    {stations.length ? <form onSubmit={addObservation}>
      <label>Station or interchange
        <select value={stationId} onChange={event => setStationId(event.target.value)} required>
          <option value="">Choose a place</option>
          {stations.map(station => <option value={station.id} key={station.id}>{station.name}</option>)}
        </select>
      </label>
      <label>Observation date
        <input type="date" value={observedAt} max={istDay(new Date())} onChange={event => setObservedAt(event.target.value)} required />
      </label>
      <label>Observation category
        <select value={category} onChange={event => setCategory(event.target.value)}>
          {OBSERVATION_TYPES.map(([value, labelText]) => <option key={value} value={value}>{labelText}</option>)}
        </select>
      </label>
      <button type="submit">Add private note</button>
    </form> : <p>Import a network file before adding a location-linked note.</p>}
    <p role="status">{message}</p>
    {items.length > 0 && <>
      <h3>Unverified local observations ({items.length})</h3>
      <ul>{items.map(item => <li key={item.id}>{item.observedAt} · {stationName(item.stationId)} · {OBSERVATION_TYPES.find(row => row[0] === item.category)?.[1]}</li>)}</ul>
      <button type="button" className="tia-secondary" onClick={() => { setItems([]); setMessage('Local observations cleared.'); }}>Delete local observations</button>
    </>}
  </section>;
}

function Workspace() {
  const auth = useOptionalAuth();
  const admin = auth?.user?.isClerk && auth.user.role === 'admin' ? auth : null;
  const sourceData = useSourceReviews('/api/transit-interchange-source-reviews', SOURCE_DIRECTORY);
  const fileRef = useRef(null);
  const [dataset, setDataset] = useState(null);
  const [importMessage, setImportMessage] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const today = istDay(new Date());
  const now = new Date();
  const stationRows = useMemo(() => latestById(dataset?.stations || []), [dataset]);
  const authorityRows = useMemo(() => dataset?.authorities || [], [dataset]);
  const stateOptions = [...new Set(stationRows.map(row => row.jurisdiction.state).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));
  const districtOptions = [...new Set(stationRows.filter(row => !filters.state || row.jurisdiction.state === filters.state).map(row => row.jurisdiction.district).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en'));
  const visibleStations = filterStations(dataset, { ...filters, today, now });
  const pages = Math.max(1, Math.ceil(visibleStations.length / PER_PAGE));
  const currentPage = Math.min(page, pages);
  const currentStations = visibleStations.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
  const journeys = findJourneys(dataset, fromId, toId, today, { now });
  const sourceRows = officialSources.map(record => ({ record, ...assessOfficialSource(record, sourceData.reviews[record.id], today) }));
  const sourceFlagCount = sourceRows.reduce((count, row) => count + row.pending.length, 0);

  function patchFilters(key, value) {
    setFilters(old => ({ ...old, [key]: value, ...(key === 'state' ? { district: '' } : {}) }));
    setPage(1);
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json')) {
      setImportMessage('Choose a JSON file that follows the documented schema.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setImportMessage('The selected file is larger than 1 MB.');
      return;
    }
    try {
      const result = parseDatasetJSON(await file.text());
      if (!result.valid) {
        setImportMessage('Import not loaded: ' + result.errors.join(' · '));
        return;
      }
      setDataset(result.dataset);
      setFromId('');
      setToId('');
      setPage(1);
      setImportMessage('Network imported locally and marked unverified. No file was uploaded.');
    } catch {
      setImportMessage('Could not read that file. Try a valid schema JSON file.');
    }
  }

  function exportJourney() {
    const from = stationRows.find(row => row.id === fromId)?.name || 'Unselected origin';
    const to = stationRows.find(row => row.id === toId)?.name || 'Unselected destination';
    downloadText('transit-accessibility-journey-notes.txt', exportJourneySummary(journeys, { fromName: from, toName: to, exportedAt: today, dataset }));
  }

  return <main className="tia-workspace">
    <header className="tia-hero">
      <p className="tia-kicker">Public transit · access planning</p>
      <h1>Interchange accessibility journey planner</h1>
      <p>Review station access, step-free transfer paths and dated lift notices from source-linked operator records. This is not live service information. Confirm current lift status, boarding details and assistance with the transport operator before travel.</p>
      <p className="tia-note">An unknown lift status is never treated as operational. The planner does not guarantee that a journey is accessible.</p>
    </header>

    <section className="tia-panel" aria-labelledby="tia-import-title">
      <p className="tia-kicker">Local data · versioned JSON</p>
      <h2 id="tia-import-title">Load an operator network record</h2>
      <p>Station, lift and transfer data are not pre-filled because no operator-specific dataset has been reviewed for this feature. Import a JSON export on this device; imported rows stay unverified until maintainers verify the source and publish a reviewed record.</p>
      <div className="tia-actions">
        <label className="tia-file-label">Choose network JSON
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={importFile} />
        </label>
        <button type="button" className="tia-secondary" onClick={() => downloadText('transit-interchange-network-schema-v1.json', blankDatasetTemplate(today))}>Download schema template</button>
        {dataset && <button type="button" className="tia-secondary" onClick={() => {
          setDataset(null); setFromId(''); setToId(''); setFilters(EMPTY_FILTERS); setPage(1);
          setImportMessage('Imported network cleared from this page.');
        }}>Clear imported network</button>}
      </div>
      <p role="status">{importMessage || 'No network dataset loaded. Operator links and source guidance remain available below.'}</p>
      {dataset && <p className="tia-alert">Imported dataset “{dataset.datasetId}” · retrieved {dataset.retrievedAt} · all station and transfer claims are unverified in this browser.</p>}
    </section>

    <section className="tia-panel" aria-labelledby="tia-station-title">
      <div className="tia-section-heading"><div><p className="tia-kicker">Search and filter</p><h2 id="tia-station-title">Stations and interchange records</h2></div>
        <p role="status">{visibleStations.length} {visibleStations.length === 1 ? 'station' : 'stations'} match</p></div>
      <div className="tia-filters">
        <label>Search station, operator or locality<input type="search" maxLength="100" value={filters.query} onChange={event => patchFilters('query', event.target.value)} /></label>
        <label>State / jurisdiction<select value={filters.state} onChange={event => patchFilters('state', event.target.value)}><option value="">All</option>{stateOptions.map(option => <option key={option}>{option}</option>)}</select></label>
        <label>District<select value={filters.district} onChange={event => patchFilters('district', event.target.value)}><option value="">All</option>{districtOptions.map(option => <option key={option}>{option}</option>)}</select></label>
        <label>Operator<select value={filters.authority} onChange={event => patchFilters('authority', event.target.value)}><option value="">All</option>{authorityRows.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</select></label>
        <label>Lift status<select value={filters.liftStatus} onChange={event => patchFilters('liftStatus', event.target.value)}><option value="">Any / unknown</option><option value="operational">Operational in imported record</option><option value="outage">Outage in imported record</option><option value="unknown">Unknown or stale</option></select></label>
        <label>Source freshness<select value={filters.freshness} onChange={event => patchFilters('freshness', event.target.value)}><option value="">All</option><option value="current">Within 90-day review window</option><option value="stale">Stale</option><option value="unknown">Unknown</option></select></label>
      </div>
      <button type="button" className="tia-secondary" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}>Reset filters</button>
      {!dataset && <div className="tia-empty"><h3>No station records loaded</h3><p>There is no reviewed operator station dataset in this version. Open an operator’s official facilities or service-status page, or load a source-linked JSON export.</p></div>}
      {dataset && visibleStations.length === 0 && <p className="tia-empty" role="status">No stations match these filters. Reset filters or check the file’s state and district fields.</p>}
      {currentStations.length > 0 && <div className="tia-table-wrap"><table>
        <caption>Station attributes from the loaded dataset. Imported facts are not verified by Civic Help Setu.</caption>
        <thead><tr><th scope="col">Station</th><th scope="col">Jurisdiction and operator</th><th scope="col">Access notes</th><th scope="col">Lift / assets</th><th scope="col">Source and freshness</th></tr></thead>
        <tbody>{currentStations.map(station => {
          const authority = authorityRows.find(row => row.id === station.authorityId);
          const source = dataset.sources.find(row => row.id === station.sourceId);
          const assets = latestById(dataset.assets.filter(row => row.stationId === station.id));
          return <tr key={station.id + ':' + station.version}>
            <th scope="row">{station.name}<small>Record {station.id} · version {station.version}</small></th>
            <td>{[station.jurisdiction.locality, station.jurisdiction.district, station.jurisdiction.state].filter(Boolean).join(' · ') || 'Jurisdiction unknown'}<small>{authority?.name || 'Authority unavailable'}</small></td>
            <td>Step-free: {modeStatus(station.access.stepFree)}<small>Boarding: {modeStatus(station.access.boarding)} · wayfinding: {modeStatus(station.access.wayfinding)} · information: {modeStatus(station.access.information)}</small></td>
            <td>{assets.length ? assets.map(asset => <div key={asset.id}>{asset.type} · {assetStatusLabel(asset, dataset, today, now)}<SourceCitation dataset={dataset} sourceId={asset.sourceId} /><small>Record checked {asset.lastVerifiedAt || 'unknown'}</small></div>) : 'No lift or accessibility asset record'}</td>
            <td><SourceCitation dataset={dataset} sourceId={station.sourceId} /><small>Record last verified {station.lastVerifiedAt || 'unknown'} · {sourceAge(source, today)} source · imported unverified</small></td>
          </tr>;
        })}</tbody>
      </table></div>}
      {visibleStations.length > PER_PAGE && <nav className="tia-pagination" aria-label="Station result pages">
        <button type="button" className="tia-secondary" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Previous page</button>
        <span>Page {currentPage} of {pages}</span>
        <button type="button" className="tia-secondary" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}>Next page</button>
      </nav>}
    </section>

    <section className="tia-panel" aria-labelledby="tia-journey-title">
      <p className="tia-kicker">Transfer graph</p><h2 id="tia-journey-title">Compare interchange paths</h2>
      <p>The graph follows only transfer records present in the loaded file. It does not infer a connection from a station name, nearby location or map distance.</p>
      {stationRows.length >= 2 ? <div className="tia-journey-form">
        <label>From<select value={fromId} onChange={event => setFromId(event.target.value)}><option value="">Choose origin</option>{stationRows.map(row => <option key={row.id} value={row.id}>{row.name} · {row.jurisdiction.state || row.jurisdiction.country}</option>)}</select></label>
        <label>To<select value={toId} onChange={event => setToId(event.target.value)}><option value="">Choose destination</option>{stationRows.map(row => <option key={row.id} value={row.id}>{row.name} · {row.jurisdiction.state || row.jurisdiction.country}</option>)}</select></label>
        <button type="button" disabled={!fromId || !toId || fromId === toId} onClick={exportJourney}>Export accessible text summary</button>
      </div> : <p className="tia-empty">Load at least two station records to compare paths.</p>}
      {fromId && toId && fromId === toId && <p className="tia-empty" role="status">Choose two different stations to compare a transfer path.</p>}
      {fromId && toId && fromId !== toId && journeys.truncated && <p className="tia-alert" role="status">The graph search reached its limit. More paths may exist; confirm with the operator.</p>}
      {fromId && toId && fromId !== toId && (journeys.length ? <div className="tia-journey-results" aria-live="polite">{journeys.map((journey, index) => <JourneyCard key={journey.stations.map(row => row.id).join('-')} journey={journey} index={index} dataset={dataset} />)}</div> : <p className="tia-empty" role="status">{journeys.truncated ? 'No path returned within the planner search limit. This does not establish that no service or accessible route exists.' : 'No linked path is present in this dataset. This is not proof that no service or accessible path exists.'}</p>)}
      {fromId && toId && journeys.length > 0 && <button type="button" className="tia-secondary" onClick={exportJourney}>Download journey summary</button>}
    </section>

    <div className="tia-observation"><ObservationPanel stations={stationRows} /></div>

    <section className="tia-panel" aria-labelledby="tia-source-title">
      <div className="tia-section-heading"><div><p className="tia-kicker">Official source directory</p><h2 id="tia-source-title">Rules and operator links</h2></div><p role="status">{sourceFlagCount} pending editorial {sourceFlagCount === 1 ? 'flag' : 'flags'}</p></div>
      <p>National references do not establish the condition of a particular station. Operator facility and service-status pages are mode- and network-specific. A source listing is not a confirmed lift status.</p>
      <p className="tia-state-message" role="status">{sourceData.status === 'loading' ? 'Loading source review state…' : sourceData.status === 'offline' ? 'Offline: source cards remain visible; review flags cannot be sent.' : sourceData.status === 'failed' ? 'Source review service unavailable. Retry or check the authority directly.' : sourceData.status === 'partial' ? 'Some source review records are missing. Treat affected details as unverified.' : 'Source review status loaded.'}</p>
      {['failed', 'partial'].includes(sourceData.status) && <button type="button" className="tia-secondary" onClick={sourceData.reload}>Retry source review</button>}
      <div className="tia-source-grid">{sourceRows.map(({ record, ...row }) => <SourceCard key={record.id} record={record} row={row} data={sourceData} admin={admin} />)}</div>
    </section>
  </main>;
}

function assetStatusLabel(asset, dataset, today, now) {
  const source = dataset.sources.find(row => row.id === asset.sourceId);
  if (sourceAge(source, today) !== 'current') return 'unknown · source stale or unavailable';
  const notices = dataset.notices.filter(row => row.assetId === asset.id);
  const result = assetStatus(asset, notices, today, now, dataset.sources);
  return result.status + (result.freshness !== 'current' ? ' · stale or time not confirmed' : ' · checked within 12 hours');
}

export default Workspace;
