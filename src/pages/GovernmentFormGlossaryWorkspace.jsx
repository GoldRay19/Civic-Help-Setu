import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import FieldRegistry from '../features/fieldRegistry/FieldRegistry';

const WORKSPACE = {
  "title": "Multilingual Government Form Glossary",
  "subtitle": "Search plain-language explanations of common government form terms, with English and Hindi wording and fictional examples.",
  "category": "Form terminology",
  "fields": [
    "Search term or form field",
    "Preferred explanation language",
    "Service context",
    "Department or form name (optional)",
    "Term as printed on the form",
    "Source or circular checked",
    "Last reviewed date",
    "Question for the issuing office"
  ],
  "steps": [
    "Search for the term or field label exactly as it appears on the government form.",
    "Choose English or Hindi explanations and compare the plain-language meaning with the form's own instructions.",
    "Use fictional examples only; do not enter real identity numbers, application references or private records.",
    "If a term has a formal definition in a scheme rule or circular, open the cited official source and check the current version.",
    "Ask the issuing department for clarification when a field is ambiguous or its meaning depends on the service."
  ],
  "checks": [
    "Form or service context identified",
    "Term searched in plain language",
    "Preferred language selected",
    "Fictional example reviewed",
    "Official definition checked where available",
    "No personal data entered in search",
    "Unclear field marked for clarification",
    "Review date recorded"
  ],
  "scenarios": [
    "A form uses unfamiliar administrative language",
    "A field label has multiple meanings",
    "The Hindi wording differs from an English instruction",
    "A term is defined in a scheme-specific circular"
  ],
  "sources": [
    "https://www.india.gov.in/",
    "https://services.india.gov.in/",
    "https://rajbhasha.gov.in/"
  ],
  "questions": [
    "Is this term formally defined in the applicable scheme rules or circular?",
    "Does the department publish an official bilingual version of the form?",
    "Can the issuing office explain what evidence is expected for this field?"
  ]
};

const GLOSSARY_ENTRIES = [
  { term: 'Applicant', hindi: 'आवेदक', english: 'The person who submits the form or request.', explanation: 'वह व्यक्ति जो फॉर्म या आवेदन जमा करता है।', example: 'A fictional resident named Ravi submits a water connection request.' },
  { term: 'Declaration', hindi: 'घोषणा', english: 'A statement confirming that the information supplied is accurate to the best of the applicant knowledge.', explanation: 'आवेदक का यह कथन कि दी गई जानकारी उसकी जानकारी के अनुसार सही है।', example: 'A form asks the applicant to confirm that the entered details are correct.' },
  { term: 'Enclosure', hindi: 'संलग्नक', english: 'A supporting document submitted along with a form.', explanation: 'फॉर्म के साथ जमा किया जाने वाला सहायक दस्तावेज़।', example: 'A fictional applicant attaches a permitted address record.' },
  { term: 'Self-attested', hindi: 'स्व-प्रमाणित', english: 'A copy on which the person confirms that it matches the original, following authority instructions.', explanation: 'दस्तावेज़ की प्रति पर व्यक्ति स्वयं यह पुष्टि करता है कि यह मूल दस्तावेज़ से मेल खाती है।', example: 'The applicant signs a copy only when official instructions permit self-attestation.' },
  { term: 'Acknowledgement', hindi: 'पावती', english: 'A receipt or reference confirming that an office or portal received a submission.', explanation: 'जमा किए गए आवेदन या अनुरोध को प्राप्त करने की रसीद या संदर्भ।', example: 'A portal displays a fictional receipt reference after submission.' },
  { term: 'Jurisdiction', hindi: 'अधिकार-क्षेत्र', english: 'The area or subject for which an office or authority is responsible.', explanation: 'वह क्षेत्र या विषय जिसके लिए कोई कार्यालय या प्राधिकरण जिम्मेदार है।', example: 'A municipal office handles requests only within its notified area.' },
  { term: 'Eligibility', hindi: 'पात्रता', english: 'The conditions a person or application must meet under the applicable scheme or rule.', explanation: 'लागू योजना या नियम के अनुसार पूरी की जाने वाली शर्तें।', example: 'A scheme notice lists age and residence conditions.' },
  { term: 'Grievance', hindi: 'शिकायत', english: 'A concern submitted to an authority asking it to review a service problem.', explanation: 'सेवा से जुड़ी समस्या की समीक्षा के लिए प्राधिकरण को दी गई शिकायत।', example: 'A resident reports that a certificate request has no status update.' }
];

