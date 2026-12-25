import { conflicts, rules } from './rules';

export default function RuleReview() {
  const flagged = conflicts(rules);
  return <section>
    <h2>Civil correction rules · editorial review</h2>
    {!flagged.length && <p>No contradictory active rules detected.</p>}
    {flagged.length > 0 && <p>Withheld from preparation guidance. Check the instruments and resolve the rule data through a reviewed update.</p>}
    {flagged.map(row => <article key={row.url + row.topic + row.value}>
      <h3>{row.state} · {row.topic} · {row.value}</h3>
      <p>{row.text}</p>
      <a href={row.url}>{row.source}</a> · Effective {row.effective} · Checked {row.checked}
    </article>)}
  </section>;
}
