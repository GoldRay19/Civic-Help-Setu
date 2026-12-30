import { useMemo, useState } from 'react';
import './seed-quality-complaint-inspection-guide.css';
import {
  BATCH_STATUS_OPTIONS,
  INPUT_TYPES,
  INVOICE_STATUS_OPTIONS,
  STATE_OPTIONS,
  buildComplaintOutline,
  buildSanitizedSellerCsv,
  evaluateComplaintCase,
  getRemediesForInput,
  getSafeEvidenceChecks,
  getTimelinesForInput,
  isSafeHttpUrl,
  resolveAuthorityRoute,
} from './seed-quality-complaint-engine.js';

const SELLER_ROLES = ['Retailer', 'Wholesaler / Distributor', 'Cooperative Society / PACS', 'Manufacturer Direct'];

function createSeller(index) {
  return {
    id: `seller-${index}`,
    role: 'Retailer',
    name: '',
    location: '',
    purchaseDate: '',
    invoiceStatus: 'available',
    invoiceRef: '',
    packetBatch: '',
    invoiceBatch: '',
    licenceRef: '',
    quantityNote: '',
  };
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function SeedQualityComplaintInspectionGuide({ guide }) {
  const [tab, setTab] = useState('pathway');
  const [stateCode, setStateCode] = useState('ALL');
  const [inputType, setInputType] = useState('seeds');
  const [district, setDistrict] = useState('');
  const [cropOrProduct, setCropOrProduct] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState('available');
  const [batchStatus, setBatchStatus] = useState('clear');
  const [paymentProofNote, setPaymentProofNote] = useState('');
  const [acknowledgementRef, setAcknowledgementRef] = useState('');
  const [issueSummary, setIssueSummary] = useState('');
  const [sellers, setSellers] = useState([createSeller(1)]);
  const [nextSellerSeq, setNextSellerSeq] = useState(2);
  const [checkedEvidence, setCheckedEvidence] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const caseInput = useMemo(
    () => ({
      stateCode,
      inputType,
      district,
      cropOrProduct,
      invoiceStatus,
      batchStatus,
      paymentProofNote,
      acknowledgementRef,
      issueSummary,
      sellers,
    }),
    [
      stateCode,
      inputType,
      district,
      cropOrProduct,
      invoiceStatus,
      batchStatus,
      paymentProofNote,
      acknowledgementRef,
      issueSummary,
      sellers,
    ],
  );

  const assessment = useMemo(() => evaluateComplaintCase(caseInput), [caseInput]);
  const route = useMemo(() => resolveAuthorityRoute(stateCode, inputType), [stateCode, inputType]);
  const timelines = useMemo(() => getTimelinesForInput(inputType), [inputType]);
  const remedies = useMemo(() => getRemediesForInput(inputType), [inputType]);
  const evidenceChecks = useMemo(() => getSafeEvidenceChecks(inputType), [inputType]);
  const outlineText = useMemo(() => buildComplaintOutline(caseInput), [caseInput]);

  const completedEvidenceCount = evidenceChecks.filter((item) => checkedEvidence.includes(item.id)).length;
  const evidencePercent = Math.round(
    (completedEvidenceCount / Math.max(evidenceChecks.length, 1)) * 100,
  );

  function updateSeller(id, field, value) {
    setSellers((current) =>
      current.map((seller) => (seller.id === id ? { ...seller, [field]: value } : seller)),
    );
  }

  function addSeller() {
    setSellers((current) => [...current, createSeller(nextSellerSeq)]);
    setNextSellerSeq((seq) => seq + 1);
    setStatusMessage('Added another seller entry. Keep each seller’s packet and purchase proof separated.');
  }

  function removeSeller(id) {
    setSellers((current) => (current.length > 1 ? current.filter((item) => item.id !== id) : current));
    setStatusMessage('Removed seller entry from the local draft.');
  }

  function toggleEvidence(id) {
    setCheckedEvidence((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  async function copyOutline() {
    try {
      await navigator.clipboard.writeText(outlineText);
      setStatusMessage('Redacted complaint outline copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard unavailable. Use Download outline instead.');
    }
  }

  function handleDownloadOutline() {
    downloadTextFile(
      'seed-quality-complaint-outline.txt',
      outlineText,
      'text/plain;charset=utf-8',
    );
    setStatusMessage('Redacted complaint outline downloaded.');
  }

  function handleDownloadCsv() {
    const csv = buildSanitizedSellerCsv(caseInput);
    downloadTextFile('seed-quality-sellers-sanitized.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Sanitized seller ledger exported as CSV.');
  }

  function clearWorkspace() {
    setStateCode('ALL');
    setInputType('seeds');
    setDistrict('');
    setCropOrProduct('');
    setInvoiceStatus('available');
    setBatchStatus('clear');
    setPaymentProofNote('');
    setAcknowledgementRef('');
    setIssueSummary('');
    setSellers([createSeller(1)]);
    setNextSellerSeq(2);
    setCheckedEvidence([]);
    setStatusMessage('Local session entries cleared.');
  }

  return (
    <main className="sqcg-workspace">
      <header className="sqcg-hero">
        <div className="sqcg-hero-copy">
          <span className="sqcg-eyebrow">Civic agriculture quality guide</span>
          <h2>{guide.title}</h2>
          <p>{guide.summary}</p>
          <div className="sqcg-hero-actions">
            <button type="button" onClick={() => setTab('pathway')}>
              Build complaint outline
            </button>
            <button type="button" className="sqcg-outline" onClick={() => setTab('routing')}>
              State authority routing
            </button>
          </div>
        </div>
        <div className="sqcg-meter" aria-label="Safe evidence readiness">
          <strong>{evidencePercent}%</strong>
          <span>evidence readiness</span>
          <div className="sqcg-progress">
            <i style={{ width: `${evidencePercent}%` }} />
          </div>
          <small>
            {completedEvidenceCount} / {evidenceChecks.length} safe checks
          </small>
        </div>
      </header>

      <aside className="sqcg-notice" role="note">
        <strong>Privacy &amp; safety boundary:</strong> Everything stays in this browser page
        session only — no complaint is submitted and no personal data is transmitted. Do not enter
        Aadhaar, PAN, full bank/UPI details, OTPs, or unredacted mobile numbers. Citizen notes do
        not replace statutory sampling by an authorised inspector.
      </aside>

      <nav className="sqcg-tabs" aria-label="Seed quality guide sections">
        {[
          ['pathway', 'Guided pathway'],
          ['routing', 'Authority routing'],
          ['timelines', 'Timelines & remedies'],
          ['evidence', 'Safe evidence'],
        ].map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={tab === id ? 'active' : ''}
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'pathway' && (
        <section className="sqcg-panel">
          <div className="sqcg-panel-head">
            <div>
              <span className="sqcg-kicker">01 / Complaint preparation</span>
              <h3>Purchase proof, sellers, and batch traceability</h3>
              <p className="sqcg-muted">
                Status: <strong>{assessment.readinessStatus}</strong>
              </p>
            </div>
            <div className="sqcg-actions-inline">
              <button type="button" className="sqcg-outline" onClick={handleDownloadCsv}>
                Export sanitized CSV
              </button>
            </div>
          </div>

          <div className="sqcg-grid">
            <label>
              Agricultural input type
              <select
                value={inputType}
                onChange={(event) => setInputType(event.target.value)}
              >
                {INPUT_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              State / UT
              <select
                value={stateCode}
                onChange={(event) => setStateCode(event.target.value)}
              >
                {STATE_OPTIONS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              District / Block
              <input
                value={district}
                maxLength={80}
                onChange={(event) => setDistrict(event.target.value)}
                placeholder="e.g., Nashik / Block name"
              />
            </label>
            <label>
              Crop / Product &amp; variety
              <input
                value={cropOrProduct}
                maxLength={120}
                onChange={(event) => setCropOrProduct(event.target.value)}
                placeholder="e.g., Soybean hybrid, NPK grade, or brand"
              />
            </label>
            <label>
              Overall purchase invoice status
              <select
                value={invoiceStatus}
                onChange={(event) => setInvoiceStatus(event.target.value)}
              >
                {INVOICE_STATUS_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Batch / lot detail clarity
              <select
                value={batchStatus}
                onChange={(event) => setBatchStatus(event.target.value)}
              >
                {BATCH_STATUS_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Secondary payment proof note (no account/UPI IDs)
              <input
                value={paymentProofNote}
                maxLength={240}
                onChange={(event) => setPaymentProofNote(event.target.value)}
                placeholder="e.g., Digital payment on date window; witness present"
              />
            </label>
            <label>
              Prior acknowledgement reference (masked in outline)
              <input
                value={acknowledgementRef}
                maxLength={80}
                onChange={(event) => setAcknowledgementRef(event.target.value)}
                placeholder="Optional complaint or sample ref"
              />
            </label>
            <label className="sqcg-wide">
              Observed issue &amp; dated field conditions
              <textarea
                value={issueSummary}
                maxLength={1000}
                onChange={(event) => setIssueSummary(event.target.value)}
                placeholder="Record sowing/application date, germination or crop symptoms, and weather notes. Avoid personal IDs or phone numbers."
              />
            </label>
          </div>

          <div className="sqcg-sellers-head">
            <div>
              <h4>Seller &amp; batch chain ({sellers.length})</h4>
              <p className="sqcg-muted">
                If inputs came from multiple sellers, record each one separately and never mix
                remaining packets. Reference codes are masked in exports.
              </p>
            </div>
            <button type="button" onClick={addSeller}>
              Add another seller
            </button>
          </div>

          <div className="sqcg-sellers-list">
            {sellers.map((seller, index) => (
              <fieldset className="sqcg-seller-card" key={seller.id}>
                <legend>Seller {index + 1}</legend>
                <div className="sqcg-grid">
                  <label>
                    Seller {index + 1} role
                    <select
                      value={seller.role}
                      onChange={(event) => updateSeller(seller.id, 'role', event.target.value)}
                    >
                      {SELLER_ROLES.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Seller {index + 1} name / shop label
                    <input
                      value={seller.name}
                      maxLength={100}
                      onChange={(event) => updateSeller(seller.id, 'name', event.target.value)}
                      placeholder="Shop or cooperative label"
                    />
                  </label>
                  <label>
                    Seller {index + 1} location
                    <input
                      value={seller.location}
                      maxLength={120}
                      onChange={(event) => updateSeller(seller.id, 'location', event.target.value)}
                      placeholder="Market / town / landmark"
                    />
                  </label>
                  <label>
                    Seller {index + 1} purchase date
                    <input
                      type="date"
                      value={seller.purchaseDate}
                      onChange={(event) =>
                        updateSeller(seller.id, 'purchaseDate', event.target.value)
                      }
                    />
                  </label>
                  <label>
                    Seller {index + 1} invoice status
                    <select
                      value={seller.invoiceStatus}
                      onChange={(event) =>
                        updateSeller(seller.id, 'invoiceStatus', event.target.value)
                      }
                    >
                      {INVOICE_STATUS_OPTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Seller {index + 1} invoice / bill ref (masked)
                    <input
                      value={seller.invoiceRef}
                      maxLength={60}
                      onChange={(event) => updateSeller(seller.id, 'invoiceRef', event.target.value)}
                      placeholder="Bill no. (last 4 shown in output)"
                    />
                  </label>
                  <label>
                    Seller {index + 1} packet batch / lot
                    <input
                      value={seller.packetBatch}
                      maxLength={60}
                      onChange={(event) =>
                        updateSeller(seller.id, 'packetBatch', event.target.value)
                      }
                      placeholder="From intact packet or tag"
                    />
                  </label>
                  <label>
                    Seller {index + 1} invoice batch / lot
                    <input
                      value={seller.invoiceBatch}
                      maxLength={60}
                      onChange={(event) =>
                        updateSeller(seller.id, 'invoiceBatch', event.target.value)
                      }
                      placeholder="From cash memo / bill"
                    />
                  </label>
                  <label>
                    Seller {index + 1} licence ref (masked)
                    <input
                      value={seller.licenceRef}
                      maxLength={60}
                      onChange={(event) => updateSeller(seller.id, 'licenceRef', event.target.value)}
                      placeholder="Displayed Form B / A2 ref"
                    />
                  </label>
                  <label>
                    Seller {index + 1} quantity / pack note
                    <input
                      value={seller.quantityNote}
                      maxLength={80}
                      onChange={(event) =>
                        updateSeller(seller.id, 'quantityNote', event.target.value)
                      }
                      placeholder="e.g., 2 sealed bags left"
                    />
                  </label>
                </div>
                {sellers.length > 1 && (
                  <div className="sqcg-seller-actions">
                    <button
                      type="button"
                      className="sqcg-outline"
                      onClick={() => removeSeller(seller.id)}
                    >
                      Remove Seller {index + 1}
                    </button>
                  </div>
                )}
              </fieldset>
            ))}
          </div>

          {assessment.flags.length > 0 && (
            <div className="sqcg-flags" role="region" aria-label="Case risk and privacy flags">
              <h4>Case checks &amp; required precautions</h4>
              <ul>
                {assessment.flags.map((flag) => (
                  <li key={flag.id} className={`sqcg-flag sqcg-flag-${flag.severity}`}>
                    <strong>{flag.title}</strong>
                    <p>{flag.detail}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="sqcg-outline-box">
            <div className="sqcg-panel-head">
              <h4>Privacy-safe complaint outline (preview)</h4>
              <div className="sqcg-actions-inline">
                <button type="button" onClick={copyOutline}>
                  Copy outline
                </button>
                <button type="button" className="sqcg-outline" onClick={handleDownloadOutline}>
                  Download outline
                </button>
              </div>
            </div>
            <pre className="sqcg-pre">{outlineText}</pre>
          </div>
        </section>
      )}

      {tab === 'routing' && (
        <section className="sqcg-panel">
          <span className="sqcg-kicker">02 / State-specific routing</span>
          <h3>Inspection authority mapping</h3>
          <div className="sqcg-grid sqcg-routing-controls">
            <label>
              Select State / UT
              <select
                value={stateCode}
                onChange={(event) => setStateCode(event.target.value)}
              >
                {STATE_OPTIONS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Select input type
              <select
                value={inputType}
                onChange={(event) => setInputType(event.target.value)}
              >
                {INPUT_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <article className="sqcg-route-card">
            <h4>
              {route.stateName} — {route.inputLabel}
            </h4>
            <dl>
              <dt>Department</dt>
              <dd>{route.department}</dd>
              <dt>Competent inspector</dt>
              <dd>{route.inspectorTitle}</dd>
              <dt>Governing law</dt>
              <dd>{route.statute}</dd>
              <dt>Expected dealer display</dt>
              <dd>{route.licenceForm}</dd>
              <dt>Expected purchase proof</dt>
              <dd>{route.receiptRequirement}</dd>
              <dt>Statutory sampling overview</dt>
              <dd>{route.samplingSummary}</dd>
            </dl>
            <p className="sqcg-muted">{route.fallbackNote}</p>
          </article>

          <h4>Verified State / UT portals</h4>
          <ul className="sqcg-source-list">
            {route.stateSources.map((source) => (
              <li key={source.id}>
                {isSafeHttpUrl(source.url) ? (
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>
                ) : (
                  <strong>{source.title}</strong>
                )}
                <span>
                  {source.authority} · Snapshot checked {source.lastVerifiedDate}
                </span>
                <small>{source.verificationNote}</small>
              </li>
            ))}
          </ul>

          <h4>Central escalation &amp; statutory reference portals</h4>
          <ul className="sqcg-source-list">
            {route.centralSources.map((source) => (
              <li key={source.id}>
                {isSafeHttpUrl(source.url) ? (
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>
                ) : (
                  <strong>{source.title}</strong>
                )}
                <span>
                  {source.authority} · Snapshot checked {source.lastVerifiedDate}
                </span>
              </li>
            ))}
          </ul>

          <h4>Official national helplines</h4>
          <div className="sqcg-card-grid">
            {route.helplines.map((line) => (
              <article className="sqcg-mini-card" key={line.id}>
                <strong>{line.agency}</strong>
                <p className="sqcg-phone">{line.number}</p>
                <p>{line.coverage}</p>
                <small>{line.timing}</small>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'timelines' && (
        <section className="sqcg-panel">
          <span className="sqcg-kicker">03 / Statutory limits &amp; remedies</span>
          <h3>Time-sensitive requirements (authoritative sources only)</h3>
          <p className="sqcg-muted">
            Only statutory limits confirmed from authoritative legislation or government notices
            are listed below. State-specific complaint filing windows and administrative inspection
            SLAs vary — confirm them directly with your State Agriculture Department.
          </p>

          <div className="sqcg-card-grid">
            {timelines.map((item) => (
              <article className="sqcg-mini-card" key={item.id}>
                <span className="sqcg-pill">
                  {item.statute} · {item.sectionOrClause}
                </span>
                <h4>{item.period}</h4>
                <p>{item.trigger}</p>
                <small>{item.caveat}</small>
                {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) && (
                  <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                    Verify official source ↗
                  </a>
                )}
              </article>
            ))}
          </div>

          <h3>Official remedies (enforcement vs. compensation)</h3>
          <div className="sqcg-remedy-list">
            {remedies.map((remedy) => (
              <article className="sqcg-route-card" key={remedy.id}>
                <h4>{remedy.title}</h4>
                <p className="sqcg-muted">{remedy.authority}</p>
                <dl>
                  <dt>What it can do</dt>
                  <dd>{remedy.canDo}</dd>
                  <dt>Important limit</dt>
                  <dd>{remedy.cannotDo}</dd>
                  <dt>Preparation</dt>
                  <dd>{remedy.prerequisites}</dd>
                </dl>
                {remedy.sourceUrl && isSafeHttpUrl(remedy.sourceUrl) && (
                  <a href={remedy.sourceUrl} target="_blank" rel="noreferrer">
                    Open official portal ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'evidence' && (
        <section className="sqcg-panel">
          <span className="sqcg-kicker">04 / Evidence preservation</span>
          <h3>Safe evidence capture checklist</h3>
          <p className="sqcg-muted">
            Session checklist only. Confirm all sampling and laboratory rules with the authorised
            inspector before altering or dispatching remaining stock.
          </p>
          <div className="sqcg-checks">
            {evidenceChecks.map((item) => (
              <label className="sqcg-check-item" key={item.id}>
                <input
                  type="checkbox"
                  checked={checkedEvidence.includes(item.id)}
                  onChange={() => toggleEvidence(item.id)}
                />
                <span>
                  {item.label}
                  {item.critical && <em> (Essential)</em>}
                </span>
              </label>
            ))}
          </div>

          <h3>Recommended step-by-step pathway</h3>
          <ol className="sqcg-steps">
            {guide.steps.map((step, index) => (
              <li key={step.title}>
                <b>{String(index + 1).padStart(2, '0')}</b>
                <div>
                  <h4>{step.title}</h4>
                  <p>{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>

          <h3>Common situations</h3>
          <div className="sqcg-card-grid">
            {guide.scenarios.map((scenario) => (
              <article className="sqcg-mini-card" key={scenario.title}>
                <h4>{scenario.title}</h4>
                <p>{scenario.response}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <footer className="sqcg-footer">
        <p role="status" aria-live="polite">
          {statusMessage || 'All entries remain in this page session only.'}
        </p>
        <button type="button" className="sqcg-outline" onClick={clearWorkspace}>
          Clear workspace
        </button>
      </footer>
    </main>
  );
}
