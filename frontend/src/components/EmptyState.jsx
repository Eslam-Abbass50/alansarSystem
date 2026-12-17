import { Icons } from './Icons.jsx';

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="card text-center" style={{ padding: '56px 24px' }}>
      <div
        style={{
          width: 60,
          height: 60,
          borderRadius: 16,
          background: 'var(--bg-secondary)',
          color: 'var(--text-muted)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 14,
          border: '1px solid var(--border)',
        }}
      >
        {icon || <Icons.Inbox size={28} />}
      </div>
      <h3 style={{ marginBottom: 6, fontSize: 17 }}>{title}</h3>
      {description && (
        <p className="text-muted" style={{ fontSize: 13.5, maxWidth: 380, margin: '0 auto 18px' }}>
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  );
}
