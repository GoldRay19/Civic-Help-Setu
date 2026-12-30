/**
 * @file PublicWaterTestReportNavigator.jsx
 * @description Practical navigator for requesting public drinking-water quality
 * tests and obtaining existing laboratory reports (Issue #8353).
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileSearch,
  FlaskConical,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  COMPANION_TOOLS,
  LOCAL_AUTHORITIES,
  NATIONAL_COMPLAINT_SOURCE_IDS,
  SOURCES_META,
  getAuthorityById,
  getSourceById,
} from './sources.js';
import {
  CONTAMINATION_REPORTING_STEPS,
  LOCATION_CHECKLIST,
  PATHWAYS,
  REPORT_FIELDS_GLOSSARY,
  SOURCE_TYPE_OPTIONS,
  SUSPECTED_VS_VERIFIED,
  buildSummaryDraft,
} from './guideData.js';
import './navigator.css';

function toggleId(currentList, id) {
  return currentList.includes(id)
    ? currentList.filter((item) => item !== id)
    : [...currentList, id];
}

function SourceLinkItem({ source }) {
  if (!source) return null;
  return (
    <li className="pwtr-nav__source-item">
      <a href={source.url} target="_blank" rel="noopener noreferrer">
        {source.title}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
      <p className="pwtr-nav__source-meta">
        {source.authority} · Last checked {source.lastChecked}
      </p>
      <p className="pwtr-nav__source-note">{source.note}</p>
    </li>
  );
}

export default function PublicWaterTestReportNavigator() {
  const [activePathway, setActivePathway] = useState('request_test');
  const [authorityId, setAuthorityId] = useState('other');
  const [ward, setWard] = useState('');
  const [locality, setLocality] = useState('');
  const [sourceTypeId, setSourceTypeId] = useState('public-tap');
  const [observedDate, setObservedDate] = useState('');
  const [observationNote, setObservationNote] = useState('');
  const [existingReportRef, setExistingReportRef] = useState('');
  const [locationChecks, setLocationChecks] = useState([]);
  const [followUpChecks, setFollowUpChecks] = useState({
    request_test: [],
    access_report: [],
  });
  const [statusMessage, setStatusMessage] = useState('');

  const pathway = PATHWAYS[activePathway];
  const authority = getAuthorityById(authorityId);
  const sourceType =
    SOURCE_TYPE_OPTIONS.find((item) => item.id === sourceTypeId) || SOURCE_TYPE_OPTIONS[0];
  const activeFollowUp = followUpChecks[activePathway];

  const authoritySources = authority.sourceIds.map(getSourceById).filter(Boolean);
  const complaintSources = NATIONAL_COMPLAINT_SOURCE_IDS.map(getSourceById).filter(Boolean);

  const summaryDraft = buildSummaryDraft({
    pathwayId: activePathway,
    authorityLabel: authority.label,
    ward,
    locality,
    sourceTypeLabel: sourceType.label,
    observedDate,
    observationNote,
    existingReportRef,
    locationChecks,
    followUpChecks: activeFollowUp,
  });

  function switchPathway(nextId) {
    setActivePathway(nextId);
    setStatusMessage(`Switched to: ${PATHWAYS[nextId].label}`);
  }

  function toggleFollowUp(itemId) {
    setFollowUpChecks((prev) => ({
      ...prev,
      [activePathway]: toggleId(prev[activePathway], itemId),
    }));
  }

  async function handleCopyDraft() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryDraft);
        setStatusMessage('Request summary copied to clipboard.');
      } else {
        setStatusMessage('Clipboard unavailable — select and copy the summary box manually.');
      }
    } catch {
      setStatusMessage('Could not copy automatically — select and copy the summary box manually.');
    }
  }

  function handleResetChecklist() {
    setWard('');
    setLocality('');
    setSourceTypeId('public-tap');
    setObservedDate('');
    setObservationNote('');
    setExistingReportRef('');
    setLocationChecks([]);
    setFollowUpChecks({ request_test: [], access_report: [] });
    setStatusMessage('Checklist and notes cleared.');
  }

  function handlePrint() {
    window.print();
  }

  return (
    <main className="pwtr-nav">
      <Link className="pwtr-nav__back" to="/learn">
        <ArrowLeft size={16} aria-hidden="true" />
        All learning tools
      </Link>

      <header className="pwtr-nav__hero">
        <p className="pwtr-nav__eyebrow">Civic Help Setu · Drinking Water Access Guide</p>
        <h1>Public Drinking-Water Quality Test Request &amp; Laboratory Report Access Navigator</h1>
        <p>
          Find out where to request a drinking-water quality test for a public supply source, how
          to obtain an existing laboratory report, what report fields mean in plain language, and
          which local authority or official complaint channel to use.
        </p>
        <p className="pwtr-nav__disclaimer">
          Informational guide only. Nothing typed here is submitted to any government portal or
          saved outside this session. Always confirm fees, office hours, and active notices
          directly with your local water-supply authority.
        </p>
      </header>

      <section className="pwtr-nav__trust-strip" aria-label="Suspected concern versus verified result">
        <div className="pwtr-nav__badge-card pwtr-nav__badge-card--suspected">
          <strong>
            <AlertTriangle size={18} aria-hidden="true" />
            Suspected Concern (Unverified)
          </strong>
          <p>
            Cloudy water, odour, taste changes, visible leaks, or neighbour reports justify asking
            for an inspection and test — they are <strong>not</strong> confirmed contamination findings.
          </p>
        </div>
        <div className="pwtr-nav__badge-card pwtr-nav__badge-card--verified">
          <strong>
            <ShieldCheck size={18} aria-hidden="true" />
            Verified Test Result (Lab Report)
          </strong>
          <p>
            Only a dated, signed report from a government or accredited laboratory confirms the
            measured value for that specific parameter, sampling point, date, and test method.
          </p>
        </div>
      </section>

      <section className="pwtr-nav__card" aria-label="Choose a pathway">
        <h2>Choose your pathway</h2>
        <p className="pwtr-nav__muted">
          Follow separate steps depending on whether you need a new test or a copy of an existing
          report.
        </p>
        <div className="pwtr-nav__tabs" role="tablist" aria-label="Water quality pathways">
          <button
            type="button"
            role="tab"
            id="tab-request-test"
            aria-selected={activePathway === 'request_test'}
            aria-controls="panel-pathway"
            className={`pwtr-nav__tab${activePathway === 'request_test' ? ' pwtr-nav__tab--active' : ''}`}
            onClick={() => switchPathway('request_test')}
          >
            <FlaskConical size={18} aria-hidden="true" />
            {PATHWAYS.request_test.label}
          </button>
          <button
            type="button"
            role="tab"
            id="tab-access-report"
            aria-selected={activePathway === 'access_report'}
            aria-controls="panel-pathway"
            className={`pwtr-nav__tab${activePathway === 'access_report' ? ' pwtr-nav__tab--active' : ''}`}
            onClick={() => switchPathway('access_report')}
          >
            <FileSearch size={18} aria-hidden="true" />
            {PATHWAYS.access_report.label}
          </button>
        </div>

        <div
          id="panel-pathway"
          role="tabpanel"
          aria-labelledby={activePathway === 'request_test' ? 'tab-request-test' : 'tab-access-report'}
        >
          <h3>{pathway.label}</h3>
          <p className="pwtr-nav__muted">{pathway.purpose}</p>

          <h3>Where to submit or check</h3>
          <div className="pwtr-nav__grid">
            {pathway.whereToSubmit.map((channel) => (
              <div key={channel.title} className="pwtr-nav__subcard">
                <h4>{channel.title}</h4>
                <p>{channel.detail}</p>
              </div>
            ))}
          </div>

          <h3>Step-by-step process</h3>
          <ol className="pwtr-nav__steps">
            {pathway.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>

          <p className="pwtr-nav__callout">{pathway.importantReminder}</p>
        </div>
      </section>

      <section className="pwtr-nav__card" aria-labelledby="heading-checklist">
        <h2 id="heading-checklist">
          <ClipboardCheck size={20} aria-hidden="true" />
          Concise Location, Source &amp; Follow-Up Checklist
        </h2>
        <p className="pwtr-nav__muted">
          Tick each detail as you gather it, then use the local draft below when contacting the
          water office or laboratory.
        </p>

        <h3>
          1. Location and public source details ({locationChecks.length} / {LOCATION_CHECKLIST.length})
        </h3>
        <ul className="pwtr-nav__checklist">
          {LOCATION_CHECKLIST.map((item) => (
            <li key={item.id}>
              <label className="pwtr-nav__check-label">
                <input
                  type="checkbox"
                  checked={locationChecks.includes(item.id)}
                  onChange={() => setLocationChecks((prev) => toggleId(prev, item.id))}
                />
                <span>{item.text}</span>
              </label>
            </li>
          ))}
        </ul>

        <h3>
          2. Follow-up checklist for {pathway.shortLabel} ({activeFollowUp.length} /{' '}
          {pathway.followUpChecklist.length})
        </h3>
        <ul className="pwtr-nav__checklist">
          {pathway.followUpChecklist.map((item) => (
            <li key={item.id}>
              <label className="pwtr-nav__check-label">
                <input
                  type="checkbox"
                  checked={activeFollowUp.includes(item.id)}
                  onChange={() => toggleFollowUp(item.id)}
                />
                <span>{item.text}</span>
              </label>
            </li>
          ))}
        </ul>

        <h3>3. Optional local request note (never submitted automatically)</h3>
        <div className="pwtr-nav__form-grid">
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-ward">Ward, block, or Gram Panchayat</label>
            <input
              id="pwtr-ward"
              type="text"
              value={ward}
              onChange={(event) => setWard(event.target.value)}
              placeholder="e.g., Ward 14 / Block B"
            />
          </div>
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-locality">Locality or landmark</label>
            <input
              id="pwtr-locality"
              type="text"
              value={locality}
              onChange={(event) => setLocality(event.target.value)}
              placeholder="e.g., Near community hall standpost"
            />
          </div>
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-source-type">Public supply point type</label>
            <select
              id="pwtr-source-type"
              value={sourceTypeId}
              onChange={(event) => setSourceTypeId(event.target.value)}
            >
              {SOURCE_TYPE_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-date">Date of supply or observation</label>
            <input
              id="pwtr-date"
              type="date"
              value={observedDate}
              onChange={(event) => setObservedDate(event.target.value)}
            />
          </div>
        </div>

        {activePathway === 'request_test' ? (
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-observation">
              Observed concern (labelled automatically as suspected / unverified)
            </label>
            <textarea
              id="pwtr-observation"
              value={observationNote}
              onChange={(event) => setObservationNote(event.target.value)}
              placeholder="Describe colour, odour, leak, or supply change objectively. Do not add phone numbers, IDs, or medical records."
            />
          </div>
        ) : (
          <div className="pwtr-nav__field">
            <label htmlFor="pwtr-report-ref">Existing report ID or notice date (optional)</label>
            <input
              id="pwtr-report-ref"
              type="text"
              value={existingReportRef}
              onChange={(event) => setExistingReportRef(event.target.value)}
              placeholder="e.g., Notice dated 15 Dec 2026 or leave blank"
            />
          </div>
        )}

        <pre className="pwtr-nav__draft" aria-label="Generated request summary draft">
          {summaryDraft}
        </pre>

        <div className="pwtr-nav__actions">
          <button type="button" className="pwtr-nav__btn" onClick={handleCopyDraft}>
            <Copy size={16} aria-hidden="true" />
            Copy summary
          </button>
          <button
            type="button"
            className="pwtr-nav__btn pwtr-nav__btn--secondary"
            onClick={handlePrint}
          >
            <Printer size={16} aria-hidden="true" />
            Print checklist
          </button>
          <button
            type="button"
            className="pwtr-nav__btn pwtr-nav__btn--secondary"
            onClick={handleResetChecklist}
          >
            <RotateCcw size={16} aria-hidden="true" />
            Reset
          </button>
          <span className="pwtr-nav__status" role="status" aria-live="polite">
            {statusMessage}
          </span>
        </div>
      </section>

      <section className="pwtr-nav__card" aria-labelledby="heading-report-fields">
        <h2 id="heading-report-fields">
          <CheckCircle2 size={20} aria-hidden="true" />
          What Basic Laboratory Report Fields Mean
        </h2>
        <p className="pwtr-nav__muted">
          Use this plain-language guide when reading an existing drinking-water quality report.
        </p>
        <div className="pwtr-nav__table-wrap">
          <table className="pwtr-nav__table">
            <thead>
              <tr>
                <th scope="col">Report field</th>
                <th scope="col">Plain-language meaning</th>
                <th scope="col">What to check</th>
              </tr>
            </thead>
            <tbody>
              {REPORT_FIELDS_GLOSSARY.map((row) => (
                <tr key={row.field}>
                  <th scope="row">{row.field}</th>
                  <td>{row.meaning}</td>
                  <td>{row.watchFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pwtr-nav__card" aria-labelledby="heading-contamination">
        <h2 id="heading-contamination">
          <AlertTriangle size={20} aria-hidden="true" />
          Reporting Suspected Contamination Accurately
        </h2>
        <p className="pwtr-nav__muted">
          Keep resident observations clearly separate from confirmed laboratory test findings.
        </p>
        <div className="pwtr-nav__table-wrap">
          <table className="pwtr-nav__table">
            <thead>
              <tr>
                <th scope="col">Aspect</th>
                <th scope="col">Suspected Concern (Unverified)</th>
                <th scope="col">Verified Laboratory Test Result</th>
              </tr>
            </thead>
            <tbody>
              {SUSPECTED_VS_VERIFIED.map((row) => (
                <tr key={row.aspect}>
                  <th scope="row">{row.aspect}</th>
                  <td>{row.suspected}</td>
                  <td>{row.verified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ol className="pwtr-nav__steps">
          {CONTAMINATION_REPORTING_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="pwtr-nav__callout pwtr-nav__callout--warn">
          Health &amp; boiling note: Boiling does not remove heavy metals (such as arsenic or lead),
          nitrate, fluoride, or chemical solvents. For urgent illness or suspected outbreaks, call
          emergency services (108 / 112) or contact your local PHC / District Health Officer.
        </p>
      </section>

      <section className="pwtr-nav__card" aria-labelledby="heading-authorities">
        <h2 id="heading-authorities">
          <Building2 size={20} aria-hidden="true" />
          Local Water-Supply Authority &amp; Official Complaint Channels
        </h2>
        <p className="pwtr-nav__muted">
          Select your state or UT to view the relevant supply authority and official links. All
          external links are maintained centrally in <code>sources.js</code> (last reviewed{' '}
          {SOURCES_META.lastReviewedDate}).
        </p>

        <div className="pwtr-nav__field">
          <label htmlFor="pwtr-authority-select">State / Union Territory</label>
          <select
            id="pwtr-authority-select"
            value={authorityId}
            onChange={(event) => {
              const next = getAuthorityById(event.target.value);
              setAuthorityId(event.target.value);
              setStatusMessage(`Showing authority channels for ${next.label}.`);
            }}
          >
            {LOCAL_AUTHORITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="pwtr-nav__grid" style={{ marginTop: '0.85rem' }}>
          <div className="pwtr-nav__subcard">
            <h4>Urban / Local Supply Authority</h4>
            <p>{authority.supplyAuthority}</p>
          </div>
          <div className="pwtr-nav__subcard">
            <h4>Rural / District Lab Channel</h4>
            <p>{authority.ruralAuthority}</p>
          </div>
          <div className="pwtr-nav__subcard">
            <h4>Complaint Helpline Status</h4>
            <p>
              {authority.helpline ? (
                <a href={`tel:${authority.helpline}`}>
                  <Phone size={14} aria-hidden="true" /> {authority.helpline}
                </a>
              ) : (
                'Verify local helpline on official portal'
              )}{' '}
              — {authority.helplineNote}
            </p>
          </div>
        </div>

        <p className="pwtr-nav__callout">{authority.reportRequestNote}</p>

        <h3>Official portals for {authority.label}</h3>
        <ul className="pwtr-nav__source-list">
          {authoritySources.map((source) => (
            <SourceLinkItem key={source.id} source={source} />
          ))}
        </ul>

        <h3>National complaint, pollution &amp; public-health escalation channels</h3>
        <ul className="pwtr-nav__source-list">
          {complaintSources.map((source) => (
            <SourceLinkItem key={source.id} source={source} />
          ))}
        </ul>
      </section>

      <section className="pwtr-nav__card" aria-labelledby="heading-related">
        <h2 id="heading-related">Related water-quality tools</h2>
        <ul className="pwtr-nav__links">
          {COMPANION_TOOLS.map((tool) => (
            <li key={tool.path}>
              <Link to={tool.path}>{tool.label}</Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
