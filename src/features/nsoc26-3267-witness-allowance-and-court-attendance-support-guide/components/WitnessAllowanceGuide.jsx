/**
 * src/features/nsoc26-3267-witness-allowance-and-court-attendance-support-guide/components/WitnessAllowanceGuide.jsx
 * 
 * Main page component for the Witness Allowance and Court-Attendance Support Information Guide.
 * 
 * Helps witnesses find official information about attendance directions,
 * travel allowance, diet allowance and available support, without revealing
 * witness identities or case-sensitive information.
 * 
 * Design notes
 * - Verified official facts are clearly separated from unavailable information
 * - Sensitive information is never exposed in public views
 * - Users can understand where information came from and when it was last verified
 * - Accessible mobile-first UI with keyboard support and screen-reader semantics
 * - No testimony or case details are collected or stored
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  loadWitnessAllowanceDirectory,
  listWitnessAllowanceRules,
  listCourtAttendanceDirections,
} from '../../features/nsoc26-3267-witness-allowance-and-court-attendance-support-guide/services/witnessAllowanceService.js';

const EMPTY_RULE = {
  state: '',
  courtType: '',
  allowanceType: ALLOWANCE_TYPE.UNKNOWN,
  allowanceAmount: null,
  currency: 'INR',
  effectiveDate: null,
  sourceUrl: null,
  verifiedAt: null,
  provenance: {
    title: 'Witness Allowance Rule',
    publisher: 'Court/Sate Authority',
    url: null,
    documentRef: null,
    publishedAt: null,
    verifiedAt: null,
    supersessionHistory: [],
    lastVerifiedAt: null,
    stalenessThresholdDays: 365,
    isStale: () => true,
    getStaleWarning: () => 'Source verification date not available',
    hasCompleteDatedSource: () => false,
    listUnavailableFields: () => ['effectiveDate', 'lastVerifiedAt', 'sourceUrl', 'allowanceAmount'],
  },
  verificationStatus: 'unverified',
  isStale: () => true,
  getStaleWarning: () => 'Source verification date not available',
};

const panel = { padding: '1.25rem', marginBottom: '1.25rem' };
const smallBtn = { padding: '0.5rem 1rem', minHeight: '44px', fontSize: '0.9rem' };
const badgeStyle = (color) => ({
  display: 'inline-block', padding: '0.15rem 0.55rem', borderRadius: '999px', fontSize: '0.78rem',
  border: `1px solid ${color}`, color: 'var(--text-primary)',
});

function verificationBadge(status) {
  return (
    <span style={badgeStyle('#60a5fa')}> {status} </span>
  );
}

function statusBadge(status) {
  return (
    <span style={status === 'stale' ? badgeStyle('#f59e0b') : badgeStyle('#10b981')}>
      {status}
    </span>
  );
}

/**
 * Extracts the display label from an allowance type.
 * @param {string} allowanceType - The allowance type enum value
 * @returns {string} - Display label
 */
function getAllowanceTypeLabel(allowanceType) {
  const labels = {
    [ALLOWANCE_TYPE.TRAVEL_ALLOWANCE]: 'Travel Allowance',
    [ALLOWANCE_TYPE.DIET_ALLOWANCE]: 'Diet Allowance',
    [ALLOWANCE_TYPE.SUBSISTENCE_ALLOWANCE]: 'Subsistence Allowance',
    [ALLOWANCE_TYPE.COMPENSATION]: 'Compensation',
    [ALLOWANCE_TYPE.UNKNOWN]: 'Unknown Allowance Type',
  };
  return labels[allowanceType] || 'Unknown Allowance Type';
}

/**
 * Extracts the display label from a verification status.
 * @param {string} status - The verification status enum value
 * @returns {string} - Display label
 */
