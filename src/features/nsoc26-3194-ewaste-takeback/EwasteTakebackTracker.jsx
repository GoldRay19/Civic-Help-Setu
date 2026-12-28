import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  BadgeCheck,
  ClipboardCheck,
  FileText,
  Info,
  Leaf,
  Plus,
  Recycle,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  createCorrection,
  createFacilityCandidate,
  createHandoverReceipt,
  evaluateAuthorization,
  FACILITY_ROLES,
  EWASTE_CATEGORIES,
  HANDOVER_CONDITIONS,
  RECEIPT_UNITS,
  getBatteryHandlingReminder,
  getCategoryLabel,
  getFacilityRoleGuidance,
  getSafeDataWipeReminder,
  filterFacilities,
  formatAuthorizationSummary,
  findDuplicateFacilities,
  resolveBrandAlias,
  SAFE_DATA_HANDLING_STEPS,
} from './ewasteTakebackDomain';
import {
  addBrandAlias,
  addCorrection,
  addFacility,
  addReceipt,
  exportWorkspace,
  importWorkspace,
  readWorkspace,
  removeLocalRecord,
  workspaceCounts,
  writeWorkspace,
} from './ewasteTakebackRepository';
import './EwasteTakebackTracker.css';

const INITIAL_READ = readWorkspace();
const EMPTY_WORKSPACE = INITIAL_READ.workspace;

