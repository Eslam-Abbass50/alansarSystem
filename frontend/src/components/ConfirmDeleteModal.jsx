import React from 'react';
import { Icons } from './Icons';

/**
 * Reusable confirmation modal before deleting an order or archive record.
 */
export default function ConfirmDeleteModal({
  isOpen,
  title = 'تأكيد الحذف',
  itemLabel,
  description = 'سيتم حذف هذا الطلب نهائياً ولن يمكن التراجع عن هذه العملية.',
  deleting = false,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      onClick={() => !deleting && onCancel?.()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card modal-pop"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          margin: 0,
          padding: 24,
          boxShadow: '0 24px 48px rgba(15, 23, 42, 0.25)',
          borderTop: '4px solid #dc2626',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: '#fef2f2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icons.AlertTriangle size={22} />
          </div>
          <div style={{ flex: 1 }}>
            <h3 id="confirm-delete-title" style={{ margin: '0 0 6px', fontSize: '1.1rem', color: '#0f172a' }}>
              {title}
            </h3>
            {itemLabel && (
              <div
                style={{
                  display: 'inline-block',
                  padding: '4px 10px',
                  borderRadius: 6,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  color: '#1e293b',
                  marginBottom: 8,
                }}
              >
                {itemLabel}
              </div>
            )}
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#475569', lineHeight: 1.6 }}>
              {description}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22 }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={onCancel}
            disabled={deleting}
          >
            إلغاء
          </button>
          <button
            type="button"
            className="btn-danger"
            onClick={onConfirm}
            disabled={deleting}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Icons.Trash size={15} />
            <span>{deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