function getVerificationStatusLabel(status) {
  const labels = {
    [VERIFICATION_STATUS.VERIFIED]: 'Verified',
    [VERIFICATION_STATUS.UNVERIFIED]: 'Unverified',
    [VERIFICATION_STATUS.PENDING]: 'Pending',
    [VERIFICATION_STATUS.UNKNOWN]: 'Unknown',
  };
  return labels[status] || 'Unknown';
}

/**
 * Extracts the display label from an attendance source.
 * @param {string} source - The attendance source enum value
 * @returns {string} - Display label
 */
function getAttendanceSourceLabel(source) {
  const labels = {
    [ATTENDANCE_SOURCE.COURT_SUMMONS]: 'Court Summons',
    [ATTENDANCE_SOURCE.COURT_ORDER]: 'Court Order',
    [ATTENDANCE_SOURCE.NOTICE]: 'Court Notice',
    [ATTENDANCE_SOURCE.VOLUNTARY]: 'Voluntary Attendance',
    [ATTENDANCE_SOURCE.UNKNOWN]: 'Unknown',
  };
  return labels[source] || 'Unknown';
}

export default function WitnessAllowanceGuide({ actor: actorProp }) {
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [state, setState] = useState(null);
  const [courtType, setCourtType] = useState(null);
  const [rules, setRules] = useState([]);
  const [attendanceDirections, setAttendanceDirections] = useState([]);
  const [checklist, setChecklist] = useState(null);
  const [safetyGuidance, setSafetyGuidance] = useState(null);
  const [query, setQuery] = useState('');
  const [selectedRule, setSelectedRule] = useState(null);

  const auth = actorProp !== undefined ? { user: actorProp } : undefined;
  const isEditor = auth?.user?.role === 'admin';

  const load = useCallback(() => {
    setStatus('loading');
    setLoadError('');
    try {
      const loadedRules = listWitnessAllowanceRules();
      setRules(loadedRules);
      
      const loadedDirections = listCourtAttendanceDirections();
      setAttendanceDirections(loadedDirections);
      
      // Create private checklist
      const defaultChecklist = {
        documents: [
          'Summons or court order reference number',
          'Valid photo identification (Aadhaar, Passport, Voter ID)',
          'Address proof',
          'Any prior court attendance records',
          'Travel details (mode of transport, distance)',
        ],
        questions: [
          'What is the exact date and time of required attendance?',
          'Which court or tribunal is the summons issued from?',
          'Is travel allowance provided, and what is the claim process?',
          'Is diet allowance provided for daily court attendance?',
          'Are there any specific documents I need to carry?',
          'What are the consequences of missing the attendance date?',
          'Is there any support available for vulnerable witnesses?',
          'How can I confirm my attendance direction without revealing case details?',
        ],
      };
      setChecklist(defaultChecklist);
      
      // Create safety guidance
      const defaultSafety = {
        collectTestimony: false,
        collectCaseDetails: false,
        confidentiality: {
          avoidDisclosingCaseIdentifiers: true,
          protectReferenceNumbers: true,
          provideGenericGuidanceOnly: true,
        },
        safety: {
          secureDocumentStorage: true,
          limitCaseDiscussions: true,
          courtAttendanceRisks: true,
          seekLegalAdvice: true,
        },
        ifSafetyConcern: {
          contactLegalAid: 'Contact legal aid or lawyer immediately',
          courtSupportServices: 'Inquire about witness support services at the court',
          policeAssistance: 'Contact police if feeling threatened',
          documentEverything: 'Keep records of any intimidation or harassment',
        },
        emergency: {
          legalAidHelpline: '15100 (India - National Legal Services Authority)',
          womenHelpline: '181 (India - Women Helpline)',
          generalEmergency: '112 (India - Emergency Services)',
        },
      };
      setSafetyGuidance(defaultSafety);
      
      setStatus('ready');
    } catch (err) {
      setLoadError(err?.message || 'The guide could not be loaded.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const publicRules = useMemo(
    () => rules.filter(rule => rule.verificationStatus === VERIFICATION_STATUS.VERIFIED),
    [rules],
  );

  const publicAttendanceDirections = useMemo(
    () => attendanceDirections.filter(dir => dir.provenance && dir.provenance.url),
    [attendanceDirections],
  );

  const handleRuleChange = (key, value) => {
    setRules((prev) => prev.map((rule) =>
      rule.allowanceType === key ? { ...rule, [key]: value } : rule
    ));
  };

  const onRuleSubmit = (e) => {
    e.preventDefault();
    setLoadError('');
  };

  return (
    <main className="section" aria-labelledby="witness-guide-heading">
      <div className="container" style={{ maxWidth: '1120px', margin: '0 auto' }}>
        <header className="glass-panel" style={panel}>
          <h1 id="witness-guide-heading" style={{ margin: 0, fontSize: '1.65rem' }}>
            Witness Allowance and Court-Attendance Support Information Guide
          </h1>
          <p style={{ margin: '0.4rem 0 0', color: 'var(--text-secondary)' }}>
            Official information about attendance directions, travel allowance,
            diet allowance and available support for witnesses. Summons or court
            orders control attendance requirements. No case details or testimony
            are collected or stored.
          </p>
          <p style={{ margin: '0.5rem 0 0' }}>
            <Link to="/services" style={{ color: 'var(--accent-main)' }}>Back to service guides</Link>
          </p>
        </header>

        {status === 'loading' && (
          <p role="status" aria-live="polite" className="glass-panel" style={panel}>
            Loading the witness allowance guide...
          </p>
        )}

        {status === 'error' && (
          <div role="alert" className="glass-panel" style={{ ...panel, borderLeft: '4px solid #ef4444' }}>
            <p style={{ margin: '0 0 0.75rem' }}>{loadError}</p>
            <button type="button" className="btn btn-primary" style={smallBtn} onClick={load}>Try again</button>
          </div>
        )}

        {status === 'ready' && (
          <>
            {/* Court Attendance Directions Section */}
            <section className="glass-panel" style={panel} aria-labelledby="attendance-directions-heading">
              <h2 id="attendance-directions-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Court Attendance Directions
              </h2>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                The summons or order from the court controls attendance requirements.
                Below are verified attendance directions from various courts.
              </p>
              <div style={{ display: 'grid', gap: '0.8rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
                {publicAttendanceDirections.length === 0 && (
                  <div>
                    <p style={{ margin: '0', color: 'var(--text-secondary)' }}>
                      No verified attendance directions available.
                    </p>
                    <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                      Attendance directions are verified from official court sources only.
                      Unverified rules are flagged accordingly.
                    </p>
                  </div>
                )}
                {publicAttendanceDirections.map((dir) => (
                  <div key={dir.sourceReference || dir.courtName || dir.jurisdiction || Date.now()} style={{ listStyle: 'none' }}>
                    <details>
                      <summary style={{ cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={statusBadge(dir.verificationStatus)}>
                          {getVerificationStatusLabel(dir.verificationStatus)} Attendance Direction
                        </span>
                        {dir.courtName && <span>{dir.courtName}</span>}
                        {dir.jurisdiction && <span>{dir.jurisdiction}</span>}
                      </summary>
                      <div style={{ margin: '0.5rem 0 0', paddingLeft: '1rem', borderLeft: '1px solid var(--border-light, #ddd)' }}>
                        <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                          <strong>Source:</strong> {getAttendanceSourceLabel(dir.source)}
                        </p>
                        {dir.sourceReference && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Reference:</strong> {dir.sourceReference}
                          </p>
                        )}
                        {dir.courtName && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Court:</strong> {dir.courtName}
                          </p>
                        )}
                        {dir.jurisdiction && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Jurisdiction:</strong> {dir.jurisdiction}
                          </p>
                        )}
                        {dir.effectiveDate && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Effective Date:</strong> {new Date(dir.effectiveDate).toLocaleDateString()}
                          </p>
                        )}
                        {dir.provenance?.url && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Official Source:</strong> <a href={dir.provenance.url} target="_blank" rel="noopener" style={{ color: 'var(--accent-main)' }}>View source</a>
                          </p>
                        )}
                      </div>
                    </details>
                  </div>
                ))}
              </div>
            </section>

            {/* Witness Allowance Rules Section */}
            <section className="glass-panel" style={panel} aria-labelledby="allowance-rules-heading">
              <h2 id="allowance-rules-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Witness Allowance Rules
              </h2>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                Allowance rules are provided state/court-specific only when verified.
                Rules missing verification are flagged as unavailable.
              </p>
              <div style={{ display: 'grid', gap: '0.8rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))' }}>
                {publicRules.length === 0 && (
                  <div>
                    <p style={{ margin: '0', color: 'var(--text-secondary)' }}>
                      No verified allowance rules available.
                    </p>
                    <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                      Allowance rules are verified from official state court sources.
                      Unverified rules are marked accordingly and should be confirmed
                      with the court office.
                    </p>
                  </div>
                )}
                {publicRules.map((rule) => (
                  <div key={rule.allowanceType || rule.state || rule.courtType || Date.now()} style={{ listStyle: 'none' }}>
                    <details>
                      <summary style={{ cursor: 'pointer', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={statusBadge(rule.verificationStatus)}>
                          {getVerificationStatusLabel(rule.verificationStatus)}
                        </span>
                        <span>
                          {rule.state && `State: ${rule.state}`}{' '}
                          {rule.courtType && `Court: ${getAttendanceSourceLabel(rule.courtType}`)}
                        </span>
                        <span>
                          {rule.allowanceType && `Type: ${getAllowanceTypeLabel(rule.allowanceType)}`}
                        </span>
                      </summary>
                      <div style={{ margin: '0.5rem 0 0', paddingLeft: '1rem', borderLeft: '1px solid var(--border-light, #ddd)' }}>
                        <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                          <strong>Allowance Type:</strong> {getAllowanceTypeLabel(rule.allowanceType)}
                        </p>
                        {!rule.verificationStatus === VERIFICATION_STATUS.VERIFIED && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem', color: '#f59e0b' }}>
                            <strong>Status:</strong> Rules not yet verified from official source.
                          </p>
                        )}
                        {rule.verificationStatus === VERIFICATION_STATUS.VERIFIED && rule.allowanceAmount !== null && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Allowance Amount:</strong> {rule.currency} {rule.allowanceAmount}
                          </p>
                        )}
                        {rule.allowanceAmount === null && rule.verificationStatus === VERIFICATION_STATUS.VERIFIED && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem', color: '#6b7280' }}>
                            <strong>Allowance Amount:</strong> Not specified / unavailable
                          </p>
                        )}
                        {rule.sourceUrl && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Official Source:</strong> <a href={rule.sourceUrl} target="_blank" rel="noopener" style={{ color: 'var(--accent-main)' }}>View source</a>
                          </p>
                        )}
                        {rule.effectiveDate && (
                          <p style={{ margin: '0.1rem 0 0', fontSize: '0.9rem' }}>
                            <strong>Effective Date:</strong> {new Rule.effectiveDate ? new Date(rule.effectiveDate).toLocaleDateString() : 'N/A'}
                          </p>
                        )}
                      </div>
                    </details>
                  </div>
                ))}
              </div>
            </section>

            {/* Private Checklist Section */}
            <section className="glass-panel" style={panel} aria-labelledby="private-checklist-heading">
              <h2 id="private-checklist-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Private Checklist for Court Office
              </h2>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                Use this private checklist when contacting the court office. Do not include
                case-sensitive information or testimony. Keep this information private.
              </p>
              {checklist ? (
                <div style={{ display: 'grid', gap: '0.5rem' }}>
                  <h3 style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--text-primary)' }}>Documents to Confirm</h3>
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem' }}>
                    {checklist.documents.map((doc, idx) => (
                      <li key={idx} style={{ margin: '0.1rem 0', fontSize: '0.9rem' }}>
                        {doc}
                      </li>
                    ))}
                  </ul>
                  <h3 style={{ margin: '0.5rem 0 0.25rem', fontSize: '0.9rem', color: 'var(--text-primary)' }}>Questions for Court Office</h3>
                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem' }}>
                    {checklist.questions.map((question, idx) => (
                      <li key={idx} style={{ margin: '0.1rem 0', fontSize: '0.9rem' }}>
                        {question}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)' }}>
                  Checklist is being loaded. Please try again.
                </p>
              )}
            </section>

            {/* Safety and Confidentiality Guidance Section */}
            <section className="glass-panel" style={panel} aria-labelledby="safety-guidance-heading">
              <h2 id="safety-guidance-heading" style={{ marginTop: 0, fontSize: '1.15rem' }}>
                Safety and Confidentiality Guidance
              </h2>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                The following guidance helps witnesses protect their safety and privacy.
                No testimony or case-sensitive information is collected or stored.
              </p>
              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <div style={{ background: 'var(--background-secondary, #f8f9fa)', padding: '0.75rem', borderRadius: '8px' }}>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.9rem', color: 'var(--text-primary)' }}>Confidentiality Principles</h3>
                  <ul style={{ margin: '0.1rem 0 0', paddingLeft: '1.25rem' }}>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Do not disclose case identifiers:</strong> Avoid sharing case numbers, court names, or witness identities in public or online.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Protect reference numbers:</strong> Keep summons/order reference numbers private.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Generic guidance only:</strong> Provide general information only — no case-specific advice.
                    </li>
                  </ul>
                </div>
                <div style={{ background: 'var(--background-secondary, #f8f9fa)', padding: '0.75rem', borderRadius: '8px' }}>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.9rem', color: 'var(--text-primary)' }}>Safety Recommendations</h3>
                  <ul style={{ margin: '0.1rem 0 0', paddingLeft: '1.25rem' }}>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Secure document storage:</strong> Keep all court documents in a secure location.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Limit case discussions:</strong> Do not discuss case details with unauthorized persons.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Court attendance risks:</strong> Be aware of potential risks when attending court.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Seek legal advice:</strong> If feeling pressured or unsafe, seek legal advice immediately.
                    </li>
                  </ul>
                </div>
                <div style={{ background: 'var(--background-secondary, #f8f9fa)', padding: '0.75rem', borderRadius: '8px' }}>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.9rem', color: 'var(--text-primary)' }}>If You Have Safety Concerns</h3>
                  <ul style={{ margin: '0.1rem 0 0', paddingLeft: '1.25rem' }}>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Contact legal aid:</strong> Contact legal aid or lawyer immediately.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Court support services:</strong> Inquire about witness support services at the court.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Police assistance:</strong> Contact police if feeling threatened.
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Document everything:</strong> Keep records of any intimidation or harassment.
                    </li>
                  </ul>
                </div>
                <div style={{ background: 'var(--background-secondary, #f8f9fa)', padding: '0.75rem', borderRadius: '8px' }}>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.9rem', color: 'var(--text-primary)' }}>Emergency Contacts (Generic)</h3>
                  <ul style={{ margin: '0.1rem 0 0', paddingLeft: '1.25rem' }}>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Legal Aid Helpline:</strong> 15100 (India - National Legal Services Authority)
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Women Helpline:</strong> 181 (India - Women Helpline)
                    </li>
                    <li style={{ margin: '0.05rem 0', fontSize: '0.85rem' }}>
                      <strong>Emergency Services:</strong> 112 (India - Emergency Services)
                    </li>
                  </ul>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

/* Helper: extract enum labels for UI */
export {
  ALLOWANCE_TYPE,
  ATTENDANCE_SOURCE,
  VERIFICATION_STATUS,
  STATE,
  COURT_TYPE,
  getAllowanceTypeLabel,
  getVerificationStatusLabel,
  getAttendanceSourceLabel,
};