function Field({ label, children, hint }) {
  return (
    <label className="ewt-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function AuthorizationSummary({ facility }) {
  const status = formatAuthorizationSummary(facility);
  return (
    <div className={`ewt-authorization ewt-authorization--${status.status}`}>
      <strong>{status.label}</strong>
      <p>{status.detail}</p>
      <dl>
        <div><dt>Issuer</dt><dd>{status.issuer}</dd></div>
        <div><dt>Reference</dt><dd>{status.reference}</dd></div>
        <div><dt>Valid until</dt><dd>{status.validUntil}</dd></div>
        <div><dt>Source checked</dt><dd>{status.sourceCheckedAt}</dd></div>
      </dl>
      {status.sourceUrl && (
        <a href={status.sourceUrl} target="_blank" rel="noreferrer">
          Open entered source record
        </a>
      )}
      <small>Evidence is user-entered and has not been independently verified by this application.</small>
    </div>
  );
}

function FacilityCard({ facility, onReceipt, onCorrection, onDelete }) {
  const duplicateHint = facility.submissionStatus === 'pending-review'
    ? 'Community candidate — not an approved public directory entry.'
    : 'Saved local record.';
  return (
    <article className="ewt-facility-card">
      <header>
        <div>
          <small>{duplicateHint}</small>
          <h3>{facility.name}</h3>
          <p>{facility.locality}, {facility.region}</p>
        </div>
        <span className="ewt-role">{FACILITY_ROLES.find((role) => role.value === facility.role)?.label}</span>
      </header>
      <p className="ewt-role-description">{getFacilityRoleGuidance(facility.role)}</p>
      <div className="ewt-category-list">
        {facility.categories.map((category) => (
          <span key={category}>{getCategoryLabel(category)}</span>
        ))}
      </div>
      {facility.brands?.length > 0 && (
        <p className="ewt-brands">
          <strong>Brands disclosed:</strong> {facility.brands.join(', ')}
        </p>
      )}
      <AuthorizationSummary facility={facility} />
      {facility.notes && <p className="ewt-notes">{facility.notes}</p>}
      <div className="ewt-card-actions">
        <button type="button" onClick={() => onReceipt(facility.id)}>
          <ClipboardCheck size={15} aria-hidden="true" /> Record handover
        </button>
        <button type="button" className="ewt-secondary" onClick={() => onCorrection(facility.id)}>
          Suggest correction
        </button>
        <button type="button" className="ewt-danger" onClick={() => onDelete(facility.id)}>
          <Trash2 size={14} aria-hidden="true" /> Delete local
        </button>
      </div>
    </article>
  );
}

function CandidateForm({ onSave, onCancel }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('collection-centre');
  const [region, setRegion] = useState('');
  const [locality, setLocality] = useState('');
  const [categories, setCategories] = useState(['unknown']);
  const [brands, setBrands] = useState('');
  const [notes, setNotes] = useState('');
  const [authStatus, setAuthStatus] = useState('unknown');
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [authCheckedAt, setAuthCheckedAt] = useState('');
  const [sourceType, setSourceType] = useState('spcb');
  const [publisher, setPublisher] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publishedAt, setPublishedAt] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [error, setError] = useState('');

  const toggleCategory = (value) => {
    setCategories((current) => current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current.filter((item) => item !== 'unknown'), value]);
  };

  const submit = (event) => {
    event.preventDefault();
    const hasSource = Boolean(publisher || sourceUrl || publishedAt || checkedAt);
    const result = createFacilityCandidate({
      name,
      role,
      region,
      locality,
      categories,
      brands: brands.split(',').map((value) => value.trim()).filter(Boolean),
      notes,
      authorization: {
        status: authStatus,
        issuer,
        reference,
        validUntil,
        checkedAt: authCheckedAt,
      },
      source: hasSource
        ? { type: sourceType, publisher, url: sourceUrl, publishedAt, checkedAt }
        : null,
    });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.record);
  };

  return (
    <form className="ewt-form" onSubmit={submit}>
      <div className="ewt-form-heading">
        <div>
          <small>Local workspace only</small>
          <h3>Add a candidate take-back channel or facility</h3>
        </div>
        <button type="button" className="ewt-secondary" onClick={onCancel}>Close</button>
      </div>
      <p className="ewt-caution">
        This creates a private candidate record. It does not publish the facility,
        verify authorization or establish that it accepts your device.
      </p>
      <div className="ewt-form-grid">
        <Field label="Facility / producer channel name">
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
        </Field>
        <Field label="Facility role">
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            {FACILITY_ROLES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="State / region">
          <input value={region} onChange={(event) => setRegion(event.target.value)} maxLength={100} required />
        </Field>
        <Field label="City / district">
          <input value={locality} onChange={(event) => setLocality(event.target.value)} maxLength={100} required />
        </Field>
      </div>
      <fieldset className="ewt-category-fieldset">
        <legend>Equipment categories accepted (as claimed)</legend>
        <div className="ewt-checkbox-grid">
          {EWASTE_CATEGORIES.map((item) => (
            <label key={item.value}>
              <input type="checkbox" checked={categories.includes(item.value)} onChange={() => toggleCategory(item.value)} />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Producer / brand names (comma separated)" hint="Brand aliases are not proof of an official take-back arrangement.">
        <input value={brands} onChange={(event) => setBrands(event.target.value)} maxLength={400} />
      </Field>
      <h4>Authorization evidence entered</h4>
      <div className="ewt-form-grid">
        <Field label="Reported authorization state">
          <select value={authStatus} onChange={(event) => setAuthStatus(event.target.value)}>
            <option value="unknown">Unknown / not checked</option>
            <option value="pending">Pending</option>
            <option value="valid">Source says valid</option>
            <option value="expired">Source says expired</option>
            <option value="suspended">Source says suspended</option>
          </select>
        </Field>
        <Field label="Issuing authority">
          <input value={issuer} onChange={(event) => setIssuer(event.target.value)} maxLength={120} />
        </Field>
        <Field label="Authorization reference">
          <input value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} />
        </Field>
        <Field label="Valid until">
          <input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
        </Field>
        <Field label="Authorization last checked">
          <input type="date" value={authCheckedAt} onChange={(event) => setAuthCheckedAt(event.target.value)} />
        </Field>
      </div>
      <h4>Source provenance (optional, but required to assess evidence)</h4>
      <div className="ewt-form-grid">
        <Field label="Source type">
          <select value={sourceType} onChange={(event) => setSourceType(event.target.value)}>
            <option value="cpcb">CPCB</option>
            <option value="spcb">SPCB / PCC</option>
            <option value="producer-disclosure">Producer disclosure</option>
            <option value="facility-document">Facility document</option>
            <option value="other-official">Other official source</option>
          </select>
        </Field>
        <Field label="Publisher / authority">
          <input value={publisher} onChange={(event) => setPublisher(event.target.value)} maxLength={120} />
        </Field>
        <Field label="Secure source URL">
          <input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" />
        </Field>
        <Field label="Source publication date">
          <input type="date" value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} />
        </Field>
        <Field label="Source last checked">
          <input type="date" value={checkedAt} onChange={(event) => setCheckedAt(event.target.value)} />
        </Field>
      </div>
      <Field label="Notes (max 500 characters)">
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={3} />
      </Field>
      {error && <p className="ewt-error" role="alert">{error}</p>}
      <button type="submit"><Plus size={15} aria-hidden="true" /> Save local candidate</button>
    </form>
  );
}

function ReceiptForm({ facility, onSave, onCancel }) {
  const [handoverDate, setHandoverDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('unknown');
  const [condition, setCondition] = useState('unknown');
  const [unit, setUnit] = useState('items');
  const [quantity, setQuantity] = useState('1');
  const [receiptReference, setReceiptReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const result = createHandoverReceipt({
      facilityId: facility.id,
      handoverDate,
      category,
      condition,
      unit,
      quantity,
      receiptReference,
      notes,
    });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.receipt);
  };

  return (
    <form className="ewt-form" onSubmit={submit}>
      <div className="ewt-form-heading">
        <div>
          <small>Private handover record</small>
          <h3>Record equipment handover</h3>
          <p>{facility.name}</p>
        </div>
        <button type="button" className="ewt-secondary" onClick={onCancel}>Close</button>
      </div>
      <div className="ewt-form-grid">
        <Field label="Handover date">
          <input type="date" value={handoverDate} onChange={(event) => setHandoverDate(event.target.value)} required />
        </Field>
        <Field label="Equipment category">
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {EWASTE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Condition at handover">
          <select value={condition} onChange={(event) => setCondition(event.target.value)}>
            {HANDOVER_CONDITIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Quantity unit">
          <select value={unit} onChange={(event) => setUnit(event.target.value)}>
            {RECEIPT_UNITS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        {unit !== 'unknown' && (
          <Field label="Quantity">
            <input type="number" min="0.01" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
          </Field>
        )}
        <Field label="Receipt / reference number" hint="Stored locally. Do not enter IMEI or device serial numbers.">
          <input value={receiptReference} onChange={(event) => setReceiptReference(event.target.value)} maxLength={80} />
        </Field>
      </div>
      <Field label="Private notes (max 500 characters)">
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} rows={3} />
      </Field>
      {error && <p className="ewt-error" role="alert">{error}</p>}
      <button type="submit"><ClipboardCheck size={15} aria-hidden="true" /> Save private receipt record</button>
    </form>
  );
}

function CorrectionForm({ facility, onSave, onCancel }) {
  const [reason, setReason] = useState('authorization');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const result = createCorrection({ facilityId: facility.id, reason, details });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.correction);
  };
  return (
    <form className="ewt-form" onSubmit={submit}>
      <div className="ewt-form-heading">
        <div><small>Correction suggestion</small><h3>{facility.name}</h3></div>
        <button type="button" className="ewt-secondary" onClick={onCancel}>Close</button>
      </div>
      <Field label="Reason">
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="closed">Facility appears closed</option>
          <option value="wrong-role">Incorrect facility role</option>
          <option value="authorization">Authorization details need review</option>
          <option value="duplicate">Possible duplicate</option>
          <option value="location">Location / service area is wrong</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <Field label="Details (max 500 characters)">
        <textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} rows={3} />
      </Field>
      {error && <p className="ewt-error" role="alert">{error}</p>}
      <button type="submit">Save correction locally</button>
    </form>
  );
}

