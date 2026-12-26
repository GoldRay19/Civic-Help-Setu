import TransitNotices from '../features/transitNotices/TransitNotices';
import { useMemo, useState } from 'react';

function buildPlan(guide, values) {
  return [
    guide.title,
    '',
    ...guide.workflow.fields.map((field) => field.label + ': ' + (values[field.name] || 'Not provided')),
    '',
    'Next steps:',
    ...guide.workflow.nextSteps.map((step, index) => (index + 1) + '. ' + step),
    '',
    'This is a locally prepared note only. It is not submitted to an authority and does not confirm eligibility, service availability or official status.'
  ].join('\n');
}

function isSafeWebUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function NSOC26GuideWorkflow({ guide }) {
  const workflow = guide.workflow;
  const initial = useMemo(() => Object.fromEntries(workflow.fields.map((field) => [field.name, ''])), [workflow]);
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState('');
  const [showPlan, setShowPlan] = useState(false);
  const [qrValue, setQrValue] = useState('');
  const [qrMessage, setQrMessage] = useState('');
  const plan = useMemo(() => buildPlan(guide, values), [guide, values]);

  function prepare(event) {
    event.preventDefault();
    const missing = workflow.fields.filter((field) => field.required && !String(values[field.name] || '').trim());
    if (missing.length) {
      setMessage('Complete the required fields: ' + missing.map((field) => field.label).join(', '));
      setShowPlan(false);
      return;
    }
    setMessage('Preparation plan created locally. Review it before using an official channel.');
    setShowPlan(true);
  }

  function download() {
    const blob = new Blob([plan], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'service-preparation-plan.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function update(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function scanQrImage(event) {
    const file = event.target.files && event.target.files[0];
    setQrValue('');
    if (!file) return;
    if (!('BarcodeDetector' in window)) {
      setQrMessage('QR image decoding is not supported by this browser. Use the issuing authority’s documented verification method instead.');
      return;
    }
    let bitmap;
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      if (!codes.length || !codes[0].rawValue) {
        setQrMessage('No readable QR code was found. Try a sharper crop containing only the code.');
        return;
      }
      setQrValue(codes[0].rawValue);
      setQrMessage('QR content decoded locally. This does not authenticate the certificate; verify the destination with the issuing registrar.');
    } catch {
      setQrMessage('The image could not be decoded. Try another clear QR image or use the authority’s official verification instructions.');
    } finally {
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      event.target.value = '';
    }
  }

  const panel = (
    <section className="ng-panel" aria-labelledby="ng-feature-workflow-title">
      <h2 id="ng-feature-workflow-title">{workflow.heading}</h2>
      <p className="ng-muted">{workflow.description}</p>

      {workflow.qrVerification && (
        <section className="ng-panel" aria-labelledby="ng-qr-check-title">
          <h3 id="ng-qr-check-title">{workflow.qrVerification.heading}</h3>
          <p className="ng-muted">{workflow.qrVerification.description}</p>
          <label>
            Select a cropped QR image
            <input type="file" accept="image/*" onChange={scanQrImage} />
          </label>
          <p className="ng-status" role="status" aria-live="polite">{qrMessage}</p>
          {qrValue && (
            <div className="ng-workflow-result">
              <strong>Decoded QR content</strong>
              <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{qrValue}</pre>
              {isSafeWebUrl(qrValue) && (
                <p><a href={qrValue} target="_blank" rel="noreferrer">Open decoded web address after checking the domain</a></p>
              )}
              <p className="ng-privacy">{workflow.qrVerification.privacyNote}</p>
            </div>
          )}
        </section>
      )}

      <form onSubmit={prepare}>
        <div className="ng-fields">
          {workflow.fields.map((field) => (
            <label key={field.name}>
              {field.label}{field.required ? ' *' : ''}
              {field.type === 'select' ? (
                <select
                  required={Boolean(field.required)}
                  value={values[field.name]}
                  onChange={(event) => update(field.name, event.target.value)}
                >
                  <option value="">Choose an option</option>
                  {field.options.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              ) : field.type === 'textarea' ? (
                <textarea
                  required={Boolean(field.required)}
                  maxLength={600}
                  value={values[field.name]}
                  onChange={(event) => update(field.name, event.target.value)}
                  placeholder={field.placeholder || ''}
                />
              ) : (
                <input
                  type={field.type || 'text'}
                  required={Boolean(field.required)}
                  maxLength={160}
                  value={values[field.name]}
                  onChange={(event) => update(field.name, event.target.value)}
                  placeholder={field.placeholder || ''}
                />
              )}
            </label>
          ))}
        </div>
        <div className="ng-actions">
          <button type="submit">Prepare action plan</button>
          <button
            type="button"
            className="ng-secondary"
            onClick={() => {
              setValues(initial);
              setShowPlan(false);
              setMessage('Form cleared.');
            }}
          >
            Clear
          </button>
        </div>
      </form>
      <p className="ng-status" role="status" aria-live="polite">
        {message || 'Session-only preparation. Do not enter passwords, OTPs, bank credentials or unnecessary personal records.'}
      </p>
      {showPlan && (
        <div className="ng-workflow-result">
          <h3>Prepared action plan</h3>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{plan}</pre>
          <button type="button" onClick={download}>Download plan</button>
        </div>
      )}
      <h3>Official follow-up steps</h3>
      <ol>
        {workflow.nextSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </section>
  );
  if (guide.id === 'urban-slum-rehabilitation-allotment-transit-rent-reference') {
    return <><TransitNotices />{panel}</>;
  }
  return panel;
}