const EMPTY_FORM = Object.freeze(
  Object.fromEntries(WORKSPACE.fields.map((field) => [field, '']))
);

const PRIVACY_NOTICE =
  'Do not enter Aadhaar numbers, OTPs, passwords, bank credentials, full account numbers, or copies of identity documents.';

function cleanText(value) {
  return String(value ?? '').replace(/[<>]/g, '').trim();
}

function isValidDate(value) {
  if (!value) return true;
  const parsed = new Date(value + 'T00:00:00');
  return !Number.isNaN(parsed.getTime());
}

function safeFileName(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function createLocalDate() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function buildExport(form, checked, notes, timeline) {
  const lines = [
    WORKSPACE.title,
    '='.repeat(WORKSPACE.title.length),
    '',
    'Prepared on: ' + createLocalDate(),
    'Category: ' + WORKSPACE.category,
    '',
    'DETAILS',
    ...WORKSPACE.fields.map((field) => field + ': ' + (form[field] || 'Not provided')),
    '',
    'CHECKLIST',
    ...WORKSPACE.checks.map((item, index) =>
      (checked[index] ? '[x] ' : '[ ] ') + item
    ),
    '',
    'FOLLOW-UP LOG',
    ...timeline.map((entry) => entry.date + ' — ' + entry.text),
    '',
    'PRIVATE NOTES',
    notes || 'None',
    '',
    'This preparation document is not an official application, approval, or status confirmation.',
    PRIVACY_NOTICE
  ];
  return lines.join('\n');
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div className="civic-section-heading">
      {eyebrow ? <span className="civic-eyebrow">{eyebrow}</span> : null}
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </div>
  );
}

function ProgressBar({ value, label }) {
  return (
    <div className="civic-progress-wrap">
      <div className="civic-progress-copy">
        <span>{label}</span>
        <strong>{value}%</strong>
      </div>
      <div
        className="civic-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin="0"
        aria-valuemax="100"
        aria-valuenow={value}
      >
        <span style={{ width: value + '%' }} />
      </div>
    </div>
  );
}

function ChecklistItem({ item, index, checked, onToggle }) {
  return (
    <label className={checked ? 'civic-check is-complete' : 'civic-check'}>
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(index)}
      />
      <span className="civic-check-mark" aria-hidden="true">
        {checked ? '✓' : ''}
      </span>
      <span className="civic-check-copy">
        <strong>{item}</strong>
        <small>{checked ? 'Marked as complete' : 'Select when you have verified this item'}</small>
      </span>
    </label>
  );
}

function StepCard({ step, index }) {
  return (
    <article className="civic-step-card">
      <span className="civic-step-index">{String(index + 1).padStart(2, '0')}</span>
      <div>
        <h3>{step}</h3>
        <p>
          Confirm the current requirement with the responsible authority before
          moving to the next stage. Keep the acknowledgement for this step.
        </p>
      </div>
    </article>
  );
}

