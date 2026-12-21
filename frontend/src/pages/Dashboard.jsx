import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getRoleLabel, normalizeRole, ROLE_META } from '../utils/roles.js';
import Loading from '../components/Loading.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import StatCard from '../components/StatCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { AnimatedNumber, ProgressRing } from '../components/Motion.jsx';
import { Icons } from '../components/Icons.jsx';

const STAGE_LABELS = {
  FILM: { label: 'الفيلم', color: '#3b82f6' },
  PRINT: { label: 'الطباعة', color: '#8b5cf6' },
  LAMINATION: { label: 'التبطين', color: '#06b6d4' },
  SLITTER: { label: 'السليتر', color: '#f59e0b' },
  CUTTING: { label: 'التقطيع', color: '#10b981' },
  WAREHOUSE: { label: 'المخزن', color: '#0f172a' },
};

export default function Dashboard() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const roleLabel = getRoleLabel(user?.role);
  const roleDesc = ROLE_META[role]?.description || '';

  const [data, setData] = useState(null);
  const [archiveYears, setArchiveYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/reports/dashboard'),
      api.get('/archive/years').catch(() => ({ data: [] })),
    ])
      .then(([dashRes, yearsRes]) => {
        setData(dashRes.data);
        setArchiveYears(yearsRes.data || []);
      })
      .catch((e) => setError(e.response?.data?.error || e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loading />;
  if (error) {
    return (
      <div className="alert alert-danger" style={{ padding: 20 }}>
        <Icons.AlertTriangle size={18} />
        <span>{error}</span>
      </div>
    );
  }
  if (!data) return null;

  const s = data.stats || {};
  const totalKg = Number(s.total_kg || 0);
  const totalArchiveOrders = archiveYears.reduce((sum, y) => sum + (y.count || 0), 0) || data.archive_total || 0;
  const currentYearArchive = archiveYears.find((y) => y.year === data.year)?.count || 0;
  const centerStats = (data.by_line || []).find((l) => l._id === 'CENTER') || { cnt: 0, kg: 0 };
  const stackStats = (data.by_line || []).find((l) => l._id === 'STACK') || { cnt: 0, kg: 0 };
  const completionRate = s.total_orders ? Math.round((s.completed / s.total_orders) * 100) : 0;

  const stageRows = Object.entries(STAGE_LABELS).map(([key, meta]) => {
    const found = (data.stage_stats || []).find((st) => st._id === key) || { good: 0, waste: 0, logs: 0 };
    return { key, ...meta, ...found };
  });
  const maxStageGood = Math.max(1, ...stageRows.map((r) => r.good || 0));

  return (
    <div>
      {/* Executive Hero Banner */}
      <div className="card hero-banner mb-4" style={{ padding: '26px 30px' }}>
        <div
          className="hero-orb"
          style={{ top: -70, left: -50, width: 240, height: 240, background: 'rgba(56, 189, 248, 0.25)' }}
        />
        <div
          className="hero-orb"
          style={{
            bottom: -90, right: '25%', width: 220, height: 220,
            background: 'rgba(59, 130, 246, 0.22)', animationDelay: '2.5s',
          }}
        />
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.13)',
                color: '#dbeafe',
                fontSize: 11.5,
                fontWeight: 700,
                marginBottom: 10,
              }}
            >
              <Icons.Sparkles size={13} />
              <span>لوحة {roleLabel} • سنة {data.year}</span>
            </div>
            <h1 style={{ fontSize: 25, marginBottom: 4, color: '#ffffff' }}>
              أهلاً {user?.full_name || user?.username}
            </h1>
            <p style={{ color: 'rgba(226, 232, 240, 0.85)', fontSize: 13.5, maxWidth: 620 }}>
              {roleDesc}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {role === 'FACTORY_GM' && (
              <Link to="/film-recipes">
                <button style={{ background: '#ffffff', color: '#1e3a8a', fontWeight: 700, padding: '10px 18px', boxShadow: '0 8px 20px rgba(15, 23, 42, 0.28)' }}>
                  <Icons.Sparkles size={16} />
                  <span>أرشيف خلطات الفيلم</span>
                </button>
              </Link>
            )}
            {(role === 'FACTORY_GM' || role === 'PRODUCTION_MANAGER') && (
              <Link to="/film-plan">
                <button style={{ background: role === 'PRODUCTION_MANAGER' ? '#ffffff' : 'rgba(255,255,255,0.14)', color: role === 'PRODUCTION_MANAGER' ? '#1e3a8a' : '#ffffff', border: '1px solid rgba(255,255,255,0.26)', fontWeight: 700, padding: '10px 18px' }}>
                  <Icons.Sliders size={16} />
                  <span>خطة الفيلم</span>
                </button>
              </Link>
            )}
            {role === 'QUALITY_MANAGER' && (
              <Link to="/calculators">
                <button style={{ background: '#ffffff', color: '#1e3a8a', fontWeight: 700, padding: '10px 18px' }}>
                  <Icons.Calculator size={16} />
                  <span>حاسبة وزن العينة والسمك</span>
                </button>
              </Link>
            )}
            {role === 'WAREHOUSE_MANAGER' && (
              <Link to="/departments">
                <button style={{ background: '#ffffff', color: '#1e3a8a', fontWeight: 700, padding: '10px 18px' }}>
                  <Icons.Warehouse size={16} />
                  <span>شاشة المخزن والاستلام</span>
                </button>
              </Link>
            )}
            {role === 'HR_MANAGER' && (
              <Link to="/hr">
                <button style={{ background: '#ffffff', color: '#1e3a8a', fontWeight: 700, padding: '10px 18px' }}>
                  <Icons.Fingerprint size={16} />
                  <span>شؤون الموظفين والبصمة</span>
                </button>
              </Link>
            )}
            {role !== 'WAREHOUSE_MANAGER' && role !== 'HR_MANAGER' && (
              <Link to="/departments">
                <button style={{ background: 'rgba(14, 165, 233, 0.24)', color: '#e0f2fe', border: '1px solid rgba(56, 189, 248, 0.35)' }}>
                  <Icons.Factory size={16} />
                  <span>الأقسام والمخزن</span>
                </button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid-4 mb-4 stagger-grid">
        <StatCard
          label={`أوامر التشغيل (${data.year})`}
          value={s.total_orders || 0}
          accent="brand"
          icon={<Icons.Orders size={20} />}
          hint={`سنتر: ${centerStats.cnt} • تشغيل أستاك: ${stackStats.cnt}`}
        />
        <StatCard
          label="قيد الانتظار والتنفيذ"
          value={(s.pending || 0) + (s.in_progress || 0)}
          accent="warning"
          icon={<Icons.Activity size={20} />}
          hint={`انتظار: ${s.pending || 0} • تنفيذ: ${s.in_progress || 0}`}
        />
        <StatCard
          label="إجمالي الكميات المجدولة"
          value={Math.round(totalKg)}
          suffix=" كجم"
          accent="info"
          icon={<Icons.Scale size={20} />}
          hint={`خطة الفيلم النشطة: ${data.film_plan_active || 0} بند`}
        />
        <StatCard
          label="خط الأستاك (الأرشيف)"
          value={totalArchiveOrders}
          accent="success"
          icon={<Icons.Archive size={20} />}
          hint={`${archiveYears.length} سنة مالية • ${data.year}: ${currentYearArchive} أمر`}
        />
      </div>

      {/* Middle Analytics Row */}
      <div className="grid-3 mb-4 stagger-grid">
        {/* Stage Production Bar Breakdown */}
        <div className="card">
          <div className="flex-between mb-3">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700 }}>
              <Icons.Factory size={17} style={{ color: 'var(--brand-600)' }} />
              <span>الإنتاج السليم بالأقسام الستة</span>
            </span>
            <Link to="/departments" style={{ fontSize: 12, fontWeight: 600 }}>تسجيل وردية ←</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            {stageRows.map((st) => {
              const wPct = st.good ? Math.max(6, Math.round((st.good / maxStageGood) * 100)) : 0;
              return (
                <div key={st.key}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{st.label}</span>
                    <span className="tabular-nums text-secondary" style={{ fontWeight: 700 }}>
                      {Number(st.good || 0).toLocaleString('ar-EG')} كجم
                      {st.waste > 0 && (
                        <span style={{ color: 'var(--danger)', fontSize: 11, marginRight: 6 }}>
                          (هالك {Number(st.waste).toLocaleString('ar-EG')})
                        </span>
                      )}
                    </span>
                  </div>
                  <div style={{ height: 7, borderRadius: 999, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${wPct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: st.color,
                        transition: 'width 700ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Completion Ring + Waste Overview */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div className="flex-between mb-2">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700 }}>
              <Icons.Recycle size={17} style={{ color: 'var(--success)' }} />
              <span>مؤشر الإنجاز والهالك</span>
            </span>
            {role !== 'WAREHOUSE_MANAGER' && (
              <Link to="/waste" style={{ fontSize: 12, fontWeight: 600 }}>معرفة الهالك ←</Link>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '8px 0', flexWrap: 'wrap' }}>
            <ProgressRing percent={completionRate} size={86} stroke={8} color="var(--brand-600)" label="إنجاز" />
            <div style={{ flex: '1 1 160px', minWidth: 0 }}>
              <div className="text-muted" style={{ fontSize: 12 }}>الأوامر المكتملة</div>
              <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 800, color: 'var(--success)' }}>
                <AnimatedNumber value={s.completed || 0} /> <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>من {s.total_orders || 0}</span>
              </div>
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <div className="text-muted" style={{ fontSize: 12 }}>سجلات الهالك المسجلة</div>
                <div className="tabular-nums" style={{ fontSize: 15, fontWeight: 700, color: 'var(--danger)' }}>
                  <AnimatedNumber value={Math.round(data.waste_summary?.total_waste || 0)} suffix=" كجم" />
                  <span className="text-muted" style={{ fontSize: 11.5, marginRight: 6 }}>
                    ({data.waste_summary?.count || 0} أمر)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, marginTop: 8 }}>
            {(role === 'FACTORY_GM' || role === 'QUALITY_MANAGER') && (
              <Link to="/calculators" className="btn-secondary btn-sm" style={{ justifyContent: 'center' }}>
                <Icons.Calculator size={14} />
                <span>وزن العينة</span>
              </Link>
            )}
            {role === 'FACTORY_GM' && (
              <Link to="/pricing" className="btn-secondary btn-sm" style={{ justifyContent: 'center' }}>
                <Icons.Dollar size={14} />
                <span>معرفة الأسعار</span>
              </Link>
            )}
          </div>
        </div>

        {/* Quick Operations Navigation */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, marginBottom: 14 }}>
            <Icons.Zap size={17} style={{ color: 'var(--brand-600)' }} />
            <span>اختصارات التشغيل السريع</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              ...(role === 'FACTORY_GM' ? [{ to: '/film-recipes', icon: Icons.Sparkles, label: 'أرشيف خلطات الفيلم', primary: true }] : []),
              ...(role === 'FACTORY_GM' || role === 'PRODUCTION_MANAGER' || role === 'WAREHOUSE_MANAGER' ? [{ to: '/film-plan', icon: Icons.Sliders, label: 'خطة الفيلم', badge: `${data.film_plan_active || 0} مجدول`, primary: role === 'PRODUCTION_MANAGER' }] : []),
              ...(role === 'FACTORY_GM' || role === 'QUALITY_MANAGER' ? [{ to: '/calculators', icon: Icons.Calculator, label: 'حاسبة وزن العينة والسمك', primary: role === 'QUALITY_MANAGER' }] : []),
              ...(role === 'FACTORY_GM' || role === 'PRODUCTION_MANAGER' || role === 'QUALITY_MANAGER' ? [{ to: '/waste', icon: Icons.Recycle, label: 'معرفة الهالك والعجز/الزيادة' }] : []),
              ...(role === 'FACTORY_GM' || role === 'QUALITY_MANAGER' || role === 'WAREHOUSE_MANAGER' ? [{ to: '/customers', icon: Icons.Users, label: 'العملاء وسجلات السحب' }] : []),
              ...(role === 'FACTORY_GM' || role === 'HR_MANAGER' ? [{ to: '/hr', icon: Icons.Fingerprint, label: 'الموارد البشرية والبصمة', primary: role === 'HR_MANAGER' }] : []),
              ...(role === 'FACTORY_GM' ? [{ to: '/users', icon: Icons.User, label: 'إدارة المدراء والصلاحيات' }] : []),
            ].map((item) => {
              const IconCmp = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={item.primary ? 'btn' : 'btn-secondary'}
                  style={{ justifyContent: 'space-between', padding: '9px 13px', borderRadius: 'var(--radius)' }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <IconCmp size={15} />
                    <span>{item.label}</span>
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {item.badge && (
                      <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: 'rgba(255,255,255,0.2)' }}>
                        {item.badge}
                      </span>
                    )}
                    <Icons.ChevronLeft size={15} />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Urgent Orders Strip if any */}
      {data.urgent_orders?.length > 0 && (
        <div className="card mb-4" style={{ borderRight: '4px solid var(--warning)' }}>
          <div className="flex-between mb-2">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--warning)', fontWeight: 800 }}>
              <Icons.Zap size={17} />
              <span>أوامر مستعجلة تتطلب متابعة فورية ({data.urgent_orders.length})</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {data.urgent_orders.map((u) => (
              <Link
                key={u.id}
                to={u.line_type === 'CENTER' ? `/center/${u.id}` : `/orders/${u.id}`}
                style={{
                  padding: '8px 14px',
                  borderRadius: 10,
                  background: 'var(--warning-soft)',
                  border: '1px solid var(--warning-border)',
                  color: 'var(--text-primary)',
                  fontSize: 12.5,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <strong className="tabular-nums" style={{ color: 'var(--warning)' }}>#{u.order_code}</strong>
                <span>{u.product_name}</span>
                <span className="text-muted">({u.customer_id?.trade_name || u.customer_name_snapshot || '—'})</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Orders */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.Orders size={18} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>أحدث أوامر التشغيل ({data.year})</h3>
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <Link to="/center" style={{ fontSize: 13, fontWeight: 600 }}>السنتر ←</Link>
            <Link to="/archive" style={{ fontSize: 13, fontWeight: 600 }}>خط الأستاك (الأرشيف) ←</Link>
          </div>
        </div>

        {data.recent_orders.length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              title="لا توجد أوامر في هذه السنة بعد"
              description="ابدأ بإنشاء أمر سنتر أو أستاك أو استيراد البيانات من ملف الإكسل."
              action={
                <Link to="/center/new">
                  <button className="btn">
                    <Icons.Plus size={16} />
                    <span>إنشاء أول أمر</span>
                  </button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>الكود</th>
                  <th>الخط</th>
                  <th>الصنف</th>
                  <th>العميل</th>
                  <th>الكمية</th>
                  <th>الحالة</th>
                  <th style={{ width: 90 }}></th>
                </tr>
              </thead>
              <tbody>
                {data.recent_orders.map((o) => (
                  <tr key={o.id}>
                    <td className="tabular-nums">
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong>
                    </td>
                    <td>
                      <span className="badge badge-BRAND">{o.line_type === 'CENTER' ? 'سنتر' : 'أستاك'}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{o.product_name}</td>
                    <td className="text-secondary">{o.customer_id?.trade_name || o.customer_name_snapshot || '—'}</td>
                    <td className="tabular-nums">{Number(o.ordered_qty_kg || 0).toLocaleString('ar-EG')} كجم</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td style={{ textAlign: 'left' }}>
                      <Link to={o.line_type === 'CENTER' ? `/center/${o.id}` : `/orders/${o.id}`}>
                        <button className="btn-secondary btn-sm">
                          <Icons.Eye size={14} />
                          <span>فتح</span>
                        </button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
