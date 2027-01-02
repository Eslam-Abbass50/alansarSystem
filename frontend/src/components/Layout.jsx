import { useState, useEffect, useRef } from 'react';
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import { canAccessPath, getRoleLabel, isFactoryGM } from '../utils/roles.js';
import NotificationBell from './NotificationBell.jsx';
import { Icons } from './Icons.jsx';

const SUBNAV_GROUPS = [
  {
    match: (p) => p.startsWith('/prod-mgmt'),
    label: 'مديول الإنتاج',
    items: [
      { path: '/prod-mgmt', label: 'لوحة الإنتاج والأوردرات الجديدة', icon: Icons.Factory, exact: true },
      { path: '/prod-mgmt/film', label: 'الفيلم', icon: Icons.Film },
      { path: '/prod-mgmt/print', label: 'الطباعة', icon: Icons.Printer },
      { path: '/prod-mgmt/lamination', label: 'التبطين', icon: Icons.Layers },
      { path: '/prod-mgmt/slitter', label: 'السليتر', icon: Icons.Sliders },
      { path: '/prod-mgmt/cutting', label: 'التقطيع', icon: Icons.Scissors },
      { path: '/prod-mgmt/tracking', label: 'المتابعة', icon: Icons.Activity },
      { path: '/prod-mgmt/waste', label: 'الهالك', icon: Icons.Recycle },
      { path: '/prod-mgmt/reports', label: 'التقارير', icon: Icons.FileSpreadsheet },
      { path: '/film-plan', label: 'خطة الفيلم', icon: Icons.Sliders },
      { path: '/film-recipes', label: 'خلطات الفيلم', icon: Icons.Sparkles },
    ],
  },
  {
    match: (p) =>
      p.startsWith('/quality') ||
      p.startsWith('/center') ||
      p.startsWith('/archive') ||
      p.startsWith('/orders') ||
      p === '/waste',
    label: 'مديول الجودة',
    items: [
      { path: '/quality', label: 'لوحة الجودة وخطة الطباعة', icon: Icons.Shield, exact: true },
      { path: '/center', label: 'خط السنتر (CENTER)', icon: Icons.Layers },
      { path: '/archive', label: 'خط الأستاك (الأرشيف)', icon: Icons.Archive },
      { path: '/departments', label: 'شاشات الأقسام والمخزن', icon: Icons.Factory },
      { path: '/waste', label: 'معرفة الهالك', icon: Icons.Recycle },
    ],
  },
  {
    match: (p) => p.startsWith('/film-plan') || p.startsWith('/film-recipes') || p.startsWith('/departments'),
    label: 'مديول الإنتاج',
    items: [
      { path: '/prod-mgmt', label: 'لوحة الإنتاج', icon: Icons.Factory, exact: true },
      { path: '/film-plan', label: 'خطة الفيلم', icon: Icons.Sliders },
      { path: '/film-recipes', label: 'أرشيف خلطات الفيلم', icon: Icons.Sparkles },
      { path: '/departments', label: 'شاشات الأقسام والمخزن', icon: Icons.Layers },
    ],
  },
  {
    match: (p) => p.startsWith('/users') || p.startsWith('/pricing') || p.startsWith('/import'),
    label: 'مديول المستخدمين والإدارة',
    items: [
      { path: '/users', label: 'المستخدمين والصلاحيات', icon: Icons.Users },
      { path: '/pricing', label: 'معرفة الأسعار', icon: Icons.Dollar, gmOnly: true },
      { path: '/import', label: 'استيراد الإكسل', icon: Icons.FileSpreadsheet, gmOnly: true },
      { path: '/developer', label: 'مطور النظام', icon: Icons.Code },
    ],
  },
];