function FieldControl({ field, value, onChange, index }) {
  const isDate = /date|due|appointment|follow-up/i.test(field);
  const isLong = /requested|impact|reason|status|authority|provider|organisation|institution|category|type/i.test(field);
  const inputId = 'civic-field-' + index;
  return (
    <label className="civic-field" htmlFor={inputId}>
      <span>{field}</span>
      {isLong ? (
        <textarea
          id={inputId}
          rows="2"
          value={value}
          maxLength="240"
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={'Enter ' + field.toLowerCase()}
        />
      ) : (
        <input
          id={inputId}
          type={isDate ? 'date' : 'text'}
          value={value}
          maxLength="120"
          onChange={(event) => onChange(field, event.target.value)}
          placeholder={'Enter ' + field.toLowerCase()}
        />
      )}
    </label>
  );
}

function SourceLink({ url, index }) {
  let host;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    host = 'Official source';
  }
  return (
    <li className="civic-source-item">
      <span className="civic-source-index">{index + 1}</span>
      <div>
        <a href={url} target="_blank" rel="noreferrer noopener">
          {host}
        </a>
        <p>Use this as a starting point and confirm the current department or service page.</p>
      </div>
    </li>
  );
}

function downloadDocument(filename, content) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function validateForm(form) {
  const errors = {};
  WORKSPACE.fields.forEach((field) => {
    const value = form[field] || '';
    if (value.length > 240) errors[field] = 'Keep this entry under 240 characters.';
    if (/date|due|appointment|follow-up/i.test(field) && !isValidDate(value)) {
      errors[field] = 'Enter a valid calendar date.';
    }
  });
  return errors;
}

function buildFollowUpMessage(form) {
  const selected = WORKSPACE.fields
    .filter((field) => form[field])
    .map((field) => field + ': ' + form[field]);
  return [
    'Subject: Request for information about ' + WORKSPACE.category.toLowerCase(),
    '',
    'Hello,',
    '',
    'I am seeking an update about the following matter.',
    ...selected,
    '',
    'Please confirm the applicable procedure, any missing requirement, and the expected next step.',
    'Kindly provide an acknowledgement or reference for this enquiry.',
    '',
    'Thank you.'
  ].join('\n');
}

function createTimelineEntry(text) {
  return {
    id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    date: createLocalDate(),
    text
  };
}

