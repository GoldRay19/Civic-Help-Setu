import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CIRCLES,
  PROVIDER_COMPLAINT_CENTRES,
  DOCKET_STATUS,
  COMPLAINT_KINDS,
  ESCALATION_STAGES,
  OFFICIAL_SOURCES,
  PRIVACY_WARNINGS,
  EXPORT_FORMATS,
  CHRONOLOGY_EXPORT_TEMPLATE,
  CIRCLE_PROVIDER_MAP,
} from './data.js';
import {
  isValidCircle,
  isValidProvider,
  isValidDocketStatus,
  isValidComplaintKind,
  isValidEscalationStageId,
  isValidExportFormat,
  nextStep,
  validateDocketRef,
  validateDateStr,
  sourceStatus,
  buildChronology,
  exportChronology,
  loadCasesFromStorage,
  saveCasesToStorage,
  recordAuditEvent,
  validateCaseRecord,
} from './engine.js';

// ---------------------------------------------------------------------------
// Helper: format dates in IST
// ---------------------------------------------------------------------------

const INDIA_OFFSET = 330; // 330 minutes = 5:30 IST

function indiaNow(date = new Date()) {
  return new Date(date.getTime() + INDIA_OFFSET * 60000);
}

function formatIndiaDate(date) {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + INDIA_OFFSET * 60000);
  return ist.toISOString().slice(0, 16);
}

// ---------------------------------------------------------------------------
// Component utilities
// ---------------------------------------------------------------------------

function Select({ label, value, options, change, placeholder }) {
  return (
    <label>
      {label}
      <select value={value} onChange={change}>
        {options.map((opt) => (
          <option key={opt.code || opt} value={opt.code || opt}>
            {opt.nameDisplay || opt.name || opt}
          </option>
        ))}
        {placeholder && <option value="">{placeholder}</option>}
      </select>
    </label>
  );
}

function InputText({ label, value, onChange, maxLength, type = 'text', placeholder }) {
  return (
    <label>
      {label}
      <input
        type={type}
        value={value}
        onChange={onChange}
        maxLength={maxLength}
        placeholder={placeholder}
      />
    </label>
  );
}

function InputDateLocal({ label, value, onChange, placeholder }) {
  return (
    <label>
      {label}
      <input
        value={value}
        onChange={onChange}
        placeholder={placeholder}
      />
    </label>
  );
}

// ---------------------------------------------------------------------------
// Workspace component
// ---------------------------------------------------------------------------

