import { GLOSSARY_TERMS } from '../../data/animalBiteReferralData.js';

export default function GlossaryPanel({ lang, copy }) {
  return (
    <section className="abr-panel" aria-labelledby="abr-glossary-heading">
      <div className="abr-section-head">
        <span className="abr-eyebrow">
          {lang === 'hi' ? 'सरल भाषा शब्दावली' : 'Plain-language explanations'}
        </span>
        <h2 id="abr-glossary-heading">
          {lang === 'hi' ? 'चिकित्सीय और नगर निकाय शब्दों का अर्थ' : 'Key medical & municipal terms explained'}
        </h2>
        <p>
          {lang === 'hi'
            ? 'ये परिभाषाएँ आम समझ के लिए हैं; चिकित्सा या कानूनी निर्णय के लिए आधिकारिक स्रोत देखें।'
            : 'Plain-language definitions help residents navigate official processes without specialist jargon.'}
        </p>
      </div>

      <dl className="abr-glossary-grid">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.id} className="abr-glossary-card">
            <div className="abr-badge-row">
              <span className={item.sourceKind === 'official' ? 'abr-badge is-official' : 'abr-badge is-guidance'}>
                {item.sourceKind === 'official' ? copy.officialSourceBadge : copy.generalGuidanceBadge}
              </span>
            </div>
            <dt>{item.term}</dt>
            <dd>{item.plainLanguage[lang] || item.plainLanguage.en}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
