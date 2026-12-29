/**
 * @file AssistantPanels.jsx
 * @description Modular, accessible panels for the RTI Application Fee Exemption
 * and First Appeal Preparation Assistant (#7306): provenance strip, public
 * authority & request preparation, fee & BPL exemption calculator with Central
 * vs State comparison, response tracking & First Appeal draft builder, official
 * sources directory, administrator source maintenance workflow, and glossary.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_EXAMPLES,
  AUTHORITY_TIERS,
  FIRST_APPEAL_CHECKLIST,
  FIRST_APPEAL_GROUNDS,
  GLOSSARY_TERMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  RESPONSE_TRACKING_STAGES,
} from './catalog.js';
import {
  buildFirstAppealDraft,
  buildRequestChecklist,
  buildRtiRequestDraft,
  compareCentralVsStateRules,
  evaluateFeeAndExemption,
  evaluateRequestText,
  evaluateSourceStatus,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { ALLOWED_ADMIN_ACTIONS, validateAdminSourceUpdate } from './schema.js';

const STATUS_PREFIX = {
  verified: '[VERIFIED]',
  stale: '[STALE]',
  expired: '[EXPIRED]',
  conflicting: '[CONFLICT]',
  unavailable: '[UNAVAILABLE]',
  unverified: '[UNVERIFIED]',
};

export function StatusBadge({ status, label }) {
  const safeStatus = STATUS_PREFIX[status] ? status : 'unverified';
  const text = label || safeStatus;
  return (
    <span className={`rti-assist__badge rti-assist__badge--${safeStatus}`}>
      <span aria-hidden="true">{STATUS_PREFIX[safeStatus]}</span> {text}
    </span>
  );
}

export function ProvenanceBar({ source, health, jurisdictionName, ruleVersion }) {
  const href = source?.sourceUrl ? safeHttpUrl(source.sourceUrl) : '';
  return (
    <div className="rti-assist__provenance" aria-label="Source provenance">
      <StatusBadge status={health?.status} label={health?.label} />
      <span>
        <strong>Jurisdiction:</strong> {jurisdictionName || source?.jurisdiction || 'Not specified'}
      </span>
      <span>
        <strong>Last verified:</strong> {source?.lastVerifiedDate || 'Unverified'}
      </span>
      <span>
        <strong>Rule:</strong> {ruleVersion || source?.ruleVersion || 'Unverified'}
      </span>
      <span>
        <strong>Official link:</strong>{' '}
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {source.title || href}
          </a>
        ) : (
          <span>Unavailable — check official State/UT directory</span>
        )}
      </span>
    </div>
  );
}

export function RequestPrepPanel({
  jurisdictionId,
  setJurisdictionId,
  tierId,
  setTierId,
  authorityExampleId,
  setAuthorityExampleId,
  isBpl,
  setIsBpl,
  isLifeOrLiberty,
  setIsLifeOrLiberty,
  questionsText,
  setQuestionsText,
  checkedReqIds,
  toggleReqCheck,
  routing,
  feeResult,
  onDownloadDraft,
}) {
  const textAudit = useMemo(
    () => evaluateRequestText({ text: questionsText, effectiveProfile: routing.effectiveProfile }),
    [questionsText, routing.effectiveProfile],
  );
  const checklist = useMemo(
    () => buildRequestChecklist({ isBpl, isLifeOrLiberty }),
    [isBpl, isLifeOrLiberty],
  );
  const draftText = useMemo(
    () =>
      buildRtiRequestDraft({
        routing,
        feeResult,
        questionsText,
        isBpl,
        isLifeOrLiberty,
      }),
    [routing, feeResult, questionsText, isBpl, isLifeOrLiberty],
  );

  return (
    <div>
      <section className="rti-assist__card" aria-labelledby="routing-heading">
        <h2 id="routing-heading">Select Public Authority &amp; Jurisdiction</h2>
        <div className="rti-assist__grid">
          <div className="rti-assist__field">
            <label htmlFor="rti-jurisdiction">State / Union Territory / Central</label>
            <select
              id="rti-jurisdiction"
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                  {j.verificationStatus !== 'verified' ? ` (${j.verificationStatus})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="rti-assist__field">
            <label htmlFor="rti-tier">Public authority tier</label>
            <select
              id="rti-tier"
              value={tierId}
              onChange={(e) => setTierId(e.target.value)}
            >
              {AUTHORITY_TIERS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.labelEn}
                </option>
              ))}
            </select>
          </div>
          <div className="rti-assist__field">
            <label htmlFor="rti-authority-example">Authority category example</label>
            <select
              id="rti-authority-example"
              value={authorityExampleId}
              onChange={(e) => {
                const next = e.target.value;
                setAuthorityExampleId(next);
                const match = AUTHORITY_EXAMPLES.find((a) => a.id === next);
                if (match && next !== 'unsure') setTierId(match.tier);
              }}
            >
              <option value="">Choose an example (optional)</option>
              {AUTHORITY_EXAMPLES.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ProvenanceBar
          source={routing.portalSource}
          health={routing.portalHealth}
          jurisdictionName={routing.effectiveProfile.name}
          ruleVersion={routing.effectiveProfile.ruleSet}
        />

        <p>
          <strong>Routing hint:</strong> {routing.tierMeta.portalHint}
        </p>
        <p>
          <strong>Appellate body:</strong> {routing.effectiveProfile.appellateBody}
        </p>

        {routing.caveats.length > 0 && (
          <div className="rti-assist__notice rti-assist__notice--warn" role="note">
            <strong>Important jurisdiction caveats:</strong>
            <ul>
              {routing.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="rti-assist__card" aria-labelledby="draft-req-heading">
        <h2 id="draft-req-heading">Prepare Your RTI Request (Offline Draft)</h2>
        <div className="rti-assist__grid">
          <label className="rti-assist__checkbox" htmlFor="req-bpl-toggle">
            <input
              id="req-bpl-toggle"
              type="checkbox"
              checked={isBpl}
              onChange={(e) => setIsBpl(e.target.checked)}
            />
            <span>Below Poverty Line (BPL) applicant — claim Section 7(5) fee exemption</span>
          </label>
          <label className="rti-assist__checkbox" htmlFor="req-life-toggle">
            <input
              id="req-life-toggle"
              type="checkbox"
              checked={isLifeOrLiberty}
              onChange={(e) => setIsLifeOrLiberty(e.target.checked)}
            />
            <span>Urgent: Concerns life or liberty (48-hour Section 7(1) proviso)</span>
          </label>
        </div>

        <div className="rti-assist__field">
          <label htmlFor="rti-questions">Draft your specific, numbered questions (no personal IDs)</label>
          <textarea
            id="rti-questions"
            value={questionsText}
            onChange={(e) => setQuestionsText(e.target.value)}
            placeholder="Example: 1. Certified copy of road repair work order for Ward 4 (2025-26). 2. Inspection dates recorded by the junior engineer."
          />
          <p className="rti-assist__muted" aria-live="polite">
            Word count: <strong>{textAudit.words}</strong> — {textAudit.guidelineNote}
          </p>
        </div>

        {textAudit.hasSensitiveData && (
          <div className="rti-assist__notice rti-assist__notice--error" role="alert">
            <strong>Sensitive data detected:</strong> Found possible{' '}
            {textAudit.sensitiveCategories.join(', ')}. Exports and saved drafts will redact these automatically,
            but please remove personal identifiers now.
          </div>
        )}

        <h3>Document &amp; Submission Checklist</h3>
        <ul className="rti-assist__checklist">
          {checklist.map((item) => (
            <li key={item.id}>
              <label className="rti-assist__checkbox" htmlFor={`chk-${item.id}`}>
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={checkedReqIds.includes(item.id)}
                  onChange={() => toggleReqCheck(item.id)}
                />
                <span>{item.label}</span>
              </label>
            </li>
          ))}
        </ul>

        <h3>Redacted Draft Preview</h3>
        <pre className="rti-assist__pre">{draftText}</pre>
        <div className="rti-assist__btn-group">
          <button
            type="button"
            className="rti-assist__btn rti-assist__btn--primary"
            onClick={() => onDownloadDraft('rti-request-draft.txt', draftText)}
          >
            Download Redacted Request (.txt)
          </button>
        </div>
      </section>
    </div>
  );
}

export function FeeExemptionPanel({
  routing,
  isBpl,
  setIsBpl,
  hasValidBplProof,
  setHasValidBplProof,
  isDelayedBeyondDeadline,
  setIsDelayedBeyondDeadline,
  pagesA3OrSmaller,
  setPagesA3OrSmaller,
  disksOrCds,
  setDisksOrCds,
  inspectionHours,
  setInspectionHours,
  estimatedPostageInr,
  setEstimatedPostageInr,
  sources,
}) {
  const feeResult = useMemo(
    () =>
      evaluateFeeAndExemption({
        routing,
        isBpl,
        hasValidBplProof,
        isDelayedBeyondDeadline,
        pagesA3OrSmaller,
        disksOrCds,
        inspectionHours,
        estimatedPostageInr,
      }),
    [
      routing,
      isBpl,
      hasValidBplProof,
      isDelayedBeyondDeadline,
      pagesA3OrSmaller,
      disksOrCds,
      inspectionHours,
      estimatedPostageInr,
    ],
  );

  const comparison = useMemo(
    () => compareCentralVsStateRules(routing.effectiveProfile.id, sources),
    [routing.effectiveProfile.id, sources],
  );

  return (
    <div>
      <section className="rti-assist__card" aria-labelledby="fee-heading">
        <h2 id="fee-heading">Application Fee &amp; Exemption Estimator</h2>
        <ProvenanceBar
          source={routing.ruleSource}
          health={routing.ruleHealth}
          jurisdictionName={routing.effectiveProfile.name}
          ruleVersion={routing.effectiveProfile.ruleSet}
        />

        <div className="rti-assist__grid">
          <label className="rti-assist__checkbox" htmlFor="fee-bpl">
            <input
              id="fee-bpl"
              type="checkbox"
              checked={isBpl}
              onChange={(e) => setIsBpl(e.target.checked)}
            />
            <span>Applicant is Below Poverty Line (BPL)</span>
          </label>
          <label className="rti-assist__checkbox" htmlFor="fee-bpl-proof">
            <input
              id="fee-bpl-proof"
              type="checkbox"
              checked={hasValidBplProof}
              disabled={!isBpl}
              onChange={(e) => setHasValidBplProof(e.target.checked)}
            />
            <span>Valid government BPL card/certificate copy attached</span>
          </label>
          <label className="rti-assist__checkbox" htmlFor="fee-delayed">
            <input
              id="fee-delayed"
              type="checkbox"
              checked={isDelayedBeyondDeadline}
              onChange={(e) => setIsDelayedBeyondDeadline(e.target.checked)}
            />
            <span>Statutory reply deadline elapsed (Section 7(6) free info)</span>
          </label>
        </div>

        <div className="rti-assist__grid">
          <div className="rti-assist__field">
            <label htmlFor="fee-pages">Estimated A3/A4 pages (0–5000)</label>
            <input
              id="fee-pages"
              type="number"
              min="0"
              max="5000"
              value={pagesA3OrSmaller}
              onChange={(e) => setPagesA3OrSmaller(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="fee-disks">CDs / Diskettes (0–100)</label>
            <input
              id="fee-disks"
              type="number"
              min="0"
              max="100"
              value={disksOrCds}
              onChange={(e) => setDisksOrCds(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="fee-hours">Record inspection hours (0–200)</label>
            <input
              id="fee-hours"
              type="number"
              min="0"
              max="200"
              value={inspectionHours}
              onChange={(e) => setInspectionHours(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="fee-postage">Reported postal charges in INR (0–10000)</label>
            <input
              id="fee-postage"
              type="number"
              min="0"
              max="10000"
              value={estimatedPostageInr}
              onChange={(e) => setEstimatedPostageInr(e.target.value)}
            />
          </div>
        </div>

        {!feeResult.valid ? (
          <div className="rti-assist__notice rti-assist__notice--error" role="alert">
            <strong>Fix invalid fee inputs:</strong>
            <ul>
              {feeResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div>
            <div className="rti-assist__notice rti-assist__notice--info" role="status" aria-live="polite">
              <strong>Exemption status:</strong> {feeResult.exemptionSummary}
            </div>

            {feeResult.warnings.length > 0 && (
              <div className="rti-assist__notice rti-assist__notice--warn" role="note">
                <ul>
                  {feeResult.warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rti-assist__table-wrap">
              <table className="rti-assist__table">
                <caption className="rti-assist__sr-only">Estimated RTI fee breakdown</caption>
                <thead>
                  <tr>
                    <th scope="col">Fee Component</th>
                    <th scope="col">Amount (INR)</th>
                    <th scope="col">Rule &amp; Verification Note</th>
                  </tr>
                </thead>
                <tbody>
                  {feeResult.breakdown.map((row) => (
                    <tr key={row.label}>
                      <td>{row.label}</td>
                      <td>
                        {row.amountInr === null
                          ? 'Not verified'
                          : `₹${row.amountInr}`}
                      </td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Total estimated payable</th>
                    <td>
                      <strong>
                        {feeResult.totalEstimatedInr === null
                          ? 'Cannot total (contains unverified state values)'
                          : `₹${feeResult.totalEstimatedInr}`}
                      </strong>
                    </td>
                    <td>Confirm final fee &amp; gateway charges on the official portal.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        <h3>Accepted Payment Modes</h3>
        <ul>
          {routing.effectiveProfile.paymentModes.map((mode) => (
            <li key={mode}>{mode}</li>
          ))}
        </ul>
      </section>

      <section className="rti-assist__card" aria-labelledby="compare-heading">
        <h2 id="compare-heading">
          Central vs {comparison.selected.name} Rule Differences
        </h2>
        <div className="rti-assist__table-wrap">
          <table className="rti-assist__table">
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Central (RTI Rules, 2012)</th>
                <th scope="col">{comparison.selected.name}</th>
                <th scope="col">Last Verified &amp; Source</th>
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => {
                const link = safeHttpUrl(row.sourceUrl);
                return (
                  <tr key={row.rule}>
                    <th scope="row">{row.rule}</th>
                    <td>{row.centralValue}</td>
                    <td>{row.selectedValue}</td>
                    <td>
                      {row.lastVerifiedDate}{' '}
                      {link ? (
                        <a href={link} target="_blank" rel="noopener noreferrer">
                          Official source
                        </a>
                      ) : (
                        <span>(no direct URL)</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function TrackingAppealPanel({
  routing,
  filingDate,
  setFilingDate,
  filedViaApio,
  setFiledViaApio,
  isLifeOrLiberty,
  transferDate,
  setTransferDate,
  responseDate,
  setResponseDate,
  outcome,
  setOutcome,
  timelinesResult,
  selectedGroundIds,
  toggleGround,
  appealNotes,
  setAppealNotes,
  checkedAppealIds,
  toggleAppealCheck,
  onDownloadDraft,
}) {
  const milestones = timelinesResult?.milestones || null;
  const draftText = useMemo(
    () =>
      buildFirstAppealDraft({
        routing,
        timelines: milestones,
        selectedGroundIds,
        summaryNotes: appealNotes,
        checkedChecklistIds: checkedAppealIds,
      }),
    [routing, milestones, selectedGroundIds, appealNotes, checkedAppealIds],
  );

  return (
    <div>
      <section className="rti-assist__card" aria-labelledby="tracking-heading">
        <h2 id="tracking-heading">Response Tracking &amp; Statutory Deadlines</h2>
        <p className="rti-assist__muted">
          Manual local tracker — no live portal status is fetched. Reference date:{' '}
          <strong>{GUIDE_META.referenceDate}</strong>.
        </p>

        <div className="rti-assist__grid">
          <div className="rti-assist__field">
            <label htmlFor="trk-filing-date">Filing / Receipt Date (YYYY-MM-DD)</label>
            <input
              id="trk-filing-date"
              type="date"
              value={filingDate}
              onChange={(e) => setFilingDate(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="trk-transfer-date">Section 6(3) Transfer Date (optional)</label>
            <input
              id="trk-transfer-date"
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="trk-response-date">PIO Response / Decision Date (optional)</label>
            <input
              id="trk-response-date"
              type="date"
              value={responseDate}
              onChange={(e) => setResponseDate(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="trk-outcome">Current Tracking Status</label>
            <select
              id="trk-outcome"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
            >
              <option value="pending">Pending PIO response</option>
              <option value="transferred_6_3">Transferred under Section 6(3)</option>
              <option value="info_received">Information received</option>
              <option value="fee_demand_received">Additional fee notice received (Sec 7(3))</option>
              <option value="partial_or_unsatisfactory">Partial / unsatisfactory response</option>
              <option value="rejected">Rejected / exemption claimed</option>
              <option value="no_response_deemed_refusal">No response — deemed refusal (Sec 7(2))</option>
            </select>
          </div>
        </div>

        <label className="rti-assist__checkbox" htmlFor="trk-apio">
          <input
            id="trk-apio"
            type="checkbox"
            checked={filedViaApio}
            onChange={(e) => setFiledViaApio(e.target.checked)}
          />
          <span>Submitted through an Assistant Public Information Officer (APIO) — adds 5 days (Sec 5(2))</span>
        </label>

        {!filingDate ? (
          <EmptyState
            compact
            title="Enter a filing date to calculate deadlines"
            message="Provide the date your RTI application was received by the PIO/APIO to preview non-binding reply and First Appeal windows."
          />
        ) : !timelinesResult.valid ? (
          <div className="rti-assist__notice rti-assist__notice--error" role="alert">
            <strong>Invalid tracking dates:</strong>
            <ul>
              {timelinesResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        ) : (
          <div>
            <div className="rti-assist__table-wrap">
              <table className="rti-assist__table">
                <thead>
                  <tr>
                    <th scope="col">Milestone</th>
                    <th scope="col">Estimated Date</th>
                    <th scope="col">Statutory Basis</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Section 6(3) transfer deadline</td>
                    <td>{milestones.transferDeadline}</td>
                    <td>
                      5 days from receipt
                      {milestones.transferDelayed ? ' [Flag: logged transfer exceeded 5 days]' : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>PIO reply deadline</td>
                    <td><strong>{milestones.replyDeadlineDate}</strong></td>
                    <td>
                      {milestones.replyDeadlineLabel}
                      {isLifeOrLiberty ? ' (Urgent flag active)' : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>First Appeal window ends</td>
                    <td><strong>{milestones.firstAppealDeadlineDate}</strong></td>
                    <td>
                      30 days from {milestones.appealAnchorDate} (Section 19(1))
                      {milestones.needsCondonation
                        ? ` — ~${milestones.daysPastAppealWindow}d past window; include delay condonation reasons.`
                        : ''}
                    </td>
                  </tr>
                  <tr>
                    <td>FAA disposal window (if filed today)</td>
                    <td>{milestones.faaTarget30Date} to {milestones.faaMax45Date}</td>
                    <td>30 days (extendable to 45 days with recorded reasons, Sec 19(6))</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              className={`rti-assist__notice ${milestones.freeInfoEligibleSec7_6 ? 'rti-assist__notice--warn' : 'rti-assist__notice--info'}`}
              role="status"
            >
              <strong>Next step:</strong> {milestones.nextAction}
              <br />
              <span className="rti-assist__muted">{milestones.disclaimer}</span>
            </div>
          </div>
        )}

        <h3>Standard RTI Stages Reference</h3>
        <ol>
          {RESPONSE_TRACKING_STAGES.map((stage) => (
            <li key={stage.id}>
              <strong>{stage.label}</strong> — {stage.section}
            </li>
          ))}
        </ol>
      </section>

      <section className="rti-assist__card" aria-labelledby="appeal-heading">
        <h2 id="appeal-heading">First Appeal Preparation (Section 19(1))</h2>
        <p className="rti-assist__muted">
          Appellate body: <strong>{routing.effectiveProfile.appellateBody}</strong>
        </p>

        <h3>Select Appeal Grounds</h3>
        <ul className="rti-assist__checklist">
          {FIRST_APPEAL_GROUNDS.map((ground) => (
            <li key={ground.id}>
              <label className="rti-assist__checkbox" htmlFor={`gnd-${ground.id}`}>
                <input
                  id={`gnd-${ground.id}`}
                  type="checkbox"
                  checked={selectedGroundIds.includes(ground.id)}
                  onChange={() => toggleGround(ground.id)}
                />
                <span>
                  <strong>{ground.label}</strong>{' '}
                  <span className="rti-assist__muted">[{ground.statutoryRef}] — {ground.tip}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        <div className="rti-assist__field">
          <label htmlFor="appeal-notes">Facts &amp; relief sought (avoid personal IDs)</label>
          <textarea
            id="appeal-notes"
            value={appealNotes}
            onChange={(e) => setAppealNotes(e.target.value)}
            placeholder="Example: Question 2 was unanswered despite no exemption cited. Requesting full certified record free of charge under Section 7(6)."
          />
        </div>

        <h3>First Appeal Evidence Checklist</h3>
        <ul className="rti-assist__checklist">
          {FIRST_APPEAL_CHECKLIST.map((item) => (
            <li key={item.id}>
              <label className="rti-assist__checkbox" htmlFor={`fa-${item.id}`}>
                <input
                  id={`fa-${item.id}`}
                  type="checkbox"
                  checked={checkedAppealIds.includes(item.id)}
                  onChange={() => toggleAppealCheck(item.id)}
                />
                <span>
                  {item.label} {item.required ? '(recommended core item)' : '(if applicable)'}
                </span>
              </label>
            </li>
          ))}
        </ul>

        <h3>Redacted First Appeal Draft Preview</h3>
        <pre className="rti-assist__pre">{draftText}</pre>
        <button
          type="button"
          className="rti-assist__btn rti-assist__btn--primary"
          onClick={() => onDownloadDraft('rti-first-appeal-draft.txt', draftText)}
        >
          Download Redacted First Appeal (.txt)
        </button>
      </section>
    </div>
  );
}

export function SourcesPanel({ sources, onDownloadCsv }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => summarizeSourceHealth(sources), [sources]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sources.filter((src) => {
      const evaluated = evaluateSourceStatus(src);
      if (statusFilter !== 'all' && evaluated.status !== statusFilter) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.jurisdiction.toLowerCase().includes(q) ||
        src.authority.toLowerCase().includes(q) ||
        src.covers.toLowerCase().includes(q)
      );
    });
  }, [sources, statusFilter, query]);

  return (
    <section className="rti-assist__card" aria-labelledby="sources-heading">
      <h2 id="sources-heading">Official Sources &amp; Freshness Audit</h2>
      <div className="rti-assist__stats">
        <div className="rti-assist__stat"><strong>{health.total}</strong>Total</div>
        <div className="rti-assist__stat"><strong>{health.verified}</strong>Verified</div>
        <div className="rti-assist__stat"><strong>{health.stale}</strong>Stale (&gt;180d)</div>
        <div className="rti-assist__stat"><strong>{health.conflicting}</strong>Conflicting</div>
        <div className="rti-assist__stat"><strong>{health.expired}</strong>Expired</div>
        <div className="rti-assist__stat"><strong>{health.unavailable}</strong>Unavailable</div>
      </div>

      <div className="rti-assist__grid">
        <div className="rti-assist__field">
          <label htmlFor="src-filter">Filter by freshness status</label>
          <select
            id="src-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180d)</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable</option>
            <option value="unverified">Unverified</option>
          </select>
        </div>
        <div className="rti-assist__field">
          <label htmlFor="src-search">Search jurisdiction or rule</label>
          <input
            id="src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Gujarat, BPL, Delhi, Karnataka"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching sources"
          message="Try clearing the search query or selecting a different freshness status filter."
          actionLabel="Reset filters"
          onAction={() => {
            setStatusFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="rti-assist__table-wrap">
          <table className="rti-assist__table">
            <thead>
              <tr>
                <th scope="col">Source &amp; Jurisdiction</th>
                <th scope="col">Status</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Coverage &amp; Notes</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((src) => {
                const status = evaluateSourceStatus(src);
                const href = src.sourceUrl ? safeHttpUrl(src.sourceUrl) : '';
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <br />
                      <span className="rti-assist__muted">
                        {src.jurisdiction} · {src.authority}
                      </span>
                      {src.dataKind === 'illustrative_edge_case' && (
                        <>
                          <br />
                          <span className="rti-assist__badge">Illustrative edge case</span>
                        </>
                      )}
                      <br />
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {href}
                        </a>
                      ) : (
                        <span className="rti-assist__muted">No verified URL available</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={status.status} label={status.label} />
                    </td>
                    <td>{src.lastVerifiedDate || 'Unverified'}</td>
                    <td>
                      {src.covers}
                      <br />
                      <span className="rti-assist__muted">{status.reasons.join(' ')}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="rti-assist__btn-group" style={{ marginTop: '1rem' }}>
        <button type="button" className="rti-assist__btn" onClick={onDownloadCsv}>
          Export Source Directory (.csv)
        </button>
      </div>
    </section>
  );
}

export function AdminMaintenancePanel({
  sources,
  auditLog,
  onApplyUpdate,
  onExportAudit,
  onClearAudit,
}) {
  const [sourceId, setSourceId] = useState(sources[0]?.id || '');
  const [action, setAction] = useState('reverify');
  const [reviewDate, setReviewDate] = useState(GUIDE_META.referenceDate);
  const [proposedUrl, setProposedUrl] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [statusBanner, setStatusBanner] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateAdminSourceUpdate({
      sourceId,
      action,
      reviewDate,
      proposedUrl,
      note,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setStatusBanner('');
      return;
    }
    const result = onApplyUpdate({ sourceId, action, reviewDate, proposedUrl, note });
    if (!result.ok) {
      setFormErrors(result.errors);
      setStatusBanner('');
      return;
    }
    setFormErrors([]);
    setNote('');
    setProposedUrl('');
    setStatusBanner(
      `Local preview updated for "${result.auditEntry.title}" (${result.auditEntry.previousState} → ${result.auditEntry.newState}). Export the audit JSON to submit a PR.`,
    );
  };

  return (
    <section className="rti-assist__card" aria-labelledby="admin-heading">
      <h2 id="admin-heading">Administrator Source Maintenance (Local Review Draft)</h2>
      <div className="rti-assist__notice rti-assist__notice--info" role="note">
        Changes applied here update your <strong>local browser preview only</strong> and never alter live
        production records or imply server synchronization. Export the audit JSON to propose a reviewed
        pull request updating <code>catalog.js</code>.
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="rti-assist__grid">
          <div className="rti-assist__field">
            <label htmlFor="adm-source">Official source record</label>
            <select
              id="adm-source"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              {sources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title} ({src.freshnessState})
                </option>
              ))}
            </select>
          </div>
          <div className="rti-assist__field">
            <label htmlFor="adm-action">Maintenance action</label>
            <select
              id="adm-action"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              {ALLOWED_ADMIN_ACTIONS.map((act) => (
                <option key={act} value={act}>
                  {act.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="rti-assist__field">
            <label htmlFor="adm-date">Verification date (YYYY-MM-DD)</label>
            <input
              id="adm-date"
              type="date"
              value={reviewDate}
              onChange={(e) => setReviewDate(e.target.value)}
            />
          </div>
          <div className="rti-assist__field">
            <label htmlFor="adm-url">Official HTTPS .gov.in / .nic.in URL (required for update_url)</label>
            <input
              id="adm-url"
              type="url"
              value={proposedUrl}
              onChange={(e) => setProposedUrl(e.target.value)}
              placeholder="https://rtionline.gov.in/"
            />
          </div>
        </div>

        <div className="rti-assist__field">
          <label htmlFor="adm-note">Verification note (≥12 chars, no personal data)</label>
          <textarea
            id="adm-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe which Gazette notification, portal page, or fee circular was reviewed."
          />
        </div>

        {formErrors.length > 0 && (
          <div className="rti-assist__notice rti-assist__notice--error" role="alert">
            <strong>Cannot apply update:</strong>
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {statusBanner && (
          <div className="rti-assist__notice rti-assist__notice--success" role="status" aria-live="polite">
            {statusBanner}
          </div>
        )}

        <div className="rti-assist__btn-group">
          <button type="submit" className="rti-assist__btn rti-assist__btn--primary">
            Apply Local Preview Update
          </button>
          <button type="button" className="rti-assist__btn" onClick={onExportAudit}>
            Export Audit Log (.json)
          </button>
          <button
            type="button"
            className="rti-assist__btn rti-assist__btn--danger"
            onClick={onClearAudit}
            disabled={auditLog.length === 0}
          >
            Reset Local Preview Updates
          </button>
        </div>
      </form>

      <h3 style={{ marginTop: '1.25rem' }}>Local Maintenance Audit Log ({auditLog.length})</h3>
      {auditLog.length === 0 ? (
        <EmptyState
          compact
          title="No local maintenance updates yet"
          message="Submit a verified source review above to preview the change log before exporting a PR payload."
        />
      ) : (
        <div className="rti-assist__table-wrap">
          <table className="rti-assist__table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Source</th>
                <th scope="col">Transition</th>
                <th scope="col">Redacted Note</th>
              </tr>
            </thead>
            <tbody>
              {auditLog.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.reviewDate}</td>
                  <td>{entry.title}</td>
                  <td>
                    {entry.action} ({entry.previousState} → {entry.newState})
                  </td>
                  <td>{entry.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="rti-assist__card" aria-labelledby="glossary-heading">
      <h2 id="glossary-heading">Plain-Language RTI Glossary</h2>
      <dl>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} style={{ marginBottom: '0.9rem' }}>
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd style={{ margin: '0.2rem 0 0 1rem' }}>{item.meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
