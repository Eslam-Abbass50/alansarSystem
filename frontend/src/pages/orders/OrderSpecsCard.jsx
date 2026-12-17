export function SpecRow({ label, value, span }) {
  return (
    <div
      style={{
        gridColumn: span ? '1 / -1' : undefined,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        padding: '9px 0',
        borderBottom: '1px solid var(--border)',
        fontSize: 13.5,
      }}
    >
      <span className="text-muted" style={{ fontWeight: 500 }}>
        {label}
      </span>
      <strong style={{ color: 'var(--text-primary)', textAlign: 'left' }}>
        {value !== null && value !== undefined && value !== '' ? value : '—'}
      </strong>
    </div>
  );
}

export default function OrderSpecsCard({ title, icon, children }) {
  return (
    <div className="card">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 12,
          marginBottom: 8,
          borderBottom: '1.5px solid var(--border)',
        }}
      >
        {icon && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              background: 'var(--brand-100)',
              color: 'var(--brand-700)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {icon}
          </div>
        )}
        <h3 style={{ margin: 0 }}>{title}</h3>
      </div>
      <div>{children}</div>
    </div>
  );
}
