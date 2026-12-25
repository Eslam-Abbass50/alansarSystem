import { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import { canAccessPath, getRoleLabel, isFactoryGM } from '../utils/roles.js';
import NotificationBell from './NotificationBell.jsx';
import { Icons } from './Icons.jsx';

const NAV_GROUPS = [
  {
    title: 'نظرة عامة',
    items: [
      { path: '/', label: 'لوحة القيادة', icon: Icons.Dashboard, exact: true },
    ],
  },
  {
    title: 'إدارة الإنتاج — Production',
    items: [
      { path: '/prod-mgmt', label: 'لوحة إدارة الإنتاج', icon: Icons.Factory, exact: true },
      { path: '/prod-mgmt/film', label: 'إنتاج الفيلم', icon: Icons.Film },
      { path: '/prod-mgmt/print', label: 'إنتاج الطباعة', icon: Icons.Printer },
      { path: '/prod-mgmt/lamination', label: 'إنتاج التبطين', icon: Icons.Layers },
      { path: '/prod-mgmt/slitter', label: 'إنتاج السليتر', icon: Icons.Sliders },
      { path: '/prod-mgmt/cutting', label: 'إنتاج التقطيع', icon: Icons.Scissors },
      { path: '/prod-mgmt/tracking', label: 'متابعة الأوردرات', icon: Icons.Activity },
      { path: '/prod-mgmt/waste', label: 'هالك الإنتاج والورديات', icon: Icons.Recycle },
      { path: '/prod-mgmt/reports', label: 'تقارير الإنتاج', icon: Icons.FileSpreadsheet },
    ],
  },
  {
    title: 'خطوط الإنتاج والأوامر',
    items: [
      { path: '/center', label: 'خط السنتر (CENTER)', icon: Icons.Layers },
      { path: '/archive', label: 'خط الأستاك (الأرشيف)', icon: Icons.Archive },
    ],
  },
  {
    title: 'خطة الفيلم والخلطات',
    items: [
      { path: '/film-recipes', label: 'أرشيف خلطات الفيلم', icon: Icons.Sparkles },
      { path: '/film-plan', label: 'خطة الفيلم', icon: Icons.Sliders },
    ],
  },
  {
    title: 'الأقسام والجودة والمخزن',
    items: [
      { path: '/departments', label: 'شاشات الأقسام والمخزن', icon: Icons.Factory },
      { path: '/waste', label: 'معرفة الهالك', icon: Icons.Recycle },
      { path: '/calculators', label: 'حاسبة الوزن والسمك', icon: Icons.Calculator },
    ],
  },
  {
    title: 'الموارد البشرية والبصمة',
    items: [
      { path: '/hr', label: 'شؤون الموظفين والبصمة (HR)', icon: Icons.Fingerprint },
    ],
  },
  {
    title: 'العملاء والإدارة',
    items: [
      { path: '/customers', label: 'العملاء وسجلات السحب', icon: Icons.Users },
      { path: '/pricing', label: 'معرفة الأسعار', icon: Icons.Dollar },
      { path: '/import', label: 'استيراد الإكسل', icon: Icons.FileSpreadsheet },
      { path: '/users', label: 'المدراء والصلاحيات', icon: Icons.User },
      { path: '/developer', label: 'مطور النظام', icon: Icons.Code },
    ],
  },
];

function getPageTitle(pathname) {
  if (pathname === '/') return 'لوحة القيادة والتحليل';
  if (pathname === '/prod-mgmt') return 'إدارة الإنتاج — Production Management';
  if (pathname === '/prod-mgmt/film') return 'إنتاج الفيلم — Film Production';
  if (pathname === '/prod-mgmt/print') return 'إنتاج الطباعة — Printing';
  if (pathname === '/prod-mgmt/lamination') return 'إنتاج التبطين — Lamination';
  if (pathname === '/prod-mgmt/slitter') return 'إنتاج السليتر — Slitting';
  if (pathname === '/prod-mgmt/cutting') return 'إنتاج التقطيع — Cutting';
  if (pathname === '/prod-mgmt/tracking') return 'متابعة الأوردرات — Production Tracking';
  if (pathname === '/prod-mgmt/waste') return 'إدارة الهالك والورديات — Waste Management';
  if (pathname === '/prod-mgmt/reports') return 'تقارير الإنتاج اليومية والأسبوعية';
  if (pathname === '/center') return 'أوامر خط السنتر (CENTER)';
  if (pathname === '/center/new') return 'أمر سنتر جديد';
  if (pathname.startsWith('/center/')) return 'تفاصيل أمر السنتر';
  if (pathname === '/orders') return 'أوامر التشغيل النشطة (الأستاك)';
  if (pathname === '/orders/new') return 'أمر تشغيل جديد';
  if (pathname.startsWith('/orders/')) return 'تفاصيل أمر التشغيل';
  if (pathname === '/film-recipes') return 'أرشيف خلطات الفيلم (مدير عام المصنع)';
  if (pathname === '/film-plan') return 'خطة الفيلم والخلطات المعتمدة';
  if (pathname === '/departments') return 'شاشات الأقسام الستة والمخزن';
  if (pathname === '/waste') return 'معرفة الهالك والعجز والزيادة';
  if (pathname === '/pricing') return 'معرفة الأسعار (أستاك / سنتر)';
  if (pathname === '/calculators') return 'حاسبة وزن العينة والسمك والرول';
  if (pathname === '/archive') return 'خط الأستاك — الأرشيف السنوي';
  if (pathname === '/archive/new') return 'أمر أستاك جديد — اختيار العميل';
  if (pathname === '/archive/new/form') return 'بيانات أمر الأستاك';
  if (pathname.startsWith('/archive/')) return 'تفاصيل أمر الأستاك';
  if (pathname.startsWith('/customers')) return 'العملاء وسجلات السحب';
  if (pathname === '/import') return 'مركز استيراد ملفات الإكسل';
  if (pathname === '/users') return 'إدارة المدراء والصلاحيات';
  if (pathname === '/hr') return 'الموارد البشرية وشؤون الموظفين والبصمة';
  if (pathname === '/developer') return 'مطور النظام — إسلام عباس رمضان';
  return 'الأنصار ERP';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 960);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickCode, setQuickCode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function toggleTheme() {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  async function handleQuickLookup(e) {
    e.preventDefault();
    const code = quickCode.trim();
    if (!code) return;
    setLookupError('');
    try {
      const { data } = await api.get(`/orders/lookup/${encodeURIComponent(code)}`);
      setQuickCode('');
      if (data.source === 'ORDER' && data.order) {
        const prefix = data.order.line_type === 'CENTER' ? '/center' : '/orders';
        navigate(`${prefix}/${data.order.id}`);
      } else if (data.source === 'ARCHIVE' && data.archive_order) {
        navigate(`/archive/${data.archive_order.fiscal_year}/${data.archive_order.order_number}`);
      }
    } catch {
      setLookupError('غير موجود');
      setTimeout(() => setLookupError(''), 2500);
    }
  }

  const initials = (user?.full_name || user?.username || 'U')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const pageTitle = getPageTitle(location.pathname);
  const roleLabel = getRoleLabel(user?.role);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.path === '/users' || item.path === '/import' || item.path === '/pricing') {
        return isFactoryGM(user);
      }
      return canAccessPath(user, item.path);
    }),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      <aside className={`app-sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
        <div
          style={{
            padding: '20px 18px',
            borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 42, height: 42, borderRadius: 12,
              background: 'linear-gradient(135deg, #3b82f6 0%, #0ea5e9 100%)',
              color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 6px 18px rgba(37, 99, 235, 0.45)', flexShrink: 0,
            }}
          >
            <Icons.Factory size={22} />
          </div>
          <div>
            <div style={{ color: '#ffffff', fontWeight: 800, fontSize: 16.5, lineHeight: 1.2 }}>
              الأنصار ERP
            </div>
            <div style={{ fontSize: 11, color: '#93c5fd', marginTop: 2, fontWeight: 600 }}>
              {roleLabel}
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, padding: '12px', overflowY: 'auto' }}>
          {visibleGroups.map((group) => (
            <div key={group.title} style={{ marginBottom: 14 }}>
              <div
                style={{
                  fontSize: 10.5, fontWeight: 700, color: 'rgba(148, 163, 184, 0.62)',
                  padding: '4px 10px 6px', letterSpacing: 0.3,
                }}
              >
                {group.title}
              </div>
              {group.items.map((item) => {
                const IconComponent = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.exact}
                    onClick={() => {
                      if (window.innerWidth <= 960) setSidebarOpen(false);
                    }}
                    className={({ isActive }) => `sidebar-nav-link ${isActive ? 'active' : ''}`}
                  >
                    <IconComponent size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid rgba(148, 163, 184, 0.14)' }}>
          <button
            onClick={handleLogout}
            style={{
              width: '100%', justifyContent: 'flex-start',
              background: 'rgba(248, 113, 113, 0.12)', color: '#fca5a5',
              border: '1px solid rgba(248, 113, 113, 0.22)', padding: '9px 12px', fontSize: 13,
            }}
          >
            <Icons.LogOut size={16} />
            <span>تسجيل الخروج</span>
          </button>
          <div style={{ textAlign: 'center', fontSize: 10.5, color: 'rgba(148, 163, 184, 0.6)', marginTop: 8 }}>
            Al-Ansar MES • v6.0 •{' '}
            <NavLink to="/developer" style={{ color: '#93c5fd', textDecoration: 'none', fontWeight: 700 }}>
              إسلام عباس
            </NavLink>
          </div>
        </div>
      </aside>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <header className="app-header">
          <div className="header-brand-wrap">
            <button
              onClick={() => setSidebarOpen((s) => !s)}
              className="btn-ghost btn-icon"
              aria-label="تبديل القائمة الجانبية"
              style={{ border: '1px solid var(--border)', flexShrink: 0 }}
            >
              <Icons.Menu size={18} />
            </button>
            <div className="header-title-box">
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
                الأنصار ERP • {roleLabel}
              </div>
              <div className="page-title-text">
                {pageTitle}
              </div>
            </div>
          </div>

          <form onSubmit={handleQuickLookup} className="header-lookup">
            <div className="input-with-icon header-lookup-input">
              <span className="input-icon"><Icons.Search size={14} /></span>
              <input
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value)}
                placeholder="انتقال سريع برقم الأمر..."
                style={{ padding: '7px 32px 7px 10px', fontSize: 12.5, borderRadius: 999, background: 'var(--bg-subtle)' }}
              />
            </div>
            {lookupError && <span style={{ fontSize: 11.5, color: 'var(--danger)', fontWeight: 700, whiteSpace: 'nowrap' }}>{lookupError}</span>}
          </form>

          <div className="header-actions">
            <NotificationBell />

            <button
              onClick={toggleTheme}
              className="theme-toggle"
              title={theme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'}
              aria-label="تبديل المظهر"
            >
              {theme === 'light' ? <Icons.Moon size={17} /> : <Icons.Sun size={17} />}
            </button>

            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                onClick={() => setUserMenuOpen((s) => !s)}
                style={{ background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, padding: '4px 6px', borderRadius: 10 }}
              >
                <div
                  style={{
                    width: 34, height: 34, borderRadius: 10,
                    background: 'linear-gradient(135deg, var(--brand-600), var(--brand-800))',
                    color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 12, fontWeight: 800, flexShrink: 0,
                  }}
                >
                  {initials}
                </div>
                <div className="header-user-info" style={{ textAlign: 'right', lineHeight: 1.2 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {user?.full_name || user?.username}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'var(--brand-600)', fontWeight: 700 }}>
                    {roleLabel}
                  </div>
                </div>
                <Icons.ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
              </button>

              {userMenuOpen && (
                <div
                  className="modal-pop"
                  style={{
                    position: 'absolute', top: 'calc(100% + 8px)', left: 0,
                    background: 'var(--bg-card)', border: '1px solid var(--border)',
                    borderRadius: 12, boxShadow: 'var(--shadow-lg)', minWidth: 220, padding: 6, zIndex: 100,
                  }}
                >
                  <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{user?.full_name || user?.username}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11.5, marginTop: 2 }}>
                      @{user?.username} • {roleLabel}
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    style={{
                      width: '100%', justifyContent: 'flex-start', background: 'transparent',
                      color: 'var(--danger)', padding: '9px 12px', marginTop: 4, fontSize: 13,
                    }}
                  >
                    <Icons.LogOut size={16} />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="app-main">
          <div key={location.pathname} className="container fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