export default function Workspace() {
  // ── State ──────────────────────────────────────────────────────────────
  const [cases, setCases] = useState(() => loadCasesFromStorage());
  const [selectedCaseId, setSelectedCaseId] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [exportFormat, setExportFormat] = useState('text');
  const [privacyWarningVisible, setPrivacyWarningVisible] = useState(false);
  const auditRef = useRef([]);

  // Load default case if none selected
  useEffect(() => {
    if (cases.length === 0) {
      setCases([{ ...newCaseRecord(), id: 1 }]);
      setSelectedCaseId(1);
    }
  }, [cases.length]);

  // ── Derived ────────────────────────────────────────────────────────────
  const selectedCase = cases.find((c) => c.id === selectedCaseId) || newCaseRecord();

  // Provider complaint centre lookup (circle-aware)
  const providerComplaintCentre = PROVIDER_COMPLAINT_CENTRES[selectedCase.provider]
    ? PROVIDER_COMPLAINT_CENTRES[selectedCase.provider].complaintCentre[selectedCase.circle]
    : null;

  // Appellate authority lookup
  const appellateAuthority = PROVIDER_COMPLAINT_CENTRES[selectedCase.provider]
    ? PROVIDER_COMPLAINT_CENTRES[selectedCase.provider].appellateAuthority
    : null;

  // Circle provider map
  const circleMap = CIRCLE_PROVIDER_MAP[selectedCase.circle] || { defaultProvider: '', fallbackProviders: [] };

  // ── Actions ────────────────────────────────────────────────────────────

  // Add a new ticket (docket) to the selected case
  const addTicket = useCallback((ticketData = {}) => {
    const newTicket = {
      id: Date.now() + Math.random(),
      ref: ticketData.ref || '',
      date: ticketData.date || '',
      kind: ticketData.kind || COMPLAINT_KINDS.OTHER,
      status: DOCKET_STATUS.OPEN,
      ack: ticketData.ack || '',
      promised: ticketData.promised || '',
      response: ticketData.response || DOCKET_STATUS.OPEN,
      reply: ticketData.reply || '',
      replyNote: ticketData.replyNote || '',
      appealed: ticketData.appealed || '',
      appeal: ticketData.appeal || DOCKET_STATUS.OPEN,
      elapsed: ticketData.elapsed || false,
    };

    setCases((old) => {
      const idx = old.findIndex((c) => c.id === selectedCaseId);
      if (idx === -1) return old;
      const updated = { ...old[idx], tickets: [...old[idx]. tickets, newTicket] };
      // Persist to localStorage (duplicate-safe + retry-safe)
      saveCasesToStorage([updated]);
      return [...old.slice(0, idx), updated];
    });
    setSelectedCaseId(selectedCaseId); // keep selection
    recordAuditEvent(selectedCaseId, 'docket-add', { ticketRef: newTicket.ref });
  }, [selectedCaseId]);

  // Update a ticket field
  const updateTicket = useCallback(
    (ticketId, patch) => {
      setCases((old) => {
        const idx = old.findIndex((c) => c.id === selectedCaseId);
        if (idx === -1) return old;
        const case_ = { ...old[idx] };
        case_.tickets = case_.tickets.map((t) =>
          t.id === ticketId ? { ...t, ...patch } : t,
        );
      });
      // Persist
      saveCasesToStorage(cases.filter((c) => c.id === selectedCaseId));
      recordAuditEvent(selectedCaseId, 'ticket-update', { ticketId, patched: Object.keys(patch) });
    },
    [selectedCaseId],
  );

  // Remove a ticket
  const removeTicket = useCallback(
    (ticketId) => {
      setCases((old) => {
        const idx = old.findIndex((c) => c.id === selectedCaseId);
        if (idx === -1) return old;
        const case_ = { ...old[idx] };
        case_.tickets = case_.tickets.filter((t) => t.id !== ticketId);
      });
      saveCasesToStorage(cases.filter((c) => c.id === selectedCaseId));
      recordAuditEvent(selectedCaseId, 'ticket-remove', { ticketId });
    },
    [selectedCaseId],
  );

  // Update case fields (provider, circle, service, locality, area)
  const updateCase = useCallback(
    (patch) => {
      setCases((old) => {
        const idx = old.findIndex((c) => c.id === selectedCaseId);
        if (idx === -1) return old;
        const updated = { ...old[idx], ...patch };
        saveCasesToStorage([updated]);
        return [...old.slice(0, idx), updated];
      });
      recordAuditEvent(selectedCaseId, 'case-update', { patch });
    },
    [selectedCaseId],
  );

  // Delete case
  const deleteCase = useCallback(() => {
    if (window.confirm('Delete this case record permanently?')) {
      setCases((old) => old.filter((c) => c.id !== selectedCaseId));
      saveCasesToStorage(cases.filter((c) => c.id !== selectedCaseId));
      setSelectedCaseId(1);
      recordAuditEvent(selectedCaseId, 'case-delete', {});
    }
  }, [selectedCaseId]);

  // ── Export chronology ────────────────────────────────────────────────
  const handleExport = useCallback(() => {
    const text = exportChronology(selectedCase);
    if (typeof window !== 'undefined') {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `complaint-chronology-${selectedCase.provider || 'unknown'}-${selectedCase.circle || 'unknown'}.txt`;
      a.textContent = '';
      a.click();
      URL.revokeObjectURL(url);
      recordAuditEvent(selectedCaseId, 'export', { format: 'text' });
    }
  }, [selectedCaseId]);

  const handleExportCsv = useCallback(() => {
    // Build CSV from case data
    const { provider, circle, service, tickets } = selectedCase;
    let csv = 'Provider,Circle,Service';
    csv += `,${provider},${circle},${service}\n`;
    csv += 'Docket Ref,Date,Kind,Status,Ack,Response,Outcome\n';
    tickets.forEach((t) => {
      const ref = t.ref || '';
      const date = t.date || '';
      const kind = t.kind || '';
      const status = t.status || '';
      const ack = t.ack || '';
      const response = t.response || '';
      const outcome = t.outcome || '';
      // CSV-escape simple values
      const escape = (v) => `"${String(v).replace(/"/g, '""')}"`;
      csv += `${escape(ref)},${escape(date)},${escape(kind)},${escape(status)},${escape(ack)},${escape(response)},${escape(outcome)}\n`;
    });

    if (typeof window !== 'undefined') {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `complaint-chronology-${provider || 'unknown'}-${circle || 'unknown'}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      recordAuditEvent(selectedCaseId, 'export', { format: 'csv' });
    }
  }, [selectedCaseId]);

  // ── Next step recommendation ─────────────────────────────────────────
  const today = indiaNow().toISOString().slice(0, 10);
  const recommendation = selectedCase.tickets.length
    ? nextStep(selectedCase.tickets[selectedCase.tickets.length - 1], today)
    : 'Contact the provider complaint centre. Request a docket, registration time and expected resolution. Use the TRAI grievance page to locate contacts for the correct provider and service area.';

  // ── Validation ─────────────────────────────────────────────────────────
  const handleValidate = useCallback(() => {
    const result = validateCaseRecord(selectedCase);
    if (!result.valid) {
      setError(result.errors.join('\n'));
      setTimeout(() => setError(null), 5000);
    }
    return result.valid;
  }, [selectedCaseId]);

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <section className="telecom-complaint-escalation">
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1>Telecom Service Complaint Escalation and Appellate Authority Route Guide</h1>

        {/* Provider & Circle selection */}
        <div className="selection-bar">
          <div className="form-row">
            <label>Provider</label>
            <Select
              label=""
              value={selectedCase.provider}
              options={[
                { code: 'JIO', nameDisplay: 'Jio (JIO)' },
                { code: 'Airtel', nameDisplay: 'Airtel (Airtel)' },
                { code: 'VodaIdea', nameDisplay: 'Vi (VodaIdea)' },
                { code: 'BSNL', nameDisplay: 'BSNL (BSNL)' },
                { code: 'JioFiber', nameDisplay: 'JioFiber (JioFiber)' },
              ]}
              change={(e) => updateCase({ provider: e.target.value }) }
            />
            <label>Circle / Service Area</label>
            <Select
              label=""
              value={selectedCase.circle}
              options={CIRCLES.map((c) => ({ code: c.code, nameDisplay: c.nameDisplay }))}
              change={(e) => updateCase({ circle: e.target.value }) }
            />
          </div>
          <div className="form-row">
            <label>Service Type</label>
            <Select
              label=""
              value={selectedCase.service}
              options={[{ code: 'Mobile', nameDisplay: 'Mobile' }, { code: 'Broadband', nameDisplay: 'Broadband' }, { code: 'Landline', nameDisplay: 'Landline' }]}
              change={(e) => updateCase({ service: e.target.value }) }
            />
            <label>Locality / Area</label>
            <InputText
              label=""
              value={selectedCase.locality || ''}
              onChange={(e) => updateCase({ locality: e.target.value })}
              placeholder="Town, district, or exchange"
            />
          </div>
        </div>

        {/* Complaint history / tickets */}
        <div className="case-header">
          <h2>Complaint History</h2>
          <p>
            {selectedCase.tickets.length} ticket{''.padEnd(0, selectedCase.tickets.length !== 1 ? 's')}{''.padEnd(0, selectedCase.tickets.length === 1 ? '' : ' recorded')}
          </p>
          <button
            onClick={() => addTicket({ kind: COMPLAINT_KINDS.MOBILE })}  // simplified: always add new ticket
            className="add-button"
          >
            Add Ticket
          </button>
        </div>

        {selectedCase.tickets.length > 0 && (
          <div className="tickets-list">
            {selectedCase.tickets.map((ticket, ticketIdx) => (
              <fieldset key={ticket.id} className="ticket-fieldset">
                <legend>Ticket {ticketIdx + 1}</legend>

                <div className="ticket-grid">
                  {/* Docket reference */}
                  <div className.ticket-field>
                    <label>Docket Ref</label>
                    <InputText
                      label=""
                      value={ticket.ref || ''}
                      onChange={(e) =>
                        updateTicket(ticket.id, { ref: e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(-4) })
                      }
                      maxLength={4}
                    />
                  </div>

                  {/* Complaint date */}
                  <div className="ticket-field">
                    <label>Complaint Logged (IST)</label>
                    <InputDateLocal
                      label=""
                      value={ticket.date || ''}
                      onChange={(e) => updateTicket(ticket.id, { date: e.target.value })}
                    />
                  </div>

                  {/* Complaint kind */}
                  <div className="ticket-field">
                    <label>Complaint Kind</label>
                    <Select
                      label=""
                      value={ticket.kind || COMPLAINT_KINDS.MOBILE}
                      options={[
                        { code: COMPLAINT_KINDS.MOBILE, nameDisplay: 'Mobile' },
                        { code: COMPLAINT_KINDS.QUALITY, nameDisplay: 'Quality' },
                        { code: COMPLAINT_KINDS.SERVICE, nameDisplay: 'Service' },
                        { code: COMPLAINT_KINDS.TECHNICAL, nameDisplay: 'Technical' },
                        { code: COMPLAINT_KINDS.BROADBAND, nameDisplay: 'Broadband' },
                        { code: COMPLAINT_KINDS.LANDLINE, nameDisplay: 'Landline' },
                        { code: COMPLAINT_KINDS.OTHER, nameDisplay: 'Other' },
                      ]}
                      change={(e) => updateTicket(ticket.id, { kind: e.target.value })}
                    />
                  </div>

                  {/* Provider response */}
                  <div className="ticket-field">
                    <label>Provider Response</label>
                    <Select
                      label=""
                      value={ticket.response || DOCKET_STATUS.OPEN}
                      options={[
                        DOCKET_STATUS.OPEN,
                        DOCKET_STATUS.ACKNOWLEDGED,
                        DOCKET_STATUS.IN_PROGRESS,
                        DOCKET_STATUS.RESOLVED,
                        DOCKET_STATUS.CLOSED,
                      ]}
                      change={(e) =>
                        updateTicket(ticket.id, {
                          response: e.target.value,
                          reply: e.target.value !== DOCKET_STATUS.OPEN ? '' : ticket.reply,
                          replyNote: '',
                        })
                      }
                    />
                  </div>

                  {/* Acknowledged date */}
                  <div className="ticket-field">
                    <label>Acknowledged (IST)</label>
                    <InputDateLocal
                      label=""
                      value={ticket.ack || ''}
                      onChange={(e) => updateTicket(ticket.id, { ack: e.target.value })}
                    />
                  </div>

                  {/* Promised resolution date */}
                  <div className="ticket-field">
                    <label>Promised Resolution (date)</label>
                    <InputDateLocal
                      label=""
                      value={ticket.promised || ''}
                      onChange={(e) => updateTicket(ticket.id, { promised: e.target.value })}
                    />
                  </div>

                  {/* Response text (shown when response received) */}
                  {ticket.response !== DOCKET_STATUS.OPEN && (
                    <div className="ticket-field">
                      <label>Response Summary</label>
                      <InputText
                        label=""
                        value={ticket.reply || ''}
                        onChange={(e) => updateTicket(ticket.id, { reply: e.target.value })}
                        placeholder="Brief provider response summary"
                        maxLength={180}
                      />
                    </div>
                  )}

                  {/* Appeal information */}
                  <div className="ticket-field">
                    <label>Appeal Filed (IST)</label>
                    <InputDateLocal
                      label=""
                      value={ticket.appealed || ''}
                      onChange={(e) => updateTicket(ticket.id, { appealed: e.target.value })}
                    />
                    <Select
                      label=""
                      value={ticket.appeal || DOCKET_STATUS.OPEN}
                      options={[
                        DOCKET_STATUS.OPEN,
                        DOCKET_STATUS.APPEAL_PENDING,
                        DOCKET_STATUS.APPEAL_RESOLVED,
                      ]}
                      change={(e) =>
                        updateTicket(ticket.id, { appeal: e.target.value, appealed: e.target.value !== DOCKET_STATUS.OPEN ? '' : ticket.appealed })
                      }
                    />
                  </div>

                  {/* Elapsed check */}
                  <div className="ticket-field">
                    <label>
                      <input
                        type="checkbox"
                        checked={ticket.elapsed}
                        onChange={(e) =>
                          updateTicket(ticket.id, { elapsed: e.target.checked })
                        }
                      />{' '}
                      I verified that the applicable resolution period expired without satisfactory resolution
                    </label>
                  </div>

                  {/* Remove ticket button */}
                  <button
                    onClick={() => {
                      removeTicket(ticket.id);
                      setSelectedCaseId(selectedCaseId); // force re-render
                    }}
                    className="remove-button"
                  >
                    Remove
                  </button>
                </div>
              </fieldset>
            ))}
          </div>
        )}

        {/* Next step recommendation */}
        <div className="recommendation-panel">
          <h3>Next Step Recommendation</h3>
          <p>{recommendation}</p>
        </div>

        {/* Official sources */}
        <div className="sources-panel">
          <h3>Official Sources</h3>
          {OFFICIAL_SOURCES.map((s) => (
            <article key={s.id} className="source-entry">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {s.title}
              </a>
              <p>
                Issuing authority: {s.issuingAuthority} · {s.jurisdiction} · {s.recordType}
                <br />
                Version: {s.version}
                <br />
                Publication date: {s.publicationDate || 'not shown'} · Effective date: {s.effectiveDate || 'not separately stated'} · Last verified: {s.verifiedAt}
                <br />
                Status: {s.status}
                <br />
                {s.context}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={s.status === 'broken' || s.status === 'stale'}
                  onChange={() => {
                    // Mark source as broken in the case record
                    updateCase({ brokenSources: selectedCase.brokenSources.includes(s.url)
                      ? selectedCase.brokenSources.filter((u) => u !== s.url)
                      : [...selectedCase.brokenSources, s.url] });
                  }}
                />
                {' '}
                Link unavailable
              </label>
            </article>
          ))}
        </div>

        {/* Privacy warnings */}
        <div className="privacy-panel">
          <h3>Privacy & Safety Warnings</h3>
          <ul>
            <li>{PRIVACY_WARNINGS.OTP}</li>
            <li>{PRIVACY_WARNINGS.SIM_CREDENTIALS}</li>
            <li>{PRIVACY_WARNINGS.CDR}</li>
            <li>{PRIVACY_WARNINGS.PERSONAL_DATA}</li>
          </ul>
          <button onClick={() => setPrivacyWarningVisible(true)} className="info-button">
            ℹ️
          </button>
          {privacyWarningVisible && (
            <p>
              <strong>Do not</strong> share OTPs, SIM PINs/PUKs, full call-detail records (CDRs), or
              another subscriber's personal data in exported records or support tickets. Providers
              and authorities will never ask for your full password or OTP. Keep original evidence
              private and redact personal information before export.
            </p>
          )}
        </div>

        {/* Chronology export */}
        <div className="export-panel">
          <h3>Complaint Chronology Export</h3>
          <div className.export-options>
            <button onClick={handleExport} className="export-button">
              Text (.txt)
            </button>
            <button onClick={handleExportCsv} className="export-button">
              CSV (.csv)
            </button>
          </div>
          <p>
            {selectedCase.tickets.length} ticket{''.padEnd(0, selectedCase.tickets.length !== 1 ? 's')}{''.padEnd(0, selectedCase.tickets.length === 1 ? '' : ' ')}recorded
          </p>
          <p className="export-note">
            Export includes docket references, dates, stages, and outcomes. No personal
            data (OTPs, SIM credentials, full CDRs) is included. Keep exported copies private.
          </p>      </div>
    </section>
  }
