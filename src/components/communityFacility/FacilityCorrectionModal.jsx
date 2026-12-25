import { useRef, useState } from 'react';
import AccessibleModal from '../common/AccessibleModal';
import { AlertTriangle, CheckCircle2, Send } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { FACILITY_CORRECTION_TYPES, validateFacilityCorrectionReport } from '../../services/communityFacilityCorrectionService.js';

const TYPE_LABELS = {
  incorrect_hours: 'Opening hours are incorrect',
  facility_closed: 'Facility is closed or no longer operating',
  outdated_contact: 'Public contact information is outdated',
  incorrect_map_pin: 'Map pin or public location is incorrect',
  other: 'Other public listing information is incorrect',
};

const newIdempotencyKey = () => globalThis.crypto?.randomUUID?.()
  || `facility-report-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;

export default function FacilityCorrectionModal({ isOpen, onClose, facility }) {
  const { toast } = useToast();
  const initialDraft = () => ({
    correctionType: 'incorrect_hours',
    state: facility?.state || facility?.jurisdiction?.states?.[0] || '',
    district: facility?.district || facility?.jurisdiction?.districts?.[0] || '',
    listedInformation: '',
    proposedInformation: '',
    description: '',
    referenceUrl: '',
    referenceAuthority: '',
    referenceDate: '',
  });
  const [draft, setDraft] = useState(initialDraft);
  const [phase, setPhase] = useState('draft');
  const [errors, setErrors] = useState([]);
  const [failure, setFailure] = useState('');
  const [receipt, setReceipt] = useState(null);
  const keyRef = useRef({ signature: '', value: '' });
  const titleId = 'facility-correction-heading';

  if (!isOpen || !facility) return null;

  const change = (field, value) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors([]);
    setFailure('');
    setPhase('draft');
  };

  const reset = () => {
    setDraft(initialDraft());
    setPhase('draft');
    setErrors([]);
    setFailure('');
    setReceipt(null);
    keyRef.current = { signature: '', value: '' };
    onClose();
  };

  const submit = async (event) => {
    event.preventDefault();
    const result = validateFacilityCorrectionReport({
      facilityId: facility.id,
      facilityName: facility.name,
      correctionType: draft.correctionType,
      jurisdiction: { state: draft.state, district: draft.district },
      listedInformation: draft.listedInformation,
      proposedInformation: draft.proposedInformation,
      description: draft.description,
      referenceUrl: draft.referenceUrl,
      referenceAuthority: draft.referenceAuthority,
      referenceDate: draft.referenceDate,
    });
    if (!result.valid) {
      setErrors(result.errors);
      setPhase('error');
      return;
    }

    const signature = JSON.stringify(result.value);
    if (keyRef.current.signature !== signature) keyRef.current = { signature, value: newIdempotencyKey() };
    setPhase('submitting');
    setFailure('');
    try {
      const response = await fetch('/api/community-facility-corrections/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': keyRef.current.value },
        body: JSON.stringify(result.value),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The report was not submitted. Please retry.');
      setReceipt(data);
      setPhase('submitted');
      toast?.success?.('Your report was received for moderator review. The public listing has not changed.');
    } catch (error) {
      setFailure(error.message || 'The report service is unavailable. Your report was not confirmed.');
      setPhase('error');
    }
  };

  const labelStyle = { display: 'grid', gap: '0.3rem', color: 'var(--text-primary)', fontSize: '0.9rem' };
  const controlStyle = { boxSizing: 'border-box', width: '100%', padding: '0.65rem', borderRadius: '0.5rem', border: '1px solid var(--border-main)', background: 'var(--bg-main)', color: 'var(--text-primary)', font: 'inherit' };

  return (
    <AccessibleModal isOpen={isOpen} onClose={reset} title="Report incorrect public facility information" maxWidth="640px">
      {phase === 'submitted' && receipt ? (
        <section aria-labelledby={titleId}>
          <div role="status" aria-live="polite" style={{ display: 'grid', justifyItems: 'center', gap: '0.75rem', textAlign: 'center' }}>
            <CheckCircle2 size={36} aria-hidden="true" />
            <h4 id={titleId}>Report submitted for moderator review</h4>
            <p>{receipt.message}</p>
            <p><strong>Receipt:</strong> <code>{receipt.reportId}</code></p>
            <p><strong>Status:</strong> Submitted — awaiting moderator review</p>
            <p>The report is not an official finding, and the listing has not changed.</p>
            <button type="button" onClick={reset}>Close</button>
          </div>
        </section>
      ) : (
        <form onSubmit={submit} noValidate aria-labelledby={titleId}>
          <p id={titleId}>Suggest a correction for <strong>{facility.name}</strong>. Reports are unverified until a moderator reviews them. Submission does not update the public listing.</p>
          <div role="note" style={{ display: 'flex', gap: '0.6rem', padding: '0.8rem', marginBottom: '1rem', border: '1px solid var(--border-main)', borderRadius: '0.6rem' }}>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>Do not include personal names, phone numbers, email addresses, identity numbers, passwords, or OTPs. For a public contact correction, link to the official page instead of typing contact details.</span>
          </div>

          <div style={{ display: 'grid', gap: '0.9rem' }}>
            <label style={labelStyle}>
              <span>What appears incorrect? (required)</span>
              <select style={controlStyle} value={draft.correctionType} onChange={(event) => change('correctionType', event.target.value)} required>
                {FACILITY_CORRECTION_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABELS[type]}</option>)}
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
              <label style={labelStyle}>
                <span>State or Union Territory (required)</span>
                <input style={controlStyle} value={draft.state} maxLength={100} onChange={(event) => change('state', event.target.value)} required />
              </label>
              <label style={labelStyle}>
                <span>District (optional)</span>
                <input style={controlStyle} value={draft.district} maxLength={100} onChange={(event) => change('district', event.target.value)} />
              </label>
            </div>
            <label style={labelStyle}>
              <span>Information currently shown (optional)</span>
              <input style={controlStyle} value={draft.listedInformation} maxLength={300} onChange={(event) => change('listedInformation', event.target.value)} />
            </label>
            <label style={labelStyle}>
              <span>Suggested public correction (optional)</span>
              <input style={controlStyle} value={draft.proposedInformation} maxLength={500} onChange={(event) => change('proposedInformation', event.target.value)} />
            </label>
            <label style={labelStyle}>
              <span>What did you observe? (required)</span>
              <textarea style={controlStyle} rows={4} value={draft.description} maxLength={1200} onChange={(event) => change('description', event.target.value)} required />
            </label>
            <fieldset style={{ border: '1px solid var(--border-main)', borderRadius: '0.6rem', padding: '0.8rem' }}>
              <legend>Optional reference (not verified by this app)</legend>
              <label style={{ ...labelStyle, marginBottom: '0.7rem' }}>
                <span>Public HTTPS source URL</span>
                <input style={controlStyle} type="url" value={draft.referenceUrl} maxLength={2048} onChange={(event) => change('referenceUrl', event.target.value)} placeholder="https://..." />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                <label style={labelStyle}>
                  <span>Issuing authority named on source</span>
                  <input style={controlStyle} value={draft.referenceAuthority} maxLength={160} onChange={(event) => change('referenceAuthority', event.target.value)} />
                </label>
                <label style={labelStyle}>
                  <span>Source publication date, if shown</span>
                  <input style={controlStyle} type="date" value={draft.referenceDate} onChange={(event) => change('referenceDate', event.target.value)} />
                </label>
              </div>
              <small>A supplied link and date remain user-provided until a moderator checks the original source.</small>
            </fieldset>
          </div>

          {errors.length > 0 && <div role="alert" style={{ marginTop: '1rem' }}><strong>Review these fields:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
          {failure && <p role="alert">{failure} Your draft remains in this open form. Retry when ready.</p>}
          {phase === 'submitting' && <p role="status" aria-live="polite">Submitting report…</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={reset}>Cancel</button>
            <button type="submit" disabled={phase === 'submitting'}><Send size={14} aria-hidden="true" /> {failure ? 'Retry report' : phase === 'submitting' ? 'Submitting…' : 'Submit for moderator review'}</button>
          </div>
        </form>
      )}
    </AccessibleModal>
  );
}
