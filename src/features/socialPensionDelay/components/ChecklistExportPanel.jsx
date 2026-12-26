import { useState } from 'react';
import RequirementNote from '../../../components/RequirementNote.jsx';
import { checklistWithRequirements, exportChecklistText, steps, summary } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ChecklistExportPanel({ caseData, activeStep, today, rules, onToggleCheck }) {
  const [exportStatus, setExportStatus] = useState('');
  const [showPreview, setShowPreview] = useState(true);

  const items = checklistWithRequirements(caseData, activeStep, today, rules);
  const completedCount = items.filter((item) => caseData.checks.includes(item.label)).length;
  const percent = items.length ? Math.round((completedCount / items.length) * 100) : 0;

  const briefText = summary(caseData, activeStep, today);
  const checklistText = exportChecklistText(caseData, activeStep, today);

  async function handleCopyBrief() {
    try {
      await navigator.clipboard.writeText(briefText);
      setExportStatus('Follow-up brief copied to clipboard. Review before sharing.');
    } catch {
      setExportStatus('Clipboard unavailable in this browser. Use Download brief (.txt) instead.');
    }
  }

  function handleDownloadJson() {
    const safeExport = {
      exportedOn: today,
      stage: steps[activeStep].title,
      jurisdiction: rules.label,
      provenance: rules.provenanceLabel,
      disclaimer:
        'Resident preparation record only. No application was filed and final decisions remain with the competent public authority.',
      checklist: items.map((item) => ({
        label: item.label,
        requirementType: item.type,
        checked: caseData.checks.includes(item.label),
      })),
      history: caseData.history,
      notes: caseData.notes,
      flaggedSources: caseData.flagged,
      sourceReports: caseData.sourceReports,
    };
    downloadFile(
      `social-pension-case-${activeStep}-${today}.json`,
      JSON.stringify(safeExport, null, 2),
      'application/json;charset=utf-8'
    );
    setExportStatus('Exported structured non-sensitive workspace snapshot (.json).');
  }

  return (
    <SectionCard
      id="spd-checklist-heading"
      kicker="06 · Exportable checklist & enquiry brief"
      title={`Preparation checklist & enquiry draft (${steps[activeStep].title})`}
      badge={<ProvenanceBadge tone="user_log" text={`${completedCount}/${items.length} checked`} />}
    >
      <div className="spd-progress-head">
        <span>
          Checklist progress for <strong>{steps[activeStep].title}</strong>
        </span>
        <strong>
          {completedCount}/{items.length} · {percent}%
        </strong>
      </div>
      <div
        className="spd-progress-track"
        role="progressbar"
        aria-label="Stage checklist completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </div>

      <ul className="spd-checklist" aria-label="Stage preparation checklist">
        {items.map((item) => {
          const checked = caseData.checks.includes(item.label);
          return (
            <li key={item.label} className={`spd-check-item ${checked ? 'is-done' : ''}`}>
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleCheck(item.label)}
                />
                <span className="spd-check-copy">
                  <strong>{item.label}</strong>
                  <RequirementNote requirement={item} />
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="spd-inline-actions spd-export-actions">
        <button type="button" onClick={handleCopyBrief}>
          Copy enquiry brief
        </button>
        <button
          type="button"
          className="spd-btn-secondary"
          onClick={() => {
            downloadFile(`social-pension-enquiry-${activeStep}-${today}.txt`, briefText, 'text/plain;charset=utf-8');
            setExportStatus('Downloaded full enquiry brief (.txt).');
          }}
        >
          Download enquiry (.txt)
        </button>
        <button
          type="button"
          className="spd-btn-secondary"
          onClick={() => {
            downloadFile(`social-pension-checklist-${activeStep}-${today}.txt`, checklistText, 'text/plain;charset=utf-8');
            setExportStatus('Downloaded checklist (.txt).');
          }}
        >
          Download checklist (.txt)
        </button>
        <button type="button" className="spd-btn-secondary" onClick={handleDownloadJson}>
          Export snapshot (.json)
        </button>
        <button
          type="button"
          className="spd-btn-secondary"
          onClick={() => {
            if (typeof window !== 'undefined' && typeof window.print === 'function') {
              window.print();
              setExportStatus('Opened print dialog.');
            }
          }}
        >
          Print summary
        </button>
      </div>

      <p className="spd-muted" role="status" aria-live="polite">
        {exportStatus}
      </p>

      <div className="spd-preview-box">
        <div className="spd-preview-head">
          <h3>Structured enquiry preview</h3>
          <button
            type="button"
            className="spd-btn-link"
            aria-expanded={showPreview}
            onClick={() => setShowPreview((prev) => !prev)}
          >
            {showPreview ? 'Hide preview' : 'Show preview'}
          </button>
        </div>
        {showPreview && <pre className="spd-preview-pre">{briefText}</pre>}
      </div>
    </SectionCard>
  );
}
