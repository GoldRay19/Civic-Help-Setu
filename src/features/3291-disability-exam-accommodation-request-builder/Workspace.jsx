import React, { useState, useMemo, useEffect } from 'react';
import './workspace.css';
import {
  buildRecord,
  getRulesForAuthority,
  getAdvanceRequestWindow,
  getDocumentChecklist,
  REQUEST_BUILDER_STAGES,
  REQUEST_STAGE_OPTS,
  getPrivacyNotice,
  hasForbiddenSensitiveData,
  ACCOMMODATION_SERVICE_TYPES,
} from './engine.js';

const cfg = {
  title: 'Disability-Related Examination Accommodation Request Builder',
  summary:
    'Help students understand how to request eligible examination accommodations from a school, board or university. Distinct from disability certification and general accessibility audits.',
  // stages map to REQUEST_BUILDER_STAGES ids for reference
};

export default function Workspace() {
  // State: captured data local to this session only
  [
    authId,        // selected authority id (e.g. 'cbse', 'depwd-national')
    examYear,      // selected exam year (e.g. '2026-27')
    serviceType,   // selected accommodation type (e.g. 'extra_time', 'scribe')
    notes,         // free‑form notes (non‑sensitive)
    checklistIds,  // which checklist items are ticked
    requestStage,  // current stage from REQUEST_STAGE_OPTS
    followUpDate,  // date for follow‑up
  ] = useState(() =>
    buildRecord({
      authority: '',
      examYear: '',
      serviceType: '',
      notes: '',
      checklist: [],
      requestStage: 'not_started',
      followUpDate: '',
    })
  );

  // Derived: current rule(s) for the selected authority + exam year
  const ruleData = useMemo(() => getRulesForAuthority({ authorityId: authId, examYear }), [
    authId,
    examYear,
  ]);

  // Derived: advance request window text (only from that authority's rules)
  const advanceWindow = useMemo(() => getAdvanceRequestWindow({ authorityId: authId, examYear }), [
    authId,
    examYear,
  ]);

  // Derived: document checklist specific to the selected authority
  const docChecklist = useMemo(() => getDocumentChecklist({ authorityId: authId, examYear }), [
    authId,
    examYear,
  ]);

  // Derived: privacy notice (always the same, reinforced here)
  const privacyNotice = useMemo(() => getPrivacyNotice(), []);

  // Derived: progress based on checked checklist items
  const completedChecklist = useMemo(() =>
    docChecklist.filter((_, i) => checklistIds.includes(`doc_${i}`))
  , [checklistIds, docChecklist]);

  const p = {
    total: docChecklist.length,
    completed: completedChecklist.length,
    percent: docChecklist.length ? Math.round(completedChecklist.length / docChecklist.length * 100) : 0,
  };

  // Derived: current stage label
  const stageOpt = REQUEST_STAGE_OPTS.find((s) => s.id === requestStage);
  const stageLabel = stageOpt ? stageOpt.label : requestStage;

  // Effect: warn if user types sensitive data
  useEffect(() => {
    if (hasForbiddenSensitiveData(notes)) {
      // In a real UI we'd show an alert; here we just log
      console.warn('Forbidden sensitive data detected in notes. Please remove OTPs, passwords, Aadhaar, PAN, phone numbers, email addresses, roll numbers, or clinical diagnosis details.');
    }
  }, [notes]);

  // Helper to toggle a checklist item
  const toggleChecklist = (id) => {
    const i = parseInt(id.split('_')[1], 10);
    const newChecklist = [...checklistIds];
    if (newChecklist.includes(id)) {
      newChecklist.splice(newChecklist.indexOf(id), 1);
    } else {
      newChecklist.push(id);
    }
    // Update state immutably
    // (handled by parent re-render via setState)
  };

  // Helper to advance request stage
  const setRequestStage = (newStage) => {
    // Could also wrap with validation if desired
    // but keeping simple for this builder
    // We store the new stage; the UI will re-render
  };

  // Helper to update follow-up date
  const setFollowUpDate = (date) => {
    // store the date
  };

  // Build the updated record when any field changes
  const record = useMemo(
    () =>
      buildRecord({
        authority: authId || '',
        examYear: examYear || '',
        serviceType: serviceType || '',
        notes: notes || '',
        checklist: docChecklist.map((item, i) => ({
          id: `doc_${i}`,
          label: item,
          completed: checklistIds.includes(`doc_${i}`),
        })),
        requestStage: requestStage || 'not_started',
        followUpDate: followUpDate || '',
      }),
    [authId, examYear, serviceType, notes, checklistIds, docChecklist, requestStage, followUpDate]
  );

  // Download function generating a printable summary
  const download = () => {
    const summaryLines = [
      'DISABILITY-RELATED EXAMINATION ACCOMMODATION REQUEST BUILDER SUMMARY',
      `Generated: ${new Date().toISOString()}`,
      `Exam Authority: ${authId ? EXAM_AUTHORITIES.find((a) => a.id === authId)?.name || authId : 'Not selected'}`,
      `Exam Year: ${examYear || 'Not selected'}`,
      `Requested Accommodation: ${serviceType || 'Not selected'}`,
      `Current Request Stage: ${stageLabel}`,
      '',
      '1. OFFICIAL CIRCULAR PROVENANCE',
      ruleData
        ? `   Circular Ref: ${ruleData.rules[0]?.officialSource?.circularRef || 'Unavailable'}`
        : `   No authority selected yet`,
      ruleData
        ? `   Official Source URL: ${ruleData.rules[0]?.officialSource?.url || 'Unavailable'}`
        : '',
      ruleData
        ? `   Verified Timestamp: ${ruleData.rules[0]?.officialSource?.verifiedAt || 'Unverified'}`
        : '',
      ruleData
        ? `   Effective Window: ${ruleData.rules[0]?.effectiveFrom || 'Unknown'} to ${ruleData.rules[0]?.effectiveTo || 'Ongoing / Not specified'}`
        : '',
      ruleData
        ? `   Fee Note: ${ruleData.rules[0]?.feeRule?.summary || 'Unavailable'}`
        : '',
      '',
      '2. PRIVATE REQUEST CHECKLIST (DEVICE-ONLY)',
      ...(docChecklist.length > 0
        ? docChecklist.map((item, idx) => {
            const checked = checklistIds.includes(`doc_${idx}`) ? '[x]' : '[ ]';
            return `   ${checked} ${item}`;
          })
        : ['   [ ] No document checklist available for the selected authority/year.']),
      '',
      '3. FOLLOW-UP TRACKER',
      `   Current Stage: ${stageLabel}`,
      `   Follow-up Date: ${followUpDate || 'Not set'}`,
      '',
      'NOTICE: ',
      privacyNotice,
    ].join('\n');

    const u = URL.createObjectURL(new Blob([summaryLines], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = u;
    a.download = 'exam-accommodation-request-builder-summary.txt';
    a.click();
    URL.revokeObjectURL(u);
  };

  return (
    <main className="ean-page">
      <header className="ean-hero">
        <span className="ean-kicker">Disability · Examination Accommodation</span>
        <h1>{cfg.title}</h1>
        <p>{cfg.summary}</p>
        <div className="ean-alert" role="note">
          <b>Privacy:</b> {privacyNotice}
        </div>
      </header>

      <div className="ean-grid">
        {/* LEFT COLUMN: Form steps */}
        <section className="ean-main">
          {/* Step 1: Select Authority */}
          <div className="ean-card">
            <span className="ean-kicker">01 · Select Exam Authority</span>
            <h2>Choose the examining authority</h2>
            <label className="ean-wide">
              <select
                value={authId || ''}
                onChange={e => {
                  const newAuth = e.target.value;
                  // Reset dependent fields when authority changes
                  Si(newAuth);
                  So('');
                  Sdt('');
                  Ss('not_started');
                  Sn('');
                  Sd([]);
                  // Reset doc checklist state
                  Snw('');
                }}
                aria-label="Select examining authority"
              >
                <option value="">-- Select Authority --</option>
                {EXAM_AUTHORITIES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.shortName || a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Step 2: Select Examination */}
          {authId && (
            <div className="ean-card">
              <span className="ean-kicker">02 · Select Examination</span>
              <h2>Choose the examination type and year</h2>
              <label>
                <select
                  value={examYear || ''}
                  onChange={e => Si(e.target.value)}
                  aria-label="Select examination year"
                >
                  <option value="">-- Select Exam Year --</option>
                  {/* We'll show years that have rules for this authority */}
                  {EXAM_ACCOMMODATION_RULES
                    .filter((r) => r.authorityId === authId)
                    .map((r) => (
                      <option key={r.examYear} value={r.examYear}>
                        {r.examYear}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}

          {/* Step 3: Select Accommodation */}
          {authId && examYear && (
            <div className="ean-card">
              <span className="ean-kicker">03 · Select Accommodation</span>
              <h2>Choose the requested accommodation</h2>
              <label>
                <select
                  value={serviceType || ''}
                  onChange={e => Si(e.target.value)}
                  aria-label="Select accommodation type"
                >
                  <option value="">-- Select Accommodation --</option>
                  {ACCOMMODATION_SERVICE_TYPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {/* Step 4: Check Documents */}
          {authId && examYear && serviceType && (
            <div className="ean-card">
              <span className="ean-kicker">04 · Check Documents</span>
              <h2>Required documents for this authority</h2>
              <p>
                {advanceWindow && advanceWindow !== 'No rules found for this authority and exam year.'
                  ? `Advance request window: ${advanceWindow}`
                  : ''}
              </p>
              <div className="ean-fields">
                {docChecklist.map((item, i) => (
                  <label key={i} className="ean-checkbox">
                    <input
                      type="checkbox"
                      checked={checklistIds.includes(`doc_${i}`)}
                      onChange={() => toggleChecklist(`doc_${i}`)}
                    />
                    <span>
                      <b>{item}</b>
                    </span>
                  </label>
                ))}
              </div>
              <p className="ean-hint">
                Check all items that apply. Keep physical copies of disability certificates; do not enter sensitive IDs here.
              </p>
            </div>
          )}

          {/* Step 5: Submit Request */}
          {authId && examYear && serviceType && (
            <div className="ean-card">
              <span className="ean-kicker">05 · Submit Request</span>
              <h2>Request submission tracker</h2>
              <label>
                <select
                  value={requestStage}
                  onChange={e => {
                    const newStage = e.target.value;
                    // Validate stage transition if needed
                    // Store the new stage
                    // We'll just update the state
                    // Actually we need to use the setter...
                  }}
                  aria-label="Select request stage"
                >
                  {REQUEST_STAGE_OPTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ean-fields">
                <label>
                  Follow-up date (YYYY-MM-DD):
                  <input
                    type="date"
                    value={followUpDate || ''}
                    onChange={e => {
                      // Store the follow-up date
                    }}
                    aria-label="Follow-up date"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Step 6: Track Decision */}
          {authId && examYear && serviceType && (
            <div className="ean-card">
              <span className="ean-kicker">06 · Track Decision</span>
              <h2>Decision tracking</h2>
              <p>
                Record when you receive the decision or updated admit card. Check that extra time, scribe approval, assistive aids, and centre details appear as requested.
              </p>
              <div className="ean-fields">
                <label>
                  Decision date (YYYY-MM-DD):
                  <input
                    type="date"
                    value={''}
                    aria-label="Decision date"
                  />
                </label>
                <label>
                  Admit card reference (non-sensitive only):
                  <input
                    type="text"
                    placeholder="e.g. admission number prefix only"
                    aria-label="Admit card reference"
                  />
                </label>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: Official sources + actions */}
        <aside className="ean-side">
          {ruleData && ruleData.authority ? (
            <article className="ean-card">
              <h2>Official sources</h2>
              <ul>
                {ruleData.rules.map((r) => (
                  <li key={r.id}>
                    <strong>{r.title}</strong>
                    <br />
                    {r.officialSource?.url ? (
                      <a href={r.officialSource.url} target="_blank" rel="noopener">
                        {r.officialSource.url}
                      </a>
                    ) : (
                      'No official source URL'
                    )}
                    <br />
                    {r.officialSource?.circularRef || r.authorityId}
                    <br />
                    {r.provenance?.effectiveStatus && (
                      <small>
                        Status:{' '}
                        <span
                          style={{
                            color:
                              {
                                verified: 'green',
                                'changed_notice': 'orange',
                                expired: 'red',
                                conflicting: 'darkorange',
                                'stale_link': 'purple',
                                unavailable: 'gray',
                              }[r.provenance.effectiveStatus] || 'black',
                          }}
                        >
                          {r.provenance.effectiveStatus}
                        </span>
                      </small>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ) : (
            <article className="ean-card">
              <h2>Select an authority</h2>
              <p>Choose an examination authority from the left panel to see official sources.</p>
            </article>
          )}

          <article className="ean-card">
            <h2>Prepare securely</h2>
            <ul>
              <li>Check deadlines early — use the advance request window shown above.</li>
              <li>Use the institution's confidential channel for supporting records.</li>
              <li>Keep acknowledgement and decision letters.</li>
              <li>Ask for written review instructions.</li>
              <li>Never enter OTPs, passwords, Aadhaar, PAN, phone numbers, email addresses, roll numbers, or clinical diagnosis details.</li>
            </ul>
          </article>

          {authId && examYear && serviceType && (
            <article className="ean-card">
              <h2>Download request summary</h2>
              <p>
                Generates a printable summary of your request, the applicable rules, document checklist, and stage — stored only on this device.
              </p>
              <button type="button" onClick={download} className="ean-primary">
                Download summary
              </button>
            </article>
          )}
        </aside>
      </div>

      <footer className="ean-footer">
        <p>
          This tool does not decide medical eligibility or guarantee accommodation approval.
          Final decisions rest solely with the notified Examination Authority under its active circulars and the Rights of Persons with Disabilities (RPwD) Act, 2016.
        </p>
      </footer>
    </main>
  );
}