function getPageTitle(pathname) {
  if (pathname === '/') return 'مركز المديولات الرئيسي';
  if (pathname === '/prod-mgmt') return 'مديول الإنتاج — الأوردرات الجديدة والتشغيل';
  if (pathname === '/prod-mgmt/film') return 'قسم إنتاج الفيلم';
  if (pathname === '/prod-mgmt/print') return 'قسم إنتاج الطباعة';
  if (pathname === '/prod-mgmt/lamination') return 'قسم إنتاج التبطين';
  if (pathname === '/prod-mgmt/slitter') return 'قسم إنتاج السليتر';
  if (pathname === '/prod-mgmt/cutting') return 'قسم إنتاج التقطيع';
  if (pathname === '/prod-mgmt/tracking') return 'متابعة الأوردرات (Timeline)';
  if (pathname === '/prod-mgmt/waste') return 'هالك الإنتاج والورديات';
  if (pathname === '/prod-mgmt/reports') return 'تقارير الإنتاج اليومية والأسبوعية';
  if (pathname === '/quality') return 'مديول الجودة وخطة الطباعة';
  if (pathname === '/it') return 'مديول تكنولوجيا المعلومات والصيانة (IT)';
  if (pathname === '/hr') return 'مديول الموارد البشرية والبصمة (HR)';
  if (pathname === '/center') return 'أوامر خط السنتر (CENTER)';
  if (pathname === '/center/new') return 'أمر سنتر جديد';
  if (pathname.startsWith('/center/')) return 'تفاصيل أمر السنتر';
  if (pathname === '/orders') return 'أوامر التشغيل النشطة';
  if (pathname === '/orders/new') return 'أمر تشغيل جديد';
  if (pathname.startsWith('/orders/')) return 'تفاصيل أمر التشغيل';
  if (pathname === '/film-recipes') return 'أرشيف خلطات الفيلم';
  if (pathname === '/film-plan') return 'خطة الفيلم والخلطات المعتمدة';
  if (pathname === '/departments') return 'شاشات الأقسام الستة والمخزن';
  if (pathname === '/waste') return 'معرفة الهالك والعجز والزيادة';
  if (pathname === '/pricing') return 'معرفة الأسعار (أستاك / سنتر)';
  if (pathname === '/calculators') return 'مديول الآلة الحاسبة الهندسية';
  if (pathname === '/archive') return 'خط الأستاك — الأرشيف السنوي';
  if (pathname === '/archive/new') return 'أمر أستاك جديد — اختيار العميل';
  if (pathname === '/archive/new/form') return 'بيانات أمر الأستاك';
  if (pathname.startsWith('/archive/')) return 'تفاصيل أمر الأستاك';
  if (pathname.startsWith('/customers')) return 'مديول العملاء وسجلات السحب';
  if (pathname === '/import') return 'مركز استيراد ملفات الإكسل';
  if (pathname === '/users') return 'مديول المستخدمين والصلاحيات';
  if (pathname === '/developer') return 'مطور النظام — إسلام عباس رمضان';
  return 'الأنصار ERP';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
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
  const isHome = location.pathname === '/';

  const activeSubnav = !isHome
    ? SUBNAV_GROUPS.find((g) => g.match(location.pathname))
    : null;

  const visibleSubnavItems = activeSubnav
    ? activeSubnav.items.filter((item) => {
        if (item.gmOnly && !isFactoryGM(user)) return false;
        return canAccessPath(user, item.path);
      })
    : [];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)' }}>
      {/* Top Command Bar — No Sidebar! */}
      <header className="app-header">
        <div className="header-brand-wrap">
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              flexShrink: 0,
            }}
            title="العودة إلى صفحة المديولات الرئيسية"
          >
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 16px rgba(37, 99, 235, 0.38)',
              }}
            >
              <Icons.Factory size={21} />
            </div>
          </Link>

          <div className="header-title-box">
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>
              الأنصار ERP • {roleLabel}
            </div>
            <div className="page-title-text">{pageTitle}</div>
          </div>

          {!isHome && (
            <Link
              to="/"
              className="btn-secondary btn-sm no-print"
              style={{
                marginRight: 6,
                borderRadius: 999,
                padding: '6px 13px',
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              <Icons.Grid size={14} />
              <span>المديولات</span>
            </Link>
          )}
        </div>

        <form onSubmit={handleQuickLookup} className="header-lookup no-print">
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

        <div className="header-actions no-print">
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
                  borderRadius: 12, boxShadow: 'var(--shadow-lg)', minWidth: 225, padding: 6, zIndex: 100,
                }}
              >
                <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{user?.full_name || user?.username}</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: 11.5, marginTop: 2 }}>
                    @{user?.username} • {roleLabel}
                  </div>
                </div>
                <Link
                  to="/"
                  onClick={() => setUserMenuOpen(false)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                    marginTop: 4, fontSize: 13, color: 'var(--text-primary)', borderRadius: 8,
                    textDecoration: 'none',
                  }}
                >
                  <Icons.Grid size={15} />
                  <span>كل المديولات</span>
                </Link>
                <Link
                  to="/developer"
                  onClick={() => setUserMenuOpen(false)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px',
                    fontSize: 13, color: 'var(--text-primary)', borderRadius: 8,
                    textDecoration: 'none',
                  }}
                >
                  <Icons.Code size={15} />
                  <span>مطور النظام</span>
                </Link>
                <button
                  onClick={handleLogout}
                  style={{
                    width: '100%', justifyContent: 'flex-start', background: 'transparent',
                    color: 'var(--danger)', padding: '9px 12px', marginTop: 2, fontSize: 13,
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

      {/* Dynamic Contextual Module Sub-Navigation Bar */}
      {visibleSubnavItems.length > 0 && (
        <nav className="module-subnav no-print" aria-label={activeSubnav.label}>
          {visibleSubnavItems.map((item) => {
            const IconCmp = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                className={({ isActive }) => `module-subnav-link ${isActive ? 'active' : ''}`}
              >
                <IconCmp size={15} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}

      {/* Full-Width Main Content */}
      <main className="app-main" style={{ flex: 1 }}>
        <div key={location.pathname} className="container fade-in">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
