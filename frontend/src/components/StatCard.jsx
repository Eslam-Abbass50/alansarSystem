import { AnimatedNumber } from './Motion.jsx';

export default function StatCard({ label, value, icon, accent = 'brand', hint, suffix = '', decimals = 0 }) {
  const palette = {
    brand: { color: 'var(--brand-700)', bg: 'var(--brand-100)', border: 'var(--brand-200)', bar: '#2563eb' },
    info: { color: 'var(--info)', bg: 'var(--info-soft)', border: 'var(--info-border)', bar: '#0284c7' },
    warning: { color: 'var(--warning)', bg: 'var(--warning-soft)', border: 'var(--warning-border)', bar: '#d97706' },
    success: { color: 'var(--success)', bg: 'var(--success-soft)', border: 'var(--success-border)', bar: '#059669' },
    danger: { color: 'var(--danger)', bg: 'var(--danger-soft)', border: 'var(--danger-border)', bar: '#dc2626' },
  }[accent] || { color: 'var(--brand-700)', bg: 'var(--brand-100)', border: 'var(--brand-200)', bar: '#2563eb' };

  const isRawNum = typeof value === 'number';

  return (
    <div
      className="card card-hover"
      style={{
        padding: '18px 20px',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          left: 0,
          height: 3,
          background: `linear-gradient(90deg, ${palette.bar}, transparent)`,
          opacity: 0.75,
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div className="text-muted" style={{ fontSize: 12.5, fontWeight: 600 }}>
            {label}
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 28,
              fontWeight: 800,
              color: palette.color,
              marginTop: 6,
              lineHeight: 1.15,
            }}
          >
            {isRawNum ? <AnimatedNumber value={value} decimals={decimals} suffix={suffix} /> : value}
          </div>
          {hint && (
            <div className="text-muted" style={{ fontSize: 11.5, marginTop: 6 }}>
              {hint}
            </div>
          )}
        </div>
        {icon && (
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: palette.bg,
              color: palette.color,
              border: `1px solid ${palette.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
