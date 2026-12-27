import Handover from '../components/ewasteHandover/Handover';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileCheck2,
  Recycle,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import Checklist from '../components/Checklist';
import SourceCard from '../components/SourceCard';
import {
  COLLECTION_OPTION_TYPES,
  DEVICE_CATEGORIES,
  EWASTE_COLLECTION_POINTS,
  EWASTE_DATA_VERSION,
  EWASTE_DEVICE_GUIDES,
  EWASTE_HANDOVER_CHECKLIST_ITEMS,
  EWASTE_HANDOVER_REQUIREMENTS,
  OFFICIAL_REPORTING_CHANNELS,
  REPORT_TYPES,
} from '../data/ewasteCollectionPoints';
import {
  buildCollectionDirectory,
  buildHandoverReceipt,
  buildIncidentReport,
  filterCollectionPoints,
} from '../services/ewasteCollectionService';
import './EwasteCollectionGuidePage.css';

const OPTION_LABELS = Object.fromEntries(
  COLLECTION_OPTION_TYPES.map((item) => [item.id, item.label])
);
const CATEGORY_LABELS = Object.fromEntries(
  DEVICE_CATEGORIES.map((item) => [item.id, item.label])
);

const INITIAL_RECEIPT_FORM = {
  collectionPointName: '',
  handoverDate: '',
  deviceCategory: 'phones_tablets',
  itemCount: '1',
  receiptRef: '',
  wipeConfirmed: false,
  notes: '',
};

const INITIAL_REPORT_FORM = {
  reportType: 'unverified_dumping',
  area: '',
  observedDate: '',
  pointName: '',
  claimedSource: '',
  description: '',
};

async function copyTextSafely(text) {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return { ok: false, message: 'Clipboard access is unavailable here. Select and copy the text box manually.' };
  }
  try {
    await navigator.clipboard.writeText(text);
    return { ok: true, message: 'Copied summary text to your clipboard.' };
  } catch {
    return { ok: false, message: 'Could not copy automatically. Select and copy the text box manually.' };
  }
}