function WorkspaceStyles() {
  return (
    <style>{`
      .civic-workspace{--cw-border:var(--border-main,#d9e1e8);--cw-muted:var(--text-secondary,#596777);--cw-card:var(--surface-card,#fff);max-width:1120px;margin:0 auto;padding:clamp(16px,3vw,34px);color:var(--text-primary,#172033);line-height:1.55}
      .civic-workspace *{box-sizing:border-box}
      .civic-workspace button,.civic-workspace input,.civic-workspace textarea{font:inherit}
      .civic-hero{padding:clamp(22px,4vw,38px);border:1px solid var(--cw-border);border-radius:20px;background:var(--surface-elevated,#eff5f8);margin:12px 0 20px}
      .civic-hero h1{font-size:clamp(1.65rem,4vw,2.5rem);line-height:1.15;max-width:820px;margin:10px 0}
      .civic-hero p{max-width:760px;color:var(--cw-muted);margin:8px 0}
      .civic-eyebrow{font-size:.76rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-main,#17658c)}
      .civic-section-heading{margin-bottom:16px}
      .civic-section-heading h2{font-size:1.25rem;margin:4px 0}
      .civic-section-heading p{margin:4px 0;color:var(--cw-muted);font-size:.94rem}
      .civic-panel{padding:clamp(16px,2.5vw,24px);margin:16px 0;background:var(--cw-card);border:1px solid var(--cw-border);border-radius:15px}
      .civic-notice{padding:14px 16px;border-left:4px solid #c18a2b;background:var(--surface-muted,#f4f5f6);border-radius:9px;margin:18px 0}
      .civic-notice p{margin:4px 0}
      .civic-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}
      .civic-field{display:grid;gap:6px;font-size:.9rem;font-weight:700}
      .civic-field input,.civic-field textarea,.civic-notes textarea,.civic-timeline-input{width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--cw-border);border-radius:9px;background:var(--cw-card);color:inherit}
      .civic-field textarea,.civic-notes textarea{resize:vertical;min-height:78px}
      .civic-field input:focus,.civic-field textarea:focus,.civic-notes textarea:focus{outline:3px solid color-mix(in srgb,var(--accent-main,#17658c) 25%,transparent);outline-offset:1px}
      .civic-error{color:#b42318;font-size:.82rem;font-weight:600}
      .civic-progress-wrap{margin:14px 0}
      .civic-progress-copy{display:flex;justify-content:space-between;gap:12px;font-size:.9rem;margin-bottom:7px}
      .civic-progress-track{height:10px;border-radius:99px;background:var(--surface-muted,#e8edf1);overflow:hidden}
      .civic-progress-track span{display:block;height:100%;border-radius:99px;background:var(--accent-main,#17658c);transition:width .2s ease}
      .civic-check-list{display:grid;gap:9px}
      .civic-check{display:flex;align-items:flex-start;gap:11px;padding:12px;border:1px solid var(--cw-border);border-radius:10px;cursor:pointer}
      .civic-check input{position:absolute;opacity:0;width:1px;height:1px}
      .civic-check-mark{width:22px;height:22px;flex:none;border:2px solid var(--cw-muted);border-radius:6px;display:grid;place-items:center;font-weight:900}
      .civic-check input:focus-visible+.civic-check-mark{outline:3px solid #d89a27;outline-offset:3px}
      .civic-check.is-complete .civic-check-mark{background:var(--accent-main,#17658c);border-color:var(--accent-main,#17658c);color:#fff}
      .civic-check-copy{display:grid;gap:2px}
      .civic-check-copy small{font-size:.82rem;color:var(--cw-muted)}
      .civic-step-list{display:grid;gap:12px}
      .civic-step-card{display:grid;grid-template-columns:44px 1fr;gap:13px;padding:13px;border:1px solid var(--cw-border);border-radius:11px}
      .civic-step-index{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--surface-muted,#e8edf1);font-weight:800}
      .civic-step-card h3{font-size:1rem;margin:0 0 4px}
      .civic-step-card p{margin:0;color:var(--cw-muted);font-size:.9rem}
      .civic-scenario-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
      .civic-scenario{padding:14px;border:1px solid var(--cw-border);border-radius:10px}
      .civic-scenario h3{font-size:.98rem;margin:0 0 6px}
      .civic-scenario p{font-size:.88rem;color:var(--cw-muted);margin:0}
      .civic-source-list{list-style:none;padding:0;margin:0;display:grid;gap:10px}
      .civic-source-item{display:flex;gap:12px;padding:12px;border:1px solid var(--cw-border);border-radius:10px}
      .civic-source-index{width:28px;height:28px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--surface-muted,#e8edf1);font-weight:800}
      .civic-source-item a{font-weight:750;color:var(--link,#17658c);overflow-wrap:anywhere}
      .civic-source-item p{font-size:.84rem;color:var(--cw-muted);margin:3px 0}
      .civic-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
      .civic-button{min-height:44px;padding:10px 15px;border:1px solid var(--accent-main,#17658c);border-radius:9px;background:var(--accent-main,#17658c);color:#fff;font-weight:750;cursor:pointer}
      .civic-button.secondary{background:transparent;color:var(--text-primary,#172033)}
      .civic-button:disabled{opacity:.5;cursor:not-allowed}
      .civic-notes{display:grid;gap:7px;font-weight:700;font-size:.9rem}
      .civic-notes textarea{min-height:112px}
      .civic-timeline{display:grid;gap:10px}
      .civic-timeline-entry{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:11px;border:1px solid var(--cw-border);border-radius:9px}
      .civic-timeline-entry p{margin:2px 0}
      .civic-timeline-entry small{color:var(--cw-muted)}
      .civic-empty{padding:18px;text-align:center;color:var(--cw-muted);border:1px dashed var(--cw-border);border-radius:10px}
      .civic-status{min-height:24px;color:var(--cw-muted);font-size:.88rem}
      .civic-footer-note{font-size:.83rem;color:var(--cw-muted);margin-top:14px}
      .civic-tabs{display:flex;gap:9px;flex-wrap:wrap;margin:14px 0}.civic-summary-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:14px}.civic-summary-grid>div{display:grid;gap:3px;padding:12px;border:1px solid var(--cw-border);border-radius:10px}.civic-summary-grid strong{font-size:1.4rem}.civic-summary-grid span{font-size:.82rem;color:var(--cw-muted)}.civic-message-preview{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;border:1px solid var(--cw-border);border-radius:9px;background:var(--surface-muted,#f4f6f8);font: .88rem/1.5 ui-monospace,monospace}.civic-question-list{padding-left:22px}.civic-question-list li{margin:9px 0}.civic-timeline-controls{display:grid;gap:8px;margin-bottom:14px}.civic-workspace a:focus-visible,.civic-workspace button:focus-visible{outline:3px solid #d89a27;outline-offset:3px}
      @media(max-width:680px){.civic-grid,.civic-scenario-grid{grid-template-columns:1fr}.civic-summary-grid{grid-template-columns:1fr}.civic-hero{padding:20px}.civic-panel{padding:15px}.civic-actions{display:grid}.civic-button{width:100%}}
      @media print{.civic-workspace{max-width:none;padding:0}.civic-actions,.civic-no-print,.civic-back-link{display:none!important}.civic-panel,.civic-hero{break-inside:avoid;box-shadow:none}}
    `}</style>
  );
}

