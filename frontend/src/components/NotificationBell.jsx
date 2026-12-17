import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, API_BASE_URL } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Motion.jsx';
import { canAccessPath } from '../utils/roles.js';
import { Icons } from './Icons.jsx';

const CATEGORY_META = {
  ORDER: { label: 'أوامر التشغيل', color: '#2563eb' },
  RECIPE: { label: 'خلطات الفيلم', color: '#7c3aed' },
  PLAN: { label: 'خطة الفيلم', color: '#0891b2' },
  DEPARTMENT: { label: 'الأقسام والمخزن', color: '#059669' },
  WASTE: { label: 'الهالك', color: '#dc2626' },
  ARCHIVE: { label: 'الأرشيف', color: '#475569' },
  CUSTOMER: { label: 'العملاء', color: '#0284c7' },
  IMPORT: { label: 'استيراد الإكسل', color: '#1d4ed8' },
  USER: { label: 'المدراء', color: '#1e3a8a' },
  SYSTEM: { label: 'النظام', color: '#64748b' },
};

function timeAgo(dateVal) {
  if (!dateVal) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateVal).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${mins} د`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${hrs} س`;
  return new Date(dateVal).toLocaleDateString('ar-EG');
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const boxRef = useRef(null);

  async function fetchNotifications() {
    try {
      const { data } = await api.get('/notifications?limit=45');
      setItems(data.items || []);
      setUnread(data.unread_count || 0);
    } catch {
      /* ignore transient fetch errors */
    }
  }

  useEffect(() => {
    fetchNotifications();
    const token = localStorage.getItem('token');
    if (!token) return;

    const es = new EventSource(`${API_BASE_URL}/notifications/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('notification', (ev) => {
      try {
        const n = JSON.parse(ev.data);
        setItems((prev) => [n, ...prev].slice(0, 50));
        if (!n.is_read) {
          setUnread((c) => c + 1);
          const who = n.actor_name ? `${n.actor_name}${n.actor_role_label ? ` (${n.actor_role_label})` : ''}` : 'مستخدم';
          showToast(`${who}: ${n.title}`, 'info', 4200);
        }
      } catch {
        /* ignore malformed payload */
      }
    });

    return () => {
      es.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    function handleOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  async function markAllRead() {
    await api.patch('/notifications/read-all');
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
  }

  async function handleOpenItem(n) {
    if (!n.is_read) {
      api.patch(`/notifications/${n.id}/read`).catch(() => {});
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
    }

    const canOpen = Boolean(n.can_open && n.target_path && canAccessPath(user, n.target_path));
    if (!canOpen) {
      showToast('إشعار للمتابعة فقط — ليس لديك صلاحية لفتح هذه الشاشة', 'error', 3500);
      return;
    }

    setOpen(false);
    navigate(n.target_path);
  }

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="theme-toggle"
        title="سجل إشعارات المصنع المباشر"
        aria-label="الإشعارات"
        style={{ position: 'relative', overflow: 'visible' }}
      >
        <Icons.Bell size={18} />
        {unread > 0 && (
          <span
            className="tabular-nums"
            style={{
              position: 'absolute',
              top: -5,
              right: -5,
              minWidth: 19,
              height: 19,
              padding: '0 5px',
              borderRadius: 999,
              background: '#dc2626',
              color: '#ffffff',
              fontSize: 10.5,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid var(--bg-card)',
              boxShadow: '0 2px 6px rgba(220,38,38,0.45)',
            }}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="modal-pop"
          style={{
            position: 'absolute',
            top: 'calc(100% + 10px)',
            left: 0,
            width: 390,
            maxWidth: '92vw',
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            boxShadow: 'var(--shadow-xl)',
            zIndex: 200,
            overflow: 'hidden',
          }}
        >
          <div
            className="flex-between"
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icons.Bell size={16} style={{ color: 'var(--brand-600)' }} />
              <strong style={{ fontSize: 13.5 }}>النشاط والإشعارات المباشرة</strong>
              {unread > 0 && <span className="badge badge-BRAND tabular-nums">{unread} جديد</span>}
            </div>
            {unread > 0 && (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={markAllRead}
                style={{ fontSize: 11.5, padding: '4px 8px' }}
              >
                تحديد الكل كمقروء
              </button>
            )}
          </div>

          <div style={{ maxHeight: 430, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div className="text-center text-muted" style={{ padding: '34px 16px', fontSize: 13 }}>
                لا توجد إشعارات مسجلة حتى الآن
              </div>
            ) : (
              items.map((n) => {
                const cat = CATEGORY_META[n.category] || CATEGORY_META.SYSTEM;
                const canOpen = Boolean(n.can_open && n.target_path && canAccessPath(user, n.target_path));
                return (
                  <div
                    key={n.id}
                    onClick={() => handleOpenItem(n)}
                    style={{
                      padding: '11px 15px',
                      borderBottom: '1px solid var(--border)',
                      background: n.is_read ? 'transparent' : 'var(--brand-50)',
                      cursor: canOpen ? 'pointer' : 'default',
                      transition: 'background-color 150ms',
                    }}
                    onMouseEnter={(e) => {
                      if (canOpen) e.currentTarget.style.background = 'var(--bg-hover)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = n.is_read ? 'transparent' : 'var(--brand-50)';
                    }}
                  >
                    <div className="flex-between" style={{ marginBottom: 4, gap: 6 }}>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: `${cat.color}18`,
                          color: cat.color,
                        }}
                      >
                        {cat.label}
                      </span>
                      <span className="text-muted tabular-nums" style={{ fontSize: 11 }}>
                        {timeAgo(n.created_at)}
                      </span>
                    </div>

                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
                      {n.title}
                    </div>
                    {n.message && (
                      <div className="text-secondary" style={{ fontSize: 12, marginTop: 2 }}>
                        {n.message}
                      </div>
                    )}

                    <div className="flex-between" style={{ marginTop: 6, fontSize: 11 }}>
                      <span className="text-muted">
                        بواسطة: <strong>{n.actor_name}</strong>
                        {n.actor_role_label ? ` (${n.actor_role_label})` : ''}
                      </span>
                      {canOpen ? (
                        <span style={{ color: 'var(--brand-600)', fontWeight: 700 }}>فتح ←</span>
                      ) : (
                        <span
                          className="text-muted"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10.5 }}
                          title="ليس لديك صلاحية لفتح هذه الصفحة"
                        >
                          <Icons.Lock size={11} />
                          <span>للعلم فقط</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