export default function EwasteCollectionGuidePage({
  entries = EWASTE_COLLECTION_POINTS,
  referenceDate,
}) {
  const [openedAt] = useState(() => referenceDate || new Date());
  const [query, setQuery] = useState('');
  const [optionType, setOptionType] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [authorisedOnly, setAuthorisedOnly] = useState(false);

  const [activeDeviceId, setActiveDeviceId] = useState(EWASTE_DEVICE_GUIDES[0].id);

  const [receiptForm, setReceiptForm] = useState(INITIAL_RECEIPT_FORM);
  const [receiptResult, setReceiptResult] = useState(null);
  const [receiptCopyMessage, setReceiptCopyMessage] = useState('');

  const [reportForm, setReportForm] = useState(INITIAL_REPORT_FORM);
  const [reportResult, setReportResult] = useState(null);
  const [reportCopyMessage, setReportCopyMessage] = useState('');
  const [directoryAnnouncement, setDirectoryAnnouncement] = useState('');

  const receiptPointInputRef = useRef(null);
  const reportPointInputRef = useRef(null);

  const directory = useMemo(
    () => buildCollectionDirectory(entries, openedAt),
    [entries, openedAt]
  );

  const filteredPoints = useMemo(
    () =>
      filterCollectionPoints(directory.allValid, {
        query,
        optionType,
        category: categoryFilter,
        authorisedOnly,
      }),
    [directory.allValid, query, optionType, categoryFilter, authorisedOnly]
  );

  const activeGuide =
    EWASTE_DEVICE_GUIDES.find((guide) => guide.id === activeDeviceId) || EWASTE_DEVICE_GUIDES[0];

  const handleResetFilters = () => {
    setQuery('');
    setOptionType('all');
    setCategoryFilter('all');
    setAuthorisedOnly(false);
    setDirectoryAnnouncement('Directory filters cleared.');
  };

  const handleUseInReceipt = (point) => {
    setReceiptForm((prev) => ({ ...prev, collectionPointName: point.name }));
    setReceiptResult(null);
    setDirectoryAnnouncement(`Selected "${point.name}" for the optional handover receipt.`);
    receiptPointInputRef.current?.focus();
  };

  const handleReportPoint = (point) => {
    setReportForm((prev) => ({
      ...prev,
      reportType: point.isAuthorised ? 'stale_or_closed' : 'misleading_claim',
      pointName: point.name,
      area: prev.area || point.city,
    }));
    setReportResult(null);
    setDirectoryAnnouncement(`Pre-filled report draft for "${point.name}".`);
    reportPointInputRef.current?.focus();
  };

  const handleReceiptChange = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setReceiptForm((prev) => ({ ...prev, [field]: value }));
    setReceiptResult(null);
    setReceiptCopyMessage('');
  };

  const handleReportChange = (field) => (event) => {
    setReportForm((prev) => ({ ...prev, [field]: event.target.value }));
    setReportResult(null);
    setReportCopyMessage('');
  };

  return (
    <div className="section ewaste-page">
      <div className="ewaste-wrap">
        <StandardPageHeader
          eyebrow="Environmental Governance & Safe Disposal"
          eyebrowIcon={<Recycle size={16} />}
          badgeText="Verified Sources Only"
          badgeType="success"
          align="left"
          title="Public E-Waste Collection Point Verification & Safe Handover Guide"
          subtitle="Find evidence-backed authorised e-waste collection and take-back channels, wipe personal devices safely on your own hardware, document an optional handover receipt, or report unverified dumping."
        />

        <section className="ewaste-privacy-banner" aria-label="Privacy and device boundary">
          <ShieldCheck size={22} color="#10b981" aria-hidden="true" />
          <div>
            <strong>Privacy &amp; Safety Boundary (No Device Content Uploads)</strong>
            <p>
              This guide never asks you to upload device contents, photos, backups, or IMEI/serial numbers.
              All data wiping happens on your own device. Optional receipt and report drafts stay in your
              browser memory only.
            </p>
            <p style={{ marginTop: '0.5rem' }}>
              <Link to="/learn/ewaste-authorization-directory">
                Open the Authorization, Amendment History &amp; Handover Receipt Directory
              </Link>
              {' · '}
              <Link to="/e-waste-collection-locator">
                Open the Take-Back Locator Form
              </Link>
            </p>
          </div>
        </section>

        <Handover />

        {/* 1. Collection Points & Take-Back Directory */}
        <section className="ewaste-section" aria-labelledby="ewaste-directory-heading">
          <h2 id="ewaste-directory-heading">1. Collection Points &amp; Take-Back Options Directory</h2>
          <p className="ewaste-lead">
            Every directory entry displays its source and last-checked date. No collection point is labeled
            authorised unless official source evidence is verified. Registry snapshot: {EWASTE_DATA_VERSION}.
          </p>

          <div className="ewaste-filters" role="search" aria-label="Filter collection points">
            <label className="ewaste-field">
              Search city, area, or source
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Delhi, Bengaluru, CPCB, EPR"
              />
            </label>

            <label className="ewaste-field">
              Collection option type
              <select value={optionType} onChange={(e) => setOptionType(e.target.value)}>
                <option value="all">All option types</option>
                {COLLECTION_OPTION_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ewaste-field">
              Accepted device category
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="all">All device categories</option>
                {DEVICE_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ewaste-checkbox">
              <input
                type="checkbox"
                checked={authorisedOnly}
                onChange={(e) => setAuthorisedOnly(e.target.checked)}
              />
              Authorised with verified evidence only
            </label>
          </div>

          <div className="ewaste-status" role="status" aria-live="polite">
            Showing {filteredPoints.length} of {directory.counts.totalValid} directory option(s) (
            {directory.counts.authorised} evidence-verified authorised, {directory.counts.unverified} unverified).
            {directoryAnnouncement ? ` ${directoryAnnouncement}` : ''}
          </div>

          {directory.staleCount > 0 && (
            <div className="ewaste-warning" role="status">
              <strong>Re-check notice:</strong> {directory.staleCount} record(s) have a missing, invalid, or
              older-than-180-day last-checked date. Confirm directly with the official portal before travelling.
            </div>
          )}

          {directory.rejected.length > 0 && (
            <p className="ewaste-lead">
              {directory.rejected.length} incomplete record(s) were hidden due to missing required metadata.
            </p>
          )}

          {filteredPoints.length === 0 ? (
            <div className="ewaste-warning" role="status">
              <p>
                No collection options matched your current filters. Try clearing your search terms or showing
                all options.
              </p>
              <button
                type="button"
                className="ewaste-btn ewaste-btn--secondary"
                onClick={handleResetFilters}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="ewaste-cards">
              {filteredPoints.map((point) => (
                <article
                  key={point.id}
                  className={`ewaste-card ${point.isAuthorised ? '' : 'ewaste-card--unverified'}`}
                  aria-label={`${point.name}, ${point.authorisationLabel}`}
                >
                  <div className="ewaste-card__header">
                    <h3>{point.name}</h3>
                    <span
                      className={`ewaste-badge ${
                        point.isAuthorised ? 'ewaste-badge--authorised' : 'ewaste-badge--unverified'
                      }`}
                    >
                      {point.isAuthorised ? (
                        <CheckCircle2 size={14} aria-hidden="true" />
                      ) : (
                        <AlertTriangle size={14} aria-hidden="true" />
                      )}
                      {point.isAuthorised ? 'Authorised (Evidence Verified)' : 'Unverified (No Evidence)'}
                    </span>
                  </div>

                  <dl className="ewaste-meta">
                    <dt>Option Type</dt>
                    <dd>{OPTION_LABELS[point.optionType] || point.optionType}</dd>

                    <dt>City / Area</dt>
                    <dd>
                      {point.city}
                      {point.area ? ` — ${point.area}` : ''}
                    </dd>

                    <dt>Hours</dt>
                    <dd>{point.hours}</dd>

                    <dt>Source</dt>
                    <dd>
                      {point.sourceUrl ? (
                        <a href={point.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {point.sourceName}
                        </a>
                      ) : (
                        <span>{point.sourceName} (no official source link)</span>
                      )}
                    </dd>

                    <dt>Last Checked</dt>
                    <dd>
                      {point.formattedLastChecked} ({point.freshness.label})
                    </dd>

                    <dt>Evidence</dt>
                    <dd>
                      {point.isAuthorised ? (
                        `${point.evidenceType}: ${point.evidenceReference}`
                      ) : (
                        <span>
                          Not established — {point.unverifiedReasons.join(' ')}
                        </span>
                      )}
                    </dd>
                  </dl>

                  {point.accessNote && <p className="ewaste-lead">{point.accessNote}</p>}

                  {point.acceptedCategories.length > 0 && (
                    <ul className="ewaste-tags" aria-label="Accepted device categories">
                      {point.acceptedCategories.map((cat) => (
                        <li key={cat}>{CATEGORY_LABELS[cat] || cat}</li>
                      ))}
                    </ul>
                  )}

                  <div className="ewaste-actions">
                    <button
                      type="button"
                      className="ewaste-btn ewaste-btn--secondary"
                      onClick={() => handleUseInReceipt(point)}
                    >
                      Use in receipt record
                    </button>
                    <button
                      type="button"
                      className="ewaste-btn ewaste-btn--secondary"
                      onClick={() => handleReportPoint(point)}
                    >
                      Report issue / claim
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 2. Safe Preparation & Data-Wiping Reminders */}
        <section className="ewaste-section" aria-labelledby="ewaste-prep-heading">
          <h2 id="ewaste-prep-heading">2. Safe Preparation &amp; Data-Wiping Reminders</h2>
          <p className="ewaste-lead">
            Choose your device type for on-device wiping and physical safety steps. Do not upload device
            contents or personal backups anywhere on this site.
          </p>

          <div className="ewaste-tabs" role="tablist" aria-label="Device preparation categories">
            {EWASTE_DEVICE_GUIDES.map((guide) => {
              const selected = guide.id === activeGuide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  role="tab"
                  id={`tab-${guide.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${guide.id}`}
                  className="ewaste-tab"
                  onClick={() => setActiveDeviceId(guide.id)}
                >
                  {guide.title}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            id={`panel-${activeGuide.id}`}
            aria-labelledby={`tab-${activeGuide.id}`}
          >
            <h3>{activeGuide.title}</h3>
            <p className="ewaste-lead">{activeGuide.summary}</p>
            <div className="ewaste-guide-grid">
              <div className="ewaste-guide-box">
                <h4>Data-Wiping Reminders (On Your Device)</h4>
                <ul>
                  {activeGuide.dataWipingSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
              <div className="ewaste-guide-box">
                <h4>Physical Safe Preparation</h4>
                <ul>
                  {activeGuide.physicalPrepSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
              <div className="ewaste-guide-box">
                <h4>Safety &amp; Privacy Warnings</h4>
                <ul>
                  {activeGuide.neverDo.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Handover Checklist & Optional Receipt Record */}
        <section className="ewaste-section" aria-labelledby="ewaste-handover-heading">
          <h2 id="ewaste-handover-heading">3. Handover Checklist &amp; Optional Receipt Record</h2>
          <p className="ewaste-lead">
            Verify each handover safeguard before dropping off electronics. Recording a receipt summary is
            completely optional and stays in browser memory only.
          </p>

          <div className="ewaste-split">
            <div>
              <h3>Safe Handover Checklist</h3>
              <Checklist
                items={EWASTE_HANDOVER_CHECKLIST_ITEMS}
                requirements={EWASTE_HANDOVER_REQUIREMENTS}
                checklistId="ewaste-handover-checklist"
                label="Safe e-waste handover checklist"
              />
            </div>

            <div>
              <h3>
                <FileCheck2 size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                Optional Handover Receipt Record
              </h3>
              <p className="ewaste-lead">
                Keep a personal text summary of what you handed over and where. Do not enter Aadhaar, PAN,
                phone numbers, email addresses, or 10+ digit IMEI/serial numbers.
              </p>

              <form
                className="ewaste-form"
                noValidate
                aria-label="Optional handover receipt record"
                onSubmit={(event) => {
                  event.preventDefault();
                  setReceiptCopyMessage('');
                  setReceiptResult(buildHandoverReceipt(receiptForm, openedAt));
                }}
              >
                <label className="ewaste-field">
                  Collection point or take-back channel
                  <input
                    ref={receiptPointInputRef}
                    type="text"
                    name="collectionPointName"
                    value={receiptForm.collectionPointName}
                    onChange={handleReceiptChange('collectionPointName')}
                    placeholder="e.g. DPCC Authorised Collection Centre"
                  />
                </label>

                <div className="ewaste-form-row">
                  <label className="ewaste-field">
                    Handover date
                    <input
                      type="date"
                      name="handoverDate"
                      value={receiptForm.handoverDate}
                      onChange={handleReceiptChange('handoverDate')}
                    />
                  </label>

                  <label className="ewaste-field">
                    Device category
                    <select
                      name="deviceCategory"
                      value={receiptForm.deviceCategory}
                      onChange={handleReceiptChange('deviceCategory')}
                    >
                      {DEVICE_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="ewaste-field">
                    Item count
                    <input
                      type="number"
                      name="itemCount"
                      min={1}
                      max={50}
                      value={receiptForm.itemCount}
                      onChange={handleReceiptChange('itemCount')}
                    />
                  </label>
                </div>

                <label className="ewaste-field">
                  Collector receipt or token reference (optional, masked)
                  <input
                    type="text"
                    name="receiptRef"
                    value={receiptForm.receiptRef}
                    onChange={handleReceiptChange('receiptRef')}
                    placeholder="e.g. EPR-2026-041"
                  />
                </label>

                <label className="ewaste-checkbox">
                  <input
                    type="checkbox"
                    name="wipeConfirmed"
                    checked={receiptForm.wipeConfirmed}
                    onChange={handleReceiptChange('wipeConfirmed')}
                  />
                  I confirmed data wipe and SIM/SD card removal on my device
                </label>

                <label className="ewaste-field">
                  Notes (optional, no phone or ID numbers)
                  <textarea
                    name="notes"
                    rows={2}
                    value={receiptForm.notes}
                    onChange={handleReceiptChange('notes')}
                    placeholder="e.g. Counter stamped acknowledgement slip at reception"
                  />
                </label>

                <div className="ewaste-actions">
                  <button type="submit" className="ewaste-btn">
                    Generate receipt summary
                  </button>
                  <button
                    type="button"
                    className="ewaste-btn ewaste-btn--secondary"
                    onClick={() => {
                      setReceiptForm(INITIAL_RECEIPT_FORM);
                      setReceiptResult(null);
                      setReceiptCopyMessage('');
                    }}
                  >
                    Clear receipt
                  </button>
                </div>
              </form>

              {receiptResult && !receiptResult.ok && (
                <div className="ewaste-alert" role="alert">
                  <strong>Please fix the receipt details:</strong>
                  <ul>
                    {receiptResult.errors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {receiptResult?.ok && (
                <div style={{ marginTop: '1rem' }}>
                  <label className="ewaste-field">
                    Your personal handover receipt summary
                    <textarea readOnly rows={8} value={receiptResult.text} />
                  </label>
                  <div className="ewaste-actions" style={{ marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      className="ewaste-btn ewaste-btn--secondary"
                      onClick={async () => {
                        const res = await copyTextSafely(receiptResult.text);
                        setReceiptCopyMessage(res.message);
                      }}
                    >
                      <ClipboardCopy size={16} aria-hidden="true" />
                      Copy receipt summary
                    </button>
                  </div>
                  {receiptCopyMessage && (
                    <p className="ewaste-status" role="status" style={{ marginTop: '0.5rem' }}>
                      {receiptCopyMessage}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Report Unverified Dumping or Misleading Collection Claims */}
        <section className="ewaste-section" aria-labelledby="ewaste-report-heading">
          <h2 id="ewaste-report-heading">
            <ShieldAlert size={20} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
            4. Report Unverified Dumping or Misleading Collection Claims
          </h2>
          <p className="ewaste-lead">
            Prepare a structured report draft locally if you spot illegal e-waste dumping, open burning,
            or a collector claiming CPCB/SPCB authorisation without proof. Copy the draft and submit it
            through an official portal below.
          </p>

          <form
            className="ewaste-form"
            noValidate
            aria-label="Report unverified dumping or misleading collection claim"
            onSubmit={(event) => {
              event.preventDefault();
              setReportCopyMessage('');
              setReportResult(buildIncidentReport(reportForm, openedAt));
            }}
          >
            <div className="ewaste-form-row">
              <label className="ewaste-field">
                Issue category
                <select
                  name="reportType"
                  value={reportForm.reportType}
                  onChange={handleReportChange('reportType')}
                >
                  {REPORT_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ewaste-field">
                Ward, locality, or city
                <input
                  type="text"
                  name="area"
                  value={reportForm.area}
                  onChange={handleReportChange('area')}
                  placeholder="e.g. Ward 14, Indiranagar, Bengaluru"
                />
              </label>

              <label className="ewaste-field">
                Date observed
                <input
                  type="date"
                  name="observedDate"
                  value={reportForm.observedDate}
                  onChange={handleReportChange('observedDate')}
                />
              </label>
            </div>

            <div className="ewaste-form-row">
              <label className="ewaste-field">
                Facility or collector name (optional)
                <input
                  ref={reportPointInputRef}
                  type="text"
                  name="pointName"
                  value={reportForm.pointName}
                  onChange={handleReportChange('pointName')}
                  placeholder="Name on signboard or listing"
                />
              </label>

              <label className="ewaste-field">
                Claimed authorisation or notice (optional)
                <input
                  type="text"
                  name="claimedSource"
                  value={reportForm.claimedSource}
                  onChange={handleReportChange('claimedSource')}
                  placeholder="e.g. Claimed SPCB approval without registration ID"
                />
              </label>
            </div>

            <label className="ewaste-field">
              What happened (no phone numbers, emails, Aadhaar, or PAN)
              <textarea
                name="description"
                rows={3}
                value={reportForm.description}
                onChange={handleReportChange('description')}
                placeholder="Describe location landmark, dumped items, or misleading authorisation claim."
              />
            </label>

            <div className="ewaste-actions">
              <button type="submit" className="ewaste-btn">
                Prepare report draft
              </button>
              <button
                type="button"
                className="ewaste-btn ewaste-btn--secondary"
                onClick={() => {
                  setReportForm(INITIAL_REPORT_FORM);
                  setReportResult(null);
                  setReportCopyMessage('');
                }}
              >
                Clear report
              </button>
            </div>
          </form>

          {reportResult && !reportResult.ok && (
            <div className="ewaste-alert" role="alert">
              <strong>Please fix the report details:</strong>
              <ul>
                {reportResult.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {reportResult?.ok && (
            <div style={{ marginTop: '1rem' }}>
              <label className="ewaste-field">
                Prepared report draft (copy and submit to an official portal)
                <textarea readOnly rows={8} value={reportResult.text} />
              </label>
              <div className="ewaste-actions" style={{ marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="ewaste-btn ewaste-btn--secondary"
                  onClick={async () => {
                    const res = await copyTextSafely(reportResult.text);
                    setReportCopyMessage(res.message);
                  }}
                >
                  <ClipboardCopy size={16} aria-hidden="true" />
                  Copy report draft
                </button>
              </div>
              {reportCopyMessage && (
                <p className="ewaste-status" role="status" style={{ marginTop: '0.5rem' }}>
                  {reportCopyMessage}
                </p>
              )}
            </div>
          )}

          <h3 style={{ marginTop: '1.5rem' }}>Official Reporting &amp; Verification Portals</h3>
          <div className="ewaste-channels">
            {OFFICIAL_REPORTING_CHANNELS.map((channel) => (
              <SourceCard key={channel.name} source={channel} />
            ))}
          </div>
        </section>

        <p>
          <Link to="/">Back to home</Link>
        </p>
      </div>
    </div>
  );
}
