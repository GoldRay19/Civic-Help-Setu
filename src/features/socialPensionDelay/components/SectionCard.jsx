export default function SectionCard({ id, kicker, title, badge, children, className = '' }) {
  return (
    <section className={`spd-card ${className}`.trim()} aria-labelledby={id}>
      <div className="spd-card-head">
        <div>
          {kicker ? <span className="spd-kicker">{kicker}</span> : null}
          <h2 id={id}>{title}</h2>
        </div>
        {badge ? <div className="spd-card-badge">{badge}</div> : null}
      </div>
      {children}
    </section>
  );
}
