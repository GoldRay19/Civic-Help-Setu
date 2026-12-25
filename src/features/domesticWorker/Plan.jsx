import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { actions, citation, reasons, today, validDate } from './catalog';
import {
  blankDraft,
  CASE_EVENT_TYPES,
  CHECKLIST_ITEMS,
  EVIDENCE_ITEMS,
  buildPlanSummary,
  restorePlanDraft,
} from './planModel';
import { planListMessage, planMessage } from './planMessages';
import { sourceFreshness, wageSourcesForState } from './wageNotifications';

async function privateImage(file) {
  if (
    !file ||
    file.type !== 'image/png' ||
    !file.name.toLowerCase().endsWith('.png') ||
    file.size > 2000000 ||
    file.size < 33
  )
    throw Error();
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  if (
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(4) !== 0x0d0a1a0a ||
    header.getUint32(12) !== 0x49484452 ||
    header.getUint32(16) > 3000 ||
    header.getUint32(20) > 3000
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    return canvas.toDataURL('image/png');
  } finally {
    bitmap.close();
  }
}

function save(content, name, type) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const initialEvent = () => ({
  type: CASE_EVENT_TYPES[0],
  date: today(),
  authority: '',
  reference: '',
  note: '',
});

export default function Plan({ row, close, auth: providedAuth }) {
  const language = useContext(LanguageContext)?.language || 'en';
  const contextAuth = useOptionalAuth();
  const auth = providedAuth ?? contextAuth;
  const message = (key) => planMessage(language, key);
  const [draft, setDraft] = useState(() => blankDraft(row.area));
  const [confirmed, setConfirmed] = useState(false);
  const [event, setEvent] = useState(initialEvent);
  const [image, setImage] = useState('');
  const [notice, setNotice] = useState('');
  const [sourceReviews, setSourceReviews] = useState({});
  const [reviewInfo, setReviewInfo] = useState('Open a source correction section to load review status.');
  const [reviewTick, setReviewTick] = useState(0);
  const [reviewLoaded, setReviewLoaded] = useState(false);
  const [reviewNotice, setReviewNotice] = useState('');
  const heading = useRef(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const selectedSources = useMemo(() => wageSourcesForState(draft.area), [draft.area]);
  const reviewTargets = selectedSources;
  const summary = useMemo(
    () => buildPlanSummary(draft, row, selectedSources),
    [draft, row, selectedSources],
  );
  const reviewed = confirmed;

  useEffect(() => {
    if (!reviewTick || reviewTargets.length === 0) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;
    async function loadReviews() {
      try {
        const response = await fetch('/api/domestic-worker-support', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!active) return;
        const safe = Object.fromEntries(
          reviewTargets
            .filter((target) =>
              Number.isSafeInteger(data?.[target.id]?.revision) &&
              ['approved', 'pending', 'revise', 'rejected', 'retired'].includes(data[target.id].state),
            )
            .map((target) => [target.id, data[target.id]]),
        );
        setSourceReviews(safe);
        setReviewLoaded(true);
        setReviewInfo(
          Object.keys(safe).length === reviewTargets.length
            ? 'Source review status loaded.'
            : 'Partial source review status. Confirm missing details with the issuing authority.',
        );
      } catch {
        if (active) {
          setSourceReviews({});
          setReviewLoaded(true);
          setReviewInfo(navigator.onLine ? 'Review service unavailable. Sources remain linked.' : 'Offline. Sources remain linked.');
        }
      } finally {
        clearTimeout(timer);
      }
    }
    void loadReviews();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [reviewTargets, reviewTick]);

  function update(change) {
    setDraft((current) => ({ ...current, ...change }));
    setConfirmed(false);
    setNotice('');
  }

  async function restore(file) {
    try {
      if (
        !file ||
        !file.name.endsWith('.json') ||
        file.type !== 'application/json' ||
        file.size > 32000
      )
        throw Error();
      const data = JSON.parse(await file.text());
      const restored = restorePlanDraft(data, row.id, row.area);
      setDraft(restored);
      setConfirmed(false);
      setEvent(initialEvent());
      setImage('');
      setNotice(message('restored'));
    } catch {
      setNotice(message('restoreError'));
    }
  }

  function addEvent(submission) {
    submission.preventDefault();
    const cleanEvent = {
      type: event.type,
      date: event.date,
      authority: event.authority.trim(),
      reference: event.reference.trim(),
      note: event.note.trim(),
    };
    if (
      !CASE_EVENT_TYPES.includes(cleanEvent.type) ||
      !validDate(cleanEvent.date) ||
      cleanEvent.date > today() ||
      cleanEvent.authority.length > 100 ||
      cleanEvent.reference.length > 80 ||
      cleanEvent.note.length > 500
    ) {
      setNotice(message('eventError'));
      return;
    }
    update({ events: [...draft.events, cleanEvent] });
    setEvent(initialEvent());
  }

  function removeEvent(index) {
    update({ events: draft.events.filter((_, eventIndex) => eventIndex !== index) });
  }

  function reset() {
    setDraft(blankDraft(row.area));
    setEvent(initialEvent());
    setImage('');
    setConfirmed(false);
    setNotice('');
  }

  function sourceStatus(source) {
    const freshness = sourceFreshness(source, today());
    if (freshness === 'stale') return message('stale');
    if (freshness === 'unverified') return message('unverified');
    return message('checked');
  }

  async function submitSourceReview(submission, target) {
    submission.preventDefault();
    const form = new FormData(submission.currentTarget);
    const action = String(form.get('action') || 'report');
    const entry = sourceReviews[target.id];
    if (!entry) {
      setReviewNotice('Review status unavailable. Refresh before sending a correction.');
      return;
    }
    const headers = { 'Content-Type': 'application/json' };
    try {
      if (action !== 'report') headers.Authorization = 'Bearer ' + (await auth.getSessionToken());
      const response = await fetch('/api/domestic-worker-support', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          id: target.id,
          revision: entry.revision,
          action,
          reason: form.get('reason'),
        }),
      });
      if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) {
        setReviewNotice(response.status === 429 ? 'Too many requests. Try later.' : 'Review not confirmed. Refresh and try again.');
        return;
      }
      setReviewNotice(action === 'report' ? 'Correction request recorded. No wage complaint filed.' : 'Review decision recorded in the audit history.');
      setReviewLoaded(false);
      setReviewTick((value) => value + 1);
    } catch {
      setReviewNotice('Network unavailable. The correction request was not confirmed.');
    }
  }

  return (
    <section aria-labelledby="dw-plan-heading" className="dw-plan" data-reviewed={reviewed}>
      <h2 id="dw-plan-heading" ref={heading} tabIndex={-1}>
        Private plan · {message('title')} · {row.title}
      </h2>
      <p>{message('privacy')}</p>
      <p>{message('localOnly')}</p>
      <p>{message('advisory')}</p>

      <label>
        {message('restore')}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const input = e.target;
            void restore(input.files?.[0]);
            input.value = '';
          }}
        />
      </label>

      <label>
        {message('area')}
        <select
          value={draft.area}
          onChange={(e) => update({ area: e.target.value, district: '' })}
        >
          <option value="IN">India · other or unsure</option>
          <option value="DL">Delhi</option>
          <option value="MH">Maharashtra</option>
        </select>
      </label>
      <label>
        {message('district')}
        <input
          type="text"
          maxLength={80}
          autoComplete="off"
          value={draft.district}
          aria-describedby="dw-plan-district-hint"
          onChange={(e) => update({ district: e.target.value })}
        />
      </label>
      <p id="dw-plan-district-hint">{message('districtHint')}</p>

      <label>
        {message('date')}
        <input
          type="date"
          max={today()}
          value={draft.date}
          onChange={(e) => update({ date: e.target.value })}
        />
      </label>

      <fieldset>
        <legend>{message('evidence')}</legend>
        {EVIDENCE_ITEMS.map((item, index) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={draft.evidence.includes(item)}
              onChange={(e) =>
                update({
                  evidence: e.target.checked
                    ? [...draft.evidence, item]
                    : draft.evidence.filter((selected) => selected !== item),
                })
              }
            />
            {planListMessage(language, 'evidenceItems', index, item)}
          </label>
        ))}
      </fieldset>

      <label>
        <input
          type="checkbox"
          checked={reviewed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        {message('reviewed')}
      </label>

      <pre aria-label="Download summary preview">{summary}</pre>
      <fieldset disabled={!reviewed || !validDate(draft.date) || draft.date > today()}>
        <legend>Download only after review</legend>
        <button
          type="button"
          onClick={() => {
            save(summary, 'domestic-worker-preparation-checklist.txt', 'text/plain');
            setNotice(message('saved'));
          }}
        >
          {message('downloadText')}
        </button>
        <button
          type="button"
          onClick={() => {
            save(
              JSON.stringify({ ...draft, source: row.id }, null, 2),
              'domestic-worker-private-draft.json',
              'application/json',
            );
            setNotice(message('saved'));
          }}
        >
          {message('saveJson')}
        </button>
      </fieldset>

      <fieldset>
        <legend>{message('checklist')}</legend>
        {CHECKLIST_ITEMS.map((item, index) => (
          <label key={item}>
            <input
              type="checkbox"
              checked={draft.checklist.includes(item)}
              onChange={(e) =>
                update({
                  checklist: e.target.checked
                    ? [...draft.checklist, item]
                    : draft.checklist.filter((selected) => selected !== item),
                })
              }
            />
            {planListMessage(language, 'checklistItems', index, item)}
          </label>
        ))}
      </fieldset>

      <p>
        Optional local preview only. A PNG up to 2 MB and 3000 pixels per side is redrawn to remove
        metadata. Visible faces and text remain. The image is never saved in your export or sent.
      </p>
      <label>
        Preview PNG
        <input
          type="file"
          accept="image/png"
          onChange={async (e) => {
            const input = e.target;
            const file = input.files?.[0];
            input.value = '';
            setImage('');
            try {
              setImage(await privateImage(file));
              setNotice('Local preview ready.');
            } catch {
              setNotice('Unsupported or damaged image. Use a small PNG.');
            }
          }}
        />
      </label>
      {image && (
        <div>
          <img src={image} alt="Private evidence preview" />
          <button type="button" onClick={() => setImage('')}>
            Remove preview
          </button>
        </div>
      )}

      <label>
        {message('note')}
        <span id="dw-plan-note-warning">{message('noteWarning')}</span>
        <textarea
          rows="4"
          maxLength={1200}
          value={draft.note}
          aria-describedby="dw-plan-note-warning"
          onChange={(e) => update({ note: e.target.value })}
        />
      </label>

      <section aria-labelledby="dw-plan-timeline-heading">
        <h3 id="dw-plan-timeline-heading">{message('timeline')}</h3>
        <p>{message('timelineHint')}</p>
        <div>
          <label>
            {message('eventType')}
            <select value={event.type} onChange={(e) => setEvent({ ...event, type: e.target.value })}>
              {CASE_EVENT_TYPES.map((type, index) => (
                <option key={type} value={type}>{planListMessage(language, 'eventTypes', index, type)}</option>
              ))}
            </select>
          </label>
          <label>
            {message('eventDate')}
            <input
              type="date"
              max={today()}
              required
              value={event.date}
              onChange={(e) => setEvent({ ...event, date: e.target.value })}
            />
          </label>
          <label>
            {message('eventAuthority')}
            <input
              type="text"
              maxLength={100}
              autoComplete="off"
              value={event.authority}
              onChange={(e) => setEvent({ ...event, authority: e.target.value })}
            />
          </label>
          <label>
            {message('eventReference')}
            <input
              type="text"
              maxLength={80}
              autoComplete="off"
              value={event.reference}
              onChange={(e) => setEvent({ ...event, reference: e.target.value })}
            />
          </label>
          <label>
            {message('eventNote')}
            <textarea
              rows="2"
              maxLength={500}
              value={event.note}
              onChange={(e) => setEvent({ ...event, note: e.target.value })}
            />
          </label>
          <button type="button" onClick={addEvent}>{message('addEvent')}</button>
        </div>
        {draft.events.length > 0 ? (
          <ol aria-label={message('timeline')}>
            {[...draft.events]
              .map((entry, index) => ({ entry, index }))
              .sort((a, b) => a.entry.date.localeCompare(b.entry.date))
              .map(({ entry, index }) => (
                <li key={`${entry.date}-${index}`}>
                  <strong>
                    {entry.date} · {planListMessage(language, 'eventTypes', CASE_EVENT_TYPES.indexOf(entry.type), entry.type)}
                  </strong>
                  {entry.authority && <span> · {entry.authority}</span>}
                  {entry.reference && <span> · {entry.reference}</span>}
                  {entry.note && <p>{entry.note}</p>}
                  <button type="button" onClick={() => removeEvent(index)}>{message('removeEvent')}</button>
                </li>
              ))}
          </ol>
        ) : <p>{message('noEvents')}</p>}
      </section>

      <section aria-labelledby="dw-plan-sources-heading">
        <h3 id="dw-plan-sources-heading">{message('sources')}</h3>
        <p>{message('scope')}</p>
        <p>{message('central')}</p>
        <p>{message('local')}</p>
        <p>{message('confirmed')}</p>
        <p>{message('noAmount')}</p>
        <p>
          {message('resource')}: {citation(row, draft.area)}
        </p>
        {selectedSources.length ? (
          <ul>
            {selectedSources.map((source) => (
              <li key={source.id}>
                <a href={source.url}>{source.title}</a>
                {' · '}{source.authority}
                {' · '}Published: {source.publicationDate || 'not stated'}
                {' · '}Effective from: {source.effectiveFrom || 'not stated'}
                {' · '}Effective until: {source.effectiveUntil || 'not stated'}
                {' · '}Last verified: {source.lastVerified}
                {' · '}{sourceStatus(source)}
                <p>{source.note}</p>
              </li>
            ))}
          </ul>
        ) : <p>{message('sourceNone')}</p>}
        {reviewTargets.length > 0 && <p role="status" aria-live="polite">{reviewInfo}</p>}
        {reviewTargets.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setReviewLoaded(false);
              setReviewTick((value) => value + 1);
            }}
          >
            Refresh source review status
          </button>
        )}
        {reviewTargets.map((target) => {
          const entry = sourceReviews[target.id];
          const admin = auth?.user?.role === 'admin' && auth.getSessionToken;
          return (
            <details
              key={`review-${target.id}`}
              onToggle={(e) => {
                if (e.currentTarget.open) {
                  setReviewLoaded(false);
                  setReviewTick((value) => value + 1);
                }
              }}
            >
              <summary>Report a source correction · {target.title}{admin ? ' or review' : ''}</summary>
              <p>
                Only this source ID, a fixed issue category, and its revision are sent. Do not
                include personal or case details. Admin decisions require an authorised session
                and are recorded in the review history.
              </p>
              {!reviewLoaded ? (
                <p>Loading source review status…</p>
              ) : !entry ? (
                <p>Review service unavailable. Check the official source directly.</p>
              ) : (
                <>
                  <p>
                    Review state: {entry.state} · revision {entry.revision}
                    {entry.reason ? ` · ${entry.reason}` : ''}
                  </p>
                  {entry.state !== 'retired' && (
                    <form onSubmit={(e) => void submitSourceReview(e, target)}>
                      {admin ? (
                        <>
                          <label>
                            Review decision
                            <select name="action">
                              {Object.keys(actions).map((action) => <option key={action}>{action}</option>)}
                            </select>
                          </label>
                          <label>
                            Reviewer note for audit history
                            <input name="reason" required maxLength={240} />
                          </label>
                        </>
                      ) : (
                        <label>
                          Source issue
                          <select name="reason">
                            {reasons.map((reason) => <option key={reason}>{reason}</option>)}
                          </select>
                        </label>
                      )}
                      <button
                        type="submit"
                        disabled={!admin && ['pending', 'revise'].includes(entry.state)}
                      >
                        {admin ? 'Record review decision' : 'Request source correction'}
                      </button>
                    </form>
                  )}
                </>
              )}
            </details>
          );
        })}
        <p role="status" aria-live="polite">{reviewNotice}</p>
      </section>

      <p role="status" aria-live="polite">{notice}</p>
      <button type="button" onClick={reset}>{message('reset')}</button>
      <button type="button" onClick={close}>{message('clear')}</button>
      <p>{message('languageFallback')}</p>
    </section>
  );
}