export default function GovernmentFormGlossaryWorkspace() {
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM }));
  const [checked, setChecked] = useState({});
  const [notes, setNotes] = useState('');
  const [timelineText, setTimelineText] = useState('');
  const [timeline, setTimeline] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [status, setStatus] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [glossaryLanguage, setGlossaryLanguage] = useState('All');

  const visibleGlossary = useMemo(() => {
    const query = glossaryQuery.trim().toLocaleLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      const matchesQuery = !query || [entry.term, entry.hindi, entry.english, entry.explanation].some((value) => value.toLocaleLowerCase().includes(query));
      const matchesLanguage = glossaryLanguage === 'All' || (glossaryLanguage === 'English' ? Boolean(entry.english) : Boolean(entry.hindi && entry.explanation));
      return matchesQuery && matchesLanguage;
    });
  }, [glossaryQuery, glossaryLanguage]);

  const errors = useMemo(() => validateForm(form), [form]);
  const completedCount = WORKSPACE.checks.filter((_, index) => checked[index]).length;
  const progress = Math.round((completedCount / WORKSPACE.checks.length) * 100);
  const populatedCount = WORKSPACE.fields.filter((field) => cleanText(form[field])).length;
  const messageDraft = useMemo(() => buildFollowUpMessage(form), [form]);
  const exportText = useMemo(
    () => buildExport(form, checked, notes, timeline),
    [form, checked, notes, timeline]
  );

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setStatus('');
  }

  function toggleChecklist(index) {
    setChecked((current) => ({ ...current, [index]: !current[index] }));
  }

  function addTimelineEntry() {
    const text = cleanText(timelineText);
    if (!text) {
      setStatus('Write a short follow-up note before adding it.');
      return;
    }
    if (text.length > 180) {
      setStatus('Keep each follow-up note under 180 characters.');
      return;
    }
    setTimeline((current) => [createTimelineEntry(text), ...current]);
    setTimelineText('');
    setStatus('Follow-up entry added to this page session.');
  }

  function removeTimelineEntry(id) {
    setTimeline((current) => current.filter((entry) => entry.id !== id));
    setStatus('Follow-up entry removed.');
  }

  function resetWorkspace() {
    setForm({ ...EMPTY_FORM });
    setChecked({});
    setNotes('');
    setTimeline([]);
    setTimelineText('');
    setShowErrors(false);
    setStatus('Workspace cleared from this page session.');
  }

  function copyText(value, successMessage) {
    if (!navigator.clipboard?.writeText) {
      setStatus('Clipboard access is unavailable. Use the download or print option.');
      return;
    }
    navigator.clipboard.writeText(value)
      .then(() => setStatus(successMessage))
      .catch(() => setStatus('Copy failed. Use the download option instead.'));
  }

  function handleSaveDraft() {
    setShowErrors(true);
    if (Object.keys(errors).length) {
      setStatus('Review the highlighted fields before preparing the draft.');
      return;
    }
    copyText(messageDraft, 'Follow-up draft copied. Review it before sending.');
  }

  function handleDownload() {
    downloadDocument(safeFileName(WORKSPACE.title) + '-notes.txt', exportText);
    setStatus('A local text file has been prepared.');
  }

  function handlePrint() {
    window.print();
  }

  function handleTabChange(tab) {
    setActiveTab(tab);
    setStatus('');
  }

  function getScenarioAdvice(scenario) {
    return 'For ' + scenario.toLowerCase() + ', confirm the exact requirement with the responsible authority. Record the response, date and acknowledgement, and avoid relying on an unverified third-party claim.';
  }

  function handleScenarioCopy(scenario) {
    copyText(
      'Question to ask about: ' + scenario + '\n' + getScenarioAdvice(scenario),
      'Suggested question copied.'
    );
  }

  return (
    <main className="civic-workspace">
      <WorkspaceStyles />
      <div className="civic-back-link civic-no-print">
        <Link to="/services">← Return to services</Link>
      </div>

      <header className="civic-hero">
        <span className="civic-eyebrow">{WORKSPACE.category} · Citizen workspace</span>
        <h1>{WORKSPACE.title}</h1>
        <p>{WORKSPACE.subtitle}</p>
        <p>
          Organise the information you need, confirm the current process with
          the responsible public authority, and keep a private record of follow-up.
        </p>
      </header>
      <FieldRegistry />

      <aside className="civic-notice" role="note">
        <strong>Privacy and accuracy reminder</strong>
        <p>{PRIVACY_NOTICE}</p>
        <p>
          This workspace does not submit an application, contact an authority,
          verify a live claim, or guarantee eligibility, payment or service availability.
          Requirements can vary by State, provider and date.
        </p>
      </aside>

      <nav className="civic-tabs civic-no-print" aria-label="Workspace sections">
        {[
          ['overview', 'Overview'],
          ['details', 'Details'],
          ['checklist', 'Checklist'],
          ['followup', 'Follow-up']
        ].map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            className={activeTab === tab ? 'civic-button' : 'civic-button secondary'}
            aria-pressed={activeTab === tab}
            onClick={() => handleTabChange(tab)}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="civic-panel">
        <div className="civic-section-heading">
          <span className="civic-eyebrow">Your progress</span>
          <h2>Preparation status</h2>
          <p>Progress is calculated from the checklist items you mark complete.</p>
        </div>
        <ProgressBar value={progress} label="Checklist completion" />
        <div className="civic-summary-grid">
          <div><strong>{completedCount}</strong><span>Checklist items complete</span></div>
          <div><strong>{WORKSPACE.checks.length - completedCount}</strong><span>Items remaining</span></div>
          <div><strong>{populatedCount}</strong><span>Details entered</span></div>
        </div>
      </section>

      {(activeTab === 'overview' || activeTab === 'details') && (
        <section className="civic-panel">
          <SectionHeading
            eyebrow="Step one"
            title="Record the non-sensitive details"
            description="Only enter information needed to plan your enquiry. Keep identity and account numbers outside this workspace."
          />
          <div className="civic-grid">
            {WORKSPACE.fields.map((field, index) => (
              <div key={field}>
                <FieldControl
                  field={field}
                  index={index}
                  value={form[field]}
                  onChange={updateField}
                />
                {showErrors && errors[field] ? (
                  <span className="civic-error" role="alert">{errors[field]}</span>
                ) : null}
              </div>
            ))}
          </div>
          <div className="civic-actions civic-no-print">
            <button type="button" className="civic-button" onClick={handleSaveDraft}>
              Prepare follow-up message
            </button>
            <button type="button" className="civic-button secondary" onClick={() => copyText(exportText, 'Workspace summary copied.')}>
              Copy summary
            </button>
          </div>
        </section>
      )}

      {(activeTab === 'overview' || activeTab === 'checklist') && (
        <section className="civic-panel">
          <SectionHeading
            eyebrow="Step two"
            title="Action checklist"
            description="Tick an item only after checking it with a current, reliable source or the responsible office."
          />
          <div className="civic-check-list">
            {WORKSPACE.checks.map((item, index) => (
              <ChecklistItem
                key={item}
                item={item}
                index={index}
                checked={Boolean(checked[index])}
                onToggle={toggleChecklist}
              />
            ))}
          </div>
          <ProgressBar value={progress} label="Completed actions" />
        </section>
      )}

      {activeTab === 'overview' && (
        <section className="civic-panel">
          <SectionHeading
            eyebrow="Service journey"
            title="Recommended sequence"
            description="The sequence is a preparation framework. Follow the current instructions published by the authority for your jurisdiction."
          />
          <div className="civic-step-list">
            {WORKSPACE.steps.map((step, index) => (
              <StepCard key={step} step={step} index={index} />
            ))}
          </div>
        </section>
      )}

      {activeTab === 'overview' && (
        <section className="civic-panel">
          <SectionHeading eyebrow="Plain-language library" title="Search common form terms" description="English and Hindi explanations with fictional examples. Meanings can vary by department, scheme and form." />
          <div className="civic-grid">
            <label>Search a term or field<input value={glossaryQuery} onChange={(event) => setGlossaryQuery(event.target.value)} placeholder="Try acknowledgement or पावती" /></label>
            <label>Explanation language<select value={glossaryLanguage} onChange={(event) => setGlossaryLanguage(event.target.value)}><option>All</option><option>English</option><option>Hindi</option></select></label>
          </div>
          <div className="civic-scenario-grid" aria-live="polite">
            {visibleGlossary.length ? visibleGlossary.map((entry) => (
              <article className="civic-scenario" key={entry.term}>
                <h3>{entry.term} · {entry.hindi}</h3>
                {glossaryLanguage !== 'Hindi' && <p>{entry.english}</p>}
                {glossaryLanguage !== 'English' && <p lang="hi">{entry.explanation}</p>}
                <small>Fictional example: {entry.example}</small>
              </article>
            )) : <div className="civic-empty">No matching glossary entry. Check the spelling or ask the issuing department for its official definition.</div>}
          </div>
        </section>
      )}

      {activeTab === 'overview' && (
        <section className="civic-panel">
          <SectionHeading
            eyebrow="Common situations"
            title="Choose the situation closest to yours"
            description="Use these prompts to prepare a specific question; they are not a decision about your eligibility or outcome."
          />
          <div className="civic-scenario-grid">
            {WORKSPACE.scenarios.map((scenario) => (
              <article className="civic-scenario" key={scenario}>
                <h3>{scenario}</h3>
                <p>{getScenarioAdvice(scenario)}</p>
                <button
                  type="button"
                  className="civic-button secondary"
                  onClick={() => handleScenarioCopy(scenario)}
                >
                  Copy question prompt
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'overview' && (
        <section className="civic-panel">
          <SectionHeading
            eyebrow="Official information"
            title="Start with authoritative sources"
            description="These links help locate government information. Confirm the exact scheme, department and local process before acting."
          />
          <ul className="civic-source-list">
            {WORKSPACE.sources.map((url, index) => (
              <SourceLink key={url} url={url} index={index} />
            ))}
          </ul>
        </section>
      )}

      {activeTab === 'followup' && (
        <>
          <section className="civic-panel">
            <SectionHeading
              eyebrow="Follow-up record"
              title="Keep a dated activity log"
              description="Record enquiry dates and non-sensitive responses. Do not store confidential reference numbers here."
            />
            <div className="civic-timeline-controls">
              <label htmlFor="civic-timeline-entry">New follow-up note</label>
              <textarea
                id="civic-timeline-entry"
                className="civic-timeline-input"
                rows="3"
                maxLength="180"
                value={timelineText}
                onChange={(event) => setTimelineText(event.target.value)}
                placeholder="Example: Called the published helpdesk; asked which form applies."
              />
              <div className="civic-actions civic-no-print">
                <button type="button" className="civic-button" onClick={addTimelineEntry}>
                  Add follow-up
                </button>
              </div>
            </div>
            <div className="civic-timeline" aria-live="polite">
              {timeline.length ? timeline.map((entry) => (
                <article className="civic-timeline-entry" key={entry.id}>
                  <div>
                    <small>{entry.date}</small>
                    <p>{entry.text}</p>
                  </div>
                  <button
                    type="button"
                    className="civic-button secondary civic-no-print"
                    onClick={() => removeTimelineEntry(entry.id)}
                    aria-label="Remove follow-up entry"
                  >
                    Remove
                  </button>
                </article>
              )) : (
                <div className="civic-empty">No follow-up entries yet. Add the date and a short summary after contacting the authority.</div>
              )}
            </div>
          </section>

          <section className="civic-panel">
            <SectionHeading
              eyebrow="Message preparation"
              title="Review a neutral enquiry draft"
              description="The draft includes only fields you entered. Remove anything unnecessary before sending."
            />
            <pre className="civic-message-preview">{messageDraft}</pre>
            <div className="civic-actions civic-no-print">
              <button type="button" className="civic-button" onClick={() => copyText(messageDraft, 'Enquiry draft copied.')}>
                Copy enquiry draft
              </button>
              <button type="button" className="civic-button secondary" onClick={handleDownload}>
                Download workspace notes
              </button>
              <button type="button" className="civic-button secondary" onClick={handlePrint}>
                Print workspace
              </button>
            </div>
          </section>
        </>
      )}

      <section className="civic-panel">
        <SectionHeading
          eyebrow="Before you submit"
          title="Questions to confirm with the authority"
          description="Ask the office to confirm the current rule and provide a written acknowledgement."
        />
        <ol className="civic-question-list">
          {WORKSPACE.questions.map((question) => <li key={question}>{question}</li>)}
        </ol>
      </section>

      <section className="civic-panel civic-final-actions">
        <SectionHeading
          eyebrow="Finish"
          title="Export or clear your preparation"
          description="This page does not save your entries to a server. Download only to a device you control."
        />
        <label className="civic-notes">
          Private notes (non-sensitive only)
          <textarea
            value={notes}
            maxLength="1000"
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Record questions, office responses or a reminder for yourself."
          />
        </label>
        <div className="civic-actions civic-no-print">
          <button type="button" className="civic-button" onClick={handleDownload}>
            Download preparation notes
          </button>
          <button type="button" className="civic-button secondary" onClick={handlePrint}>
            Print
          </button>
          <button type="button" className="civic-button secondary" onClick={resetWorkspace}>
            Clear this workspace
          </button>
        </div>
        <p className="civic-status" role="status" aria-live="polite">{status}</p>
        <p className="civic-footer-note">
          Information can change. Always confirm forms, fees, deadlines, eligibility,
          office jurisdiction and available facilities through the official authority.
        </p>
      </section>
    </main>
  );
}
