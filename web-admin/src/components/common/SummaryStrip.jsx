export default function SummaryStrip({ items = [] }) {
  if (!items.length) return null;

  return (
    <section className="bezel-shell">
      <div className="bezel-core summary-strip" style={{ '--cols': items.length }}>
        {items.map((item) => {
          const clickable = typeof item.onClick === 'function';
          const Tag = clickable ? 'button' : 'div';
          return (
            <Tag
              key={item.label}
              type={clickable ? 'button' : undefined}
              onClick={item.onClick}
              className={`summary-cell ${item.tone ? `is-${item.tone}` : ''} ${clickable ? 'is-clickable' : ''} ${item.active ? 'is-active' : ''}`}
            >
              <span className="summary-label">{item.label}</span>
              <strong className="summary-value">{item.value}</strong>
              {item.hint ? <small className="summary-hint">{item.hint}</small> : null}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
