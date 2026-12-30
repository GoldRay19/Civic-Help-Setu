import {
  camps,
  districts,
  services,
  owners,
  categories,
  zones,
  stages,
  staleIncident,
} from './model';

export function SiteMap({ ids, lang }) {
  const t = (a, b) => (lang ? b : a);
  const wards = ids.filter((id) => camps[id].ward);
  const points = ids.filter((id) => camps[id].lat);
  return (
    <figure>
      <figcaption>
        {t(
          'Location overview only. No routes or safety assessments.',
          'केवल स्थल की जानकारी। मार्ग या सुरक्षा का आकलन नहीं।',
        )}
      </figcaption>
      {wards.length > 0 && (
        <>
          <h2>
            {t(
              'Chennai ward diagram • not to scale',
              'चेन्नई वार्ड आरेख • पैमाने पर नहीं',
            )}
          </h2>
          <div className="relief-wards">
            {['7', '6'].map((zone) => {
              const group = wards.filter((id) => camps[id].zone === zone);
              return (
                group.length > 0 && (
                  <div key={zone}>
                    <strong>
                      {t('Zone', 'क्षेत्र')} {zone}
                    </strong>
                    {group.map((id) => (
                      <a key={id} href={'#camp-' + id}>
                        {t('Ward', 'वार्ड')} {camps[id].ward} · {camps[id].name}
                      </a>
                    ))}
                  </div>
                )
              );
            })}
          </div>
          <a href="https://www.chennaicorporation.gov.in/gcc/delimited_ward/">
            {t('Official Chennai ward maps', 'चेन्नई के आधिकारिक वार्ड मानचित्र')}
          </a>
        </>
      )}
      {points.length > 0 && (
        <>
          <h2>{t('Balasore • north up', 'बालासोर • उत्तर ऊपर')}</h2>
          <svg
            viewBox="0 0 300 130"
            role="img"
            aria-label={t(
              'Relative shelter positions, numbered below',
              'नीचे दिए क्रम में आश्रय स्थल',
            )}
          >
            {points.map((id, i) => (
              <g
                key={id}
                transform={
                  'translate(' +
                  (camps[id].lon - 86.81) * 6500 +
                  ',' +
                  (21.28 - camps[id].lat) * 7000 +
                  ')'
                }
              >
                <circle r="16" fill="#104982" />
                <text textAnchor="middle" y="5" fill="white">
                  {i + 1}
                </text>
              </g>
            ))}
          </svg>
          <ol>
            {points.map((id) => (
              <li key={id}>
                <a href={'#camp-' + id}>{camps[id].name}</a>
              </li>
            ))}
          </ol>
        </>
      )}
    </figure>
  );
}

export function FloodStatus({ incidents, lang, now, district, ward }) {
  const t = (a, b) => (lang ? b : a);
  const rows = incidents.filter(
    ({ site }) =>
      (!district || camps[site].district === district) &&
      (!ward || camps[site].ward === ward),
  );
  return (
    <section aria-labelledby="flood-services">
      <h2 id="flood-services">
        {t('Essential service updates', 'ज़रूरी सेवाओं की स्थिति')}
      </h2>
      <p>
        {t(
          'Latest 100 district-confirmed updates across all sites. Reports stay private until verified. No update does not mean a service is working.',
          'सभी स्थलों के अंतिम 100 जिला-पुष्ट अपडेट। पुष्टि से पहले रिपोर्ट निजी हैं। सूचना न होने पर सेवा चालू न मानें।',
        )}
      </p>
      {!rows.length && (
        <p>
          {t(
            'No published updates for this area.',
            'इस क्षेत्र के लिए कोई प्रकाशित सूचना नहीं।',
          )}
        </p>
      )}
      {rows.map(({ site, category, zone, service, history }, i) => {
        const area = districts[camps[site].district];
        const last = history.at(-1);
        return (
          <article key={i}>
            <h3>
              {services[service][lang]} · {camps[site].name}
            </h3>
            <p>
              {categories[category][lang]} · {zones[zone][lang]}
            </p>
            <strong>
              {staleIncident({ history }, now)
                ? t(
                    'Stale update · current status unknown',
                    'पुरानी सूचना · वर्तमान स्थिति अज्ञात',
                  )
                : stages[last.stage][lang]}
            </strong>
            <p>
              {t('Responsible team', 'जिम्मेदार विभाग')} ·{' '}
              {owners[last.owner][lang]} ·{' '}
              <a href={area.contact}>{area.authority[lang]}</a>
            </p>
            <ol>
              {history.map(({ stage, at, owner }) => (
                <li key={stage + owner}>
                  {stages[stage][lang]} {owner && ' · ' + owners[owner][lang]} ·{' '}
                  <time dateTime={new Date(at).toISOString()}>
                    {new Date(at).toISOString()}
                  </time>
                </li>
              ))}
            </ol>
          </article>
        );
      })}
    </section>
  );
}
