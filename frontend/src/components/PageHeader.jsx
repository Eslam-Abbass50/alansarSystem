import { Link } from 'react-router-dom';
import { Icons } from './Icons.jsx';

export default function PageHeader({ title, subtitle, icon, backTo, backLabel = 'العودة', actions }) {
  return (
    <div className="mb-4">
      {backTo && (
        <Link
          to={backTo}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--text-muted)',
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 10,
          }}
        >
          <Icons.ArrowRight size={15} />
          <span>{backLabel}</span>
        </Link>
      )}
      <div className="flex-between page-header-row" style={{ alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 240px' }}>
          {icon && (
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 11,
                background: 'var(--brand-100)',
                color: 'var(--brand-700)',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {icon}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 22 }}>{title}</h1>
            {subtitle && (
              <p className="text-muted" style={{ fontSize: 13, marginTop: 2 }}>
                {subtitle}
              </p>
            )}
          </div>
        </div>
        {actions && <div className="page-header-actions" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>}
      </div>
    </div>
  );
}