export default function EwasteTakebackTracker() {
  const [workspace, setWorkspace] = useState(EMPTY_WORKSPACE);
  const [storageMessage, setStorageMessage] = useState(INITIAL_READ.message || '');
  const [activePanel, setActivePanel] = useState('');
  const [selectedFacility, setSelectedFacility] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [category, setCategory] = useState('');
  const [authorization, setAuthorization] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [notice, setNotice] = useState('');
  const [aliasBrand, setAliasBrand] = useState('');
  const [aliasValues, setAliasValues] = useState('');
  const fileInput = useRef(null);

  const counts = useMemo(() => workspaceCounts(workspace), [workspace]);
  const duplicates = useMemo(() => findDuplicateFacilities(workspace.facilities), [workspace.facilities]);
  const filtered = useMemo(() => filterFacilities(workspace.facilities, {
    query,
    role,
    category,
    authorization,
  }), [workspace.facilities, query, role, category, authorization]);
  const selected = workspace.facilities.find((facility) => facility.id === selectedFacility) || null;

  const commitWorkspace = (next, message) => {
    setWorkspace(next);
    const result = writeWorkspace(next);
    setStorageMessage(result.ok ? '' : result.message);
    setNotice(message || (result.ok ? 'Saved in this browser.' : 'Changes remain on screen but could not be saved.'));
  };

  const saveFacility = (record) => {
    const next = addFacility(workspace, record);
    commitWorkspace(next, 'Candidate saved locally and marked pending review.');
    setActivePanel('');
  };

  const saveReceipt = (receipt) => {
    commitWorkspace(addReceipt(workspace, receipt), 'Private handover receipt saved in this browser.');
    setActivePanel('');
    setSelectedFacility('');
  };

  const saveCorrection = (correction) => {
    commitWorkspace(addCorrection(workspace, correction), 'Correction suggestion saved locally as pending review.');
    setActivePanel('');
    setSelectedFacility('');
  };

  const deleteRecord = (collection, id) => {
    if (!window.confirm('Delete this local record from this browser? This cannot be undone unless you exported a backup.')) return;
    commitWorkspace(removeLocalRecord(workspace, collection, id), 'Local record deleted.');
  };

  const addAlias = (event) => {
    event.preventDefault();
    if (!aliasBrand.trim()) return;
    const aliases = aliasValues.split(',').map((item) => item.trim()).filter(Boolean);
    const next = addBrandAlias(workspace, { canonicalBrand: aliasBrand.trim(), aliases });
    commitWorkspace(next, 'Brand alias group saved locally.');
    setAliasBrand('');
    setAliasValues('');
  };

  const exportData = () => {
    const payload = JSON.stringify(exportWorkspace(workspace), null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'ewaste-takeback-workspace.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice('Workspace export prepared. Keep the file secure because it may contain private receipt references.');
  };

  const importData = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const result = importWorkspace(workspace, parsed);
      if (!result.ok) {
        setStorageMessage(result.message);
        return;
      }
      commitWorkspace(result.workspace, 'Workspace imported and merged with local records.');
    } catch {
      setStorageMessage('The selected file could not be parsed as a workspace export.');
    } finally {
      event.target.value = '';
    }
  };

  const resolveAlias = (value) => resolveBrandAlias(value, workspace.brandAliases);

  return (
    <main className="ewt-page">
      <header className="ewt-hero">
        <small>NSOC26 · Circular economy</small>
        <h1>E-Waste Producer Take-Back, Collection-Centre Authorization and Recycling Receipt Tracker</h1>
        <p>
          Distinguish producer take-back channels, collection centres, refurbishers and recyclers.
          Keep private handover references and assess the source details attached to a candidate facility.
        </p>
        <div className="ewt-warning">
          <AlertCircle size={19} aria-hidden="true" />
          <span>
            No live CPCB, SPCB / PCC or producer registry is connected. This workspace starts empty.
            Candidate facilities and authorization details you enter are not independently verified or published.
          </span>
        </div>
      </header>

      <section className="ewt-metrics" aria-label="Local workspace counts">
        <div><strong>{counts.facilities}</strong><span>Local candidates</span></div>
        <div><strong>{counts.receipts}</strong><span>Private receipts</span></div>
        <div><strong>{counts.pendingCorrections}</strong><span>Corrections pending</span></div>
        <div><strong>{duplicates.length}</strong><span>Possible duplicates</span></div>
      </section>

      <nav className="ewt-tabs" aria-label="E-waste tracker sections">
        <button type="button" className={activePanel === 'directory' || !activePanel ? 'is-active' : ''} onClick={() => setActivePanel('directory')}>
          <Search size={16} aria-hidden="true" /> Candidate directory
        </button>
        <button type="button" className={activePanel === 'guidance' ? 'is-active' : ''} onClick={() => setActivePanel('guidance')}>
          <ShieldCheck size={16} aria-hidden="true" /> Safe handover
        </button>
        <button type="button" className={activePanel === 'receipts' ? 'is-active' : ''} onClick={() => setActivePanel('receipts')}>
          <Archive size={16} aria-hidden="true" /> My receipts
        </button>
      </nav>

      {(activePanel === 'directory' || !activePanel) && (
        <section className="ewt-panel" aria-labelledby="ewt-directory-title">
          <div className="ewt-panel-heading">
            <div><small>Source-aware candidate list</small><h2 id="ewt-directory-title">Take-back and processing channels</h2></div>
            <button type="button" onClick={() => setActivePanel('add-facility')}><Plus size={16} aria-hidden="true" /> Add candidate</button>
          </div>
          <p className="ewt-muted">
            This is a private local candidate list, not a public directory of approved operators.
            Confirm the facility role, current authorization and accepted equipment with the issuing authority before handover.
          </p>
          <div className="ewt-filters">
            <Field label="Search facility, brand or region">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, city or brand" />
            </Field>
            <Field label="Facility role">
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="">All roles</option>
                {FACILITY_ROLES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Equipment category">
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {EWASTE_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </Field>
            <Field label="Authorization evidence">
              <select value={authorization} onChange={(event) => setAuthorization(event.target.value)}>
                <option value="">Any evidence state</option>
                <option value="unknown">Unknown</option>
                <option value="incomplete">Incomplete</option>
                <option value="expired">Expired</option>
                <option value="suspended">Suspended</option>
                <option value="stale">Stale</option>
                <option value="evidence-current">Current-dated evidence entered</option>
              </select>
            </Field>
            <Field label="Sort by">
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="name">Facility name</option>
                <option value="region">Region</option>
                <option value="role">Facility role</option>
              </select>
            </Field>
          </div>
          <div className="ewt-results-meta">
            <span>{filtered.length} local candidate(s)</span>
            <span>Sorted by {sortBy}</span>
          </div>
          {filtered.length ? (
            <div className="ewt-facility-grid">
              {[...filtered].sort((a, b) => sortBy === 'region' ? a.region.localeCompare(b.region) : sortBy === 'role' ? a.role.localeCompare(b.role) : a.name.localeCompare(b.name)).map((facility) => (
                <FacilityCard
                  key={facility.id}
                  facility={facility}
                  onReceipt={(id) => { setSelectedFacility(id); setActivePanel('receipt-form'); }}
                  onCorrection={(id) => { setSelectedFacility(id); setActivePanel('correction-form'); }}
                  onDelete={(id) => deleteRecord('facilities', id)}
                />
              ))}
            </div>
          ) : (
            <div className="ewt-empty">
              <Recycle size={25} aria-hidden="true" />
              <h3>No candidate facilities saved</h3>
              <p>No official registry records have been loaded. Add a candidate with source details, or use the official regulator and producer channels to find a current take-back route.</p>
              <button type="button" onClick={() => setActivePanel('add-facility')}>Add a local candidate</button>
            </div>
          )}
          {duplicates.length > 0 && (
            <div className="ewt-inline-warning" role="status">
              <AlertCircle size={16} aria-hidden="true" />
              {duplicates.length} possible duplicate facility pair(s) detected by normalized name, locality and role. Review them before relying on a candidate.
            </div>
          )}
        </section>
      )}

      {activePanel === 'add-facility' && (
        <section className="ewt-panel">
          <CandidateForm onSave={saveFacility} onCancel={() => setActivePanel('directory')} />
        </section>
      )}

      {activePanel === 'receipt-form' && selected && (
        <section className="ewt-panel">
          <ReceiptForm facility={selected} onSave={saveReceipt} onCancel={() => setActivePanel('directory')} />
        </section>
      )}

      {activePanel === 'correction-form' && selected && (
        <section className="ewt-panel">
          <CorrectionForm facility={selected} onSave={saveCorrection} onCancel={() => setActivePanel('directory')} />
        </section>
      )}

      {activePanel === 'guidance' && (
        <section className="ewt-panel" aria-labelledby="ewt-guidance-title">
          <div className="ewt-panel-heading">
            <div><small>Before giving away a device</small><h2 id="ewt-guidance-title">Data safety and responsible handover</h2></div>
            <ShieldCheck size={22} aria-hidden="true" />
          </div>
          <div className="ewt-guidance-list">
            {SAFE_DATA_HANDLING_STEPS.map((step, index) => (
              <article key={step.id}>
                <span>{index + 1}</span>
                <div><h3>{step.title}</h3><p>{step.detail}</p></div>
              </article>
            ))}
          </div>
          <div className="ewt-caution">
            <strong>Battery-containing equipment</strong>
            <p>{getBatteryHandlingReminder()}</p>
          </div>
          <div className="ewt-caution">
            <strong>Data-bearing equipment</strong>
            <p>{getSafeDataWipeReminder()}</p>
          </div>
          <div className="ewt-source-note">
            <Info size={17} aria-hidden="true" />
            <p>Check the current CPCB / SPCB / PCC guidance and the producer’s own take-back disclosure. Battery waste can be governed by separate rules; do not assume every e-waste collection point accepts loose batteries.</p>
          </div>
        </section>
      )}

      {activePanel === 'receipts' && (
        <section className="ewt-panel" aria-labelledby="ewt-receipts-title">
          <div className="ewt-panel-heading">
            <div><small>Private local records</small><h2 id="ewt-receipts-title">Handover receipt tracker</h2></div>
            <FileText size={22} aria-hidden="true" />
          </div>
          {workspace.receipts.length ? (
            <div className="ewt-receipt-list">
              {workspace.receipts.map((receipt) => {
                const facility = workspace.facilities.find((item) => item.id === receipt.facilityId);
                return (
                  <article key={receipt.id}>
                    <div>
                      <strong>{facility?.name || 'Facility record no longer available'}</strong>
                      <p>{getCategoryLabel(receipt.category)} · {new Date(receipt.handoverDate).toLocaleDateString()}</p>
                      <p>{receipt.quantity ?? 'Quantity not recorded'} {receipt.unit}</p>
                      {receipt.receiptReference && <p>Receipt reference: {receipt.receiptReference}</p>}
                      {receipt.notes && <p>{receipt.notes}</p>}
                    </div>
                    <button type="button" className="ewt-danger" onClick={() => deleteRecord('receipts', receipt.id)}>Delete</button>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="ewt-empty">
              <ClipboardCheck size={24} aria-hidden="true" />
              <h3>No handover receipts saved</h3>
              <p>Choose a local facility candidate and select “Record handover”. Receipt references remain private in this browser.</p>
              <button type="button" onClick={() => setActivePanel('directory')}>Browse candidates</button>
            </div>
          )}
          <p className="ewt-privacy-note">Receipt records are stored in this browser only. They are not submitted to the facility or published. Do not store serial numbers, IMEI values, account passwords or copies of identity documents here.</p>
        </section>
      )}

      <section className="ewt-panel ewt-alias-panel" aria-labelledby="ewt-alias-title">
        <div className="ewt-panel-heading">
          <div><small>Deduplication helper</small><h2 id="ewt-alias-title">Producer brand aliases</h2></div>
          <BadgeCheck size={21} aria-hidden="true" />
        </div>
        <p className="ewt-muted">Aliases help group spelling variants during local search. They do not prove that a brand has a take-back program.</p>
        <form className="ewt-alias-form" onSubmit={addAlias}>
          <Field label="Canonical brand name">
            <input value={aliasBrand} onChange={(event) => setAliasBrand(event.target.value)} maxLength={80} required />
          </Field>
          <Field label="Known aliases (comma separated)">
            <input value={aliasValues} onChange={(event) => setAliasValues(event.target.value)} maxLength={400} />
          </Field>
          <button type="submit">Save alias group</button>
        </form>
        {workspace.brandAliases.length > 0 && (
          <ul className="ewt-alias-list">
            {workspace.brandAliases.map((record) => (
              <li key={record.canonicalBrand}>
                <div><strong>{record.canonicalBrand}</strong><span>{record.aliases.join(', ') || 'No aliases'}</span></div>
                <button type="button" className="ewt-danger" onClick={() => deleteRecord('brandAliases', record.canonicalBrand)}>Delete</button>
              </li>
            ))}
          </ul>
        )}
        <div className="ewt-alias-preview">
          <strong>Alias lookup preview</strong>
          <p>“{aliasBrand || 'Example brand alias'}” → {resolveAlias(aliasBrand || 'Example brand alias').canonicalBrand}</p>
        </div>
      </section>

      <section className="ewt-panel ewt-data-panel" aria-labelledby="ewt-data-title">
        <div className="ewt-panel-heading">
          <div><small>Portability and backup</small><h2 id="ewt-data-title">Workspace data</h2></div>
          <Archive size={21} aria-hidden="true" />
        </div>
        <p className="ewt-muted">Export or import the local workspace as JSON. The file may contain private receipt references and notes; store it securely.</p>
        <div className="ewt-data-actions">
          <button type="button" onClick={exportData}><ArrowDownToLine size={15} aria-hidden="true" /> Export workspace</button>
          <button type="button" className="ewt-secondary" onClick={() => fileInput.current?.click()}><ArrowUpFromLine size={15} aria-hidden="true" /> Import workspace</button>
          <input ref={fileInput} type="file" accept="application/json,.json" onChange={importData} hidden />
        </div>
      </section>

      {storageMessage && <p className="ewt-error" role="alert">{storageMessage}</p>}
      {notice && <p className="ewt-success" role="status">{notice}</p>}
      <footer className="ewt-footer">
        <Leaf size={18} aria-hidden="true" />
        <p>Use a source-backed authorized channel and retain a receipt. This tool is a private preparation aid, not a regulator database, authorization certificate or public reporting portal.</p>
      </footer>
    </main>
  );
}
