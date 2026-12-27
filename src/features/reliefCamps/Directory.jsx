import { useEffect, useState } from 'react';
import {
  camps,
  districts,
  endpoint,
  bands,
  actions,
  levels,
  supplies,
  categories,
  zones,
  parse,
  current,
  select,
  totals,
  publicUpdate,
} from './model';
import './directory.css';

function Report({ site, lang }) {
  const [status, set] = useState('');
  const district = districts[camps[site].district];
  const t = (a, b) => (lang ? b : a);
  async function send(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    set('sending');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site, ...fields }),
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (!data.pending) throw Error();
      set(data.duplicate ? 'duplicate' : 'saved');
    } catch {
      set('failed');
    }
  }
  return (
    <details>
      <summary>{t('Report a concern', 'समस्या की सूचना दें')}</summary>
      <p>
        {t(
          'Unverified observation for private platform review. Only the site, category and zone are sent. This does not dispatch help. Contact the district directly for assistance.',
          'केवल स्थान, श्रेणी और क्षेत्र निजी समीक्षा के लिए भेजे जाएँगे। मदद के लिए सीधे जिले से संपर्क करें।',
        )}
      </p>
      <form onSubmit={send} onChange={() => set('')}>
        <fieldset disabled={status === 'sending'}>
          <legend>{district.label[lang]}</legend>
          {[
            ['category', categories, t('Concern', 'समस्या')],
            ['zone', zones, t('Location', 'स्थान')],
          ].map(([name, list, label]) => (
            <label key={name}>
              {label}
              <select name={name}>
                {Object.entries(list).map(([id, l]) => (
                  <option key={id} value={id}>
                    {l[lang]}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button>{t('Send for review', 'समीक्षा के लिए भेजें')}</button>
        </fieldset>
      </form>
      <p role="status">
        {status === 'saved'
          ? t(
              'Queued for district review on this platform.',
              'प्लेटफ़ॉर्म पर समीक्षा के लिए दर्ज।',
            )
          : status === 'duplicate'
            ? t(
                'Similar observation already recorded within 30 minutes.',
                'पिछले 30 मिनट में ऐसी सूचना दर्ज है।',
              )
            : status === 'failed'
              ? t(
                  'Receipt unconfirmed. Retry or contact the district.',
                  'पुष्टि नहीं हुई। फिर कोशिश करें या जिले से संपर्क करें।',
                )
              : status === 'sending'
                ? t('Sending…', 'भेज रहे हैं…')
                : ''}
      </p>
      <a href={district.contact}>
        {district.authority[lang]} ·{' '}
        {t('Select BALASORE and relay the concern', 'BALASORE चुनें और सूचना दें')}
      </a>
    </details>
  );
}
function History({ site, lang }) {
  const [rows, set] = useState(null);
  async function read() {
    set('loading');
    try {
      const response = await fetch(endpoint + '&site=' + site, {
        cache: 'no-store',
        credentials: 'omit',
      });
      if (!response.ok) throw Error();
      const history = (await response.json()).history.map(publicUpdate);
      if (history.some((r) => r.site !== site)) throw Error();
      set(history);
    } catch {
      set('error');
    }
  }
  return (
    <details>
      <summary>{lang ? 'बदलाव का इतिहास' : 'Check history'}</summary>
      <button disabled={rows === 'loading'} onClick={read}>
        {lang ? 'इतिहास लोड करें' : 'Load history'}
      </button>
      <p role="status">
        {rows === 'error'
          ? lang
            ? 'उपलब्ध नहीं। फिर प्रयास करें।'
            : 'History unavailable. Try again.'
          : rows?.length === 0
            ? lang
              ? 'कोई अपडेट नहीं'
              : 'No updates'
            : ''}
      </p>
      {Array.isArray(rows) && (
        <ol>
          {rows.map((r) => (
            <li key={r.version}>
              v{r.version} · {actions[r.action][lang]} ·{' '}
              {new Date(r.checked).toISOString()} · {bands[r.band][lang]}
              <p>
                {Object.entries(r.stock)
                  .map(
                    ([key, v]) => supplies[key][lang] + ' — ' + levels[v][lang],
                  )
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
export default function Directory() {
  const [lang, change] = useState(0),
    [district, choose] = useState(''),
    [need, filter] = useState('');
  const [now, tick] = useState(Date.now),
    [index, set] = useState(null),
    [attempt, retry] = useState(0);
  const t = (a, b) => (lang ? b : a);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setInterval(() => tick(Date.now()), 1000);
    const refresh = setTimeout(() => retry((n) => n + 1), 60000);
    const fail = () => {
      controller.abort();
      set(false);
    };
    window.addEventListener('offline', fail);
    fetch(endpoint, {
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = parse((await response.json()).updates);
        if (!controller.signal.aborted) {
          tick(Date.now());
          set(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) set(false);
      });
    return () => {
      controller.abort();
      clearInterval(timer);
      clearTimeout(refresh);
      window.removeEventListener('offline', fail);
    };
  }, [attempt]);
  const ids = select(index || {}, district, need, now);
  const counts = totals(index || {}, ids, now);
  return (
    <div
      className="container section shelter-access relief-directory"
      lang={lang ? 'hi' : 'en'}
    >
      <h1>
        {t(
          'Relief camps and evacuation support',
          'राहत शिविर और निकासी सहायता',
        )}
      </h1>
      <button onClick={() => change(1 - lang)}>
        {lang ? 'English' : 'हिन्दी'}
      </button>
      <aside>
        {t(
          'District plan sites only. Confirm opening, safe transport and accessible evacuation with the district before travel. This page cannot arrange rescue. Checks expire after 30 minutes.',
          'जिला योजना के स्थल। जाने से पहले जिले से केंद्र खुलने, सुरक्षित परिवहन और सुलभ निकासी की पुष्टि करें। यहाँ बचाव सेवा नहीं मिलती। जाँच 30 मिनट बाद पुरानी है।',
        )}
        {Object.entries(districts).map(([id, d]) => (
          <p key={id}>
            <a href={d.contact}>
              {d.authority[lang]} · {t('Select', 'चुनें')} {id.toUpperCase()}
            </a>
          </p>
        ))}
      </aside>
      <label>
        {t('District', 'जिला')}
        <select value={district} onChange={(e) => choose(e.target.value)}>
          <option value="">{t('All', 'सभी')}</option>
          {Object.entries(districts).map(([id, d]) => (
            <option key={id} value={id}>
              {d.label[lang]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Verified service', 'सत्यापित सेवा')}
        <select value={need} onChange={(e) => filter(e.target.value)}>
          <option value="">{t('Any', 'सभी')}</option>
          {Object.entries(supplies).map(([id, v]) => (
            <option key={id} value={id}>
              {v[lang]}
            </option>
          ))}
        </select>
      </label>
      <button
        onClick={() => {
          choose('');
          filter('');
        }}
      >
        {t('Reset filters', 'फ़िल्टर हटाएँ')}
      </button>
      <button
        onClick={() => {
          set(null);
          retry(attempt + 1);
        }}
      >
        {t('Refresh checks', 'जाँच अपडेट करें')}
      </button>
      <button onClick={() => window.print()}>
        {t('Print camp summary', 'सारांश प्रिंट करें')}
      </button>
      <p role="status">
        {index === null
          ? t('Loading…', 'लोड हो रहा है…')
          : index === false
            ? t(
                'Checks unavailable. Retry with Refresh checks.',
                'जाँच उपलब्ध नहीं। फिर प्रयास करें।',
              )
            : !ids.length
              ? t('No match. Reset filters.', 'कोई मिलान नहीं। फ़िल्टर हटाएँ।')
              : !counts.checked
                ? t(
                    'No current checks. Availability unknown.',
                    'नई जाँच नहीं। उपलब्धता अज्ञात।',
                  )
                : t('Recently checked sites', 'हाल में जाँचे गए स्थल') +
                  ' ' +
                  counts.checked +
                  ' · ' +
                  t('Sites reporting places', 'जगह वाले स्थल') +
                  ' ' +
                  counts.places}
      </p>
      {counts.checked > 0 && (
        <p>
          {t('Sites reporting availability', 'उपलब्धता वाले स्थल')} ·{' '}
          {Object.entries(counts.stock)
            .map(([k, v]) => supplies[k][lang] + ' ' + v)
            .join(' · ')}
        </p>
      )}
      {ids.map((site) => {
        const camp = camps[site],
          area = districts[camp.district],
          row = index?.[site],
          live = current(row, now);
        return (
          <article key={site}>
            <h2>{camp.name}</h2>
            <p>
              {area.label[lang]} · {area.authority[lang]}
            </p>
            <p>
              <a href={camp.source}>
                {t('District plan', 'जिला योजना')} {area.effective}
              </a>{' '}
              ·{' '}
              {t(
                'Publication date unknown · source checked',
                'प्रकाशन तिथि अज्ञात · स्रोत जाँच',
              )}{' '}
              {area.verified}
            </p>
            <strong>
              {live
                ? bands[row.band][lang]
                : !row
                  ? bands.unknown[lang]
                  : row.action === 'withdraw'
                    ? actions.withdraw[lang]
                    : t('Stale or conflicting check', 'पुरानी या विरोधी जाँच')}
            </strong>
            {row && (
              <p>
                {t('District check recorded', 'जिला जाँच दर्ज')} ·{' '}
                {new Date(row.checked).toISOString()} · v{row.version}
              </p>
            )}
            {live && (
              <dl>
                {Object.entries(supplies).map(([k, v]) => (
                  <div key={k}>
                    <dt>{v[lang]}</dt>
                    <dd>{levels[row.stock[k]][lang]}</dd>
                  </div>
                ))}
              </dl>
            )}
            <History key={row?.version} site={site} lang={lang} />
            <Report site={site} lang={lang} />
          </article>
        );
      })}
    </div>
  );
}
