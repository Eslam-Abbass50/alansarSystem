import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { canAccessPath, getRoleLabel, normalizeRole, ROLE_META } from '../utils/roles.js';
import { AnimatedNumber } from '../components/Motion.jsx';
import { Icons } from '../components/Icons.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const roleLabel = getRoleLabel(user?.role);
  const roleDesc = ROLE_META[role]?.description || '';

  const [stats, setStats] = useState({
    prod: null,
    quality: null,
    it: null,
    hr: null,
    dash: null,
    archiveCount: 0,
  });

  useEffect(() => {
    Promise.all([
      api.get('/reports/dashboard').catch(() => ({ data: null })),
      api.get('/archive/years').catch(() => ({ data: [] })),
      api.get('/prod-mgmt/dashboard').catch(() => ({ data: null })),
      api.get('/quality/overview').catch(() => ({ data: null })),
      api.get('/hr/overview').catch(() => ({ data: null })),
      api.get('/it/overview').catch(() => ({ data: null })),
    ]).then(([dashRes, archYearsRes, prodRes, qualRes, hrRes, itRes]) => {
      const totalArch = (archYearsRes.data || []).reduce((sum, y) => sum + (y.count || 0), 0);
      setStats({
        dash: dashRes.data,
        archiveCount: totalArch,
        prod: prodRes.data?.kpis || null,
        quality: qualRes.data || null,
        hr: hrRes.data?.kpis || null,
        it: itRes.data || null,
      });
    });
  }, []);

  const MODULES = [
    {
      key: 'production',
      title: 'مديول الإنتاج',
      enTitle: 'Production Management',
      to: '/prod-mgmt',
      icon: Icons.Factory,
      gradient: 'linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)',
      color: '#2563eb',
      shadow: 'rgba(37, 99, 235, 0.42)',
      badge: stats.prod?.pending_decision_count > 0
        ? `${stats.prod.pending_decision_count} أوردر جديد بانتظار القرار`
        : 'متابعة حية',
      badgeHighlight: (stats.prod?.pending_decision_count || 0) > 0,
      desc: 'الأوردرات الجديدة من السنتر والأستاك تلقائياً، قرار التشغيل وتوجيه المسار (رولات / تقطيع)، أقسام الإنتاج الخمسة، الورديات والهالك اليومي والتقارير.',
      metrics: [
        { label: 'إنتاج اليوم', value: `${Math.round(stats.prod?.produced_today_kg || 0)} كجم` },
        { label: 'تحت التشغيل', value: stats.prod?.in_progress_orders ?? '—' },
      ],
      quickLinks: [
        { label: 'الفيلم', to: '/prod-mgmt/film' },
        { label: 'الطباعة', to: '/prod-mgmt/print' },
        { label: 'التبطين', to: '/prod-mgmt/lamination' },
        { label: 'السليتر', to: '/prod-mgmt/slitter' },
        { label: 'التقطيع', to: '/prod-mgmt/cutting' },
      ],
    },
    {
      key: 'quality',
      title: 'مديول الجودة',
      enTitle: 'Quality & Print Plan',
      to: '/quality',
      icon: Icons.Shield,
      gradient: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
      color: '#059669',
      shadow: 'rgba(5, 150, 105, 0.42)',
      badge: 'سنتر • أستاك • خطة الطباعة',
      desc: 'متابعة وتعديل وإضافة أوردرات السنتر والأستاك بكل تفاصيلها، إدارة خطة الطباعة، تعليمات ومعايير الجودة (SOPs)، والرقابة على الهالك.',
      metrics: [
        { label: 'السنتر', value: stats.quality?.center_orders ?? '—' },
        { label: 'الأستاك', value: stats.quality?.stack_orders ?? stats.archiveCount ?? '—' },
      ],
      quickLinks: [
        { label: 'السنتر', to: '/center' },
        { label: 'الأستاك', to: '/archive' },
        { label: 'خطة الطباعة', to: '/quality' },
        { label: 'الهالك', to: '/waste' },
      ],
    },
    {
      key: 'customers',
      title: 'مديول العملاء',
      enTitle: 'Customers & Ledgers',
      to: '/customers',
      icon: Icons.Users,
      gradient: 'linear-gradient(135deg, #0284c7 0%, #38bdf8 100%)',
      color: '#0284c7',
      shadow: 'rgba(2, 132, 199, 0.4)',
      badge: 'العملاء المعتمدون وسجل السحب',
      desc: 'دليل العملاء المعتمدين، بيانات الفواتير والمندوبين، أرشيف أوامر كل عميل عبر السنوات المالية، وسجلات السحب والكميات المسحوبة.',
      metrics: [
        { label: 'أرشيف الأوامر', value: stats.archiveCount || '—' },
        { label: 'حالة الدليل', value: 'محدّث' },
      ],
      quickLinks: [
        { label: 'العملاء المعتمدون', to: '/customers' },
        { label: 'أرشيف الأستاك', to: '/archive' },
      ],
    },
    {
      key: 'calculators',
      title: 'مديول الآلة الحاسبة',
      enTitle: 'Engineering Calculators',
      to: '/calculators',
      icon: Icons.Calculator,
      gradient: 'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)',
      color: '#d97706',
      shadow: 'rgba(217, 119, 6, 0.4)',
      badge: 'حسابات فنية دقيقة',
      desc: 'حاسبة وزن العينة والكيس، حساب السمك العكسي بالميكرون، طول الرول بالمتر، وكثافات جميع الخامات (LDPE / HDPE / PET / BOPP / CPP / PA).',
      metrics: [
        { label: 'المعادلات', value: '3 رئيسية' },
        { label: 'الخامات', value: '7 قياسية' },
      ],
      quickLinks: [
        { label: 'فتح الحاسبة', to: '/calculators' },
      ],
    },
    {
      key: 'users',
      title: 'مديول المستخدمين',
      enTitle: 'Users & Permissions',
      to: '/users',
      icon: Icons.Lock,
      gradient: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
      color: '#1e3a8a',
      shadow: 'rgba(30, 58, 138, 0.42)',
      badge: 'الأدوار والصلاحيات',
      desc: 'إدارة حسابات المدراء والمشرفين (المدير العام، الإنتاج، الجودة، المخزن، HR، IT، ومسؤولي المراحل والورديات) مع التحكم الكامل بالصلاحيات.',
      metrics: [
        { label: 'الأدوار', value: '8 أدوار' },
        { label: 'الحماية', value: 'RBAC + JWT' },
      ],
      quickLinks: [
        { label: 'إدارة الحسابات', to: '/users' },
        ...(role === 'FACTORY_GM' ? [{ label: 'الأسعار', to: '/pricing' }, { label: 'استيراد الإكسل', to: '/import' }] : []),
      ],
    },
    {
      key: 'hr',
      title: 'مديول الموارد البشرية (HR)',
      enTitle: 'HR, Attendance & Biometric',
      to: '/hr',
      icon: Icons.Fingerprint,
      gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
      color: '#7c3aed',
      shadow: 'rgba(124, 58, 237, 0.42)',
      badge: 'مرتبط بجهاز البصمة',
      desc: 'ملفات الموظفين، ربط ومزامنة أجهزة البصمة (ZKTeco / USB / Excel)، الحضور والانصراف والغياب والتأخير والإضافي، الإجازات، السلف، ومسيرات الرواتب.',
      metrics: [
        { label: 'موظفين نشطين', value: stats.hr?.total_active ?? '—' },
        { label: 'حضور اليوم', value: stats.hr?.present_today ?? '—' },
      ],
      quickLinks: [
        { label: 'ملفات الموظفين', to: '/hr' },
        { label: 'البصمة والرواتب', to: '/hr' },
      ],
    },
    {
      key: 'it',
      title: 'مديول IT والصيانة',
      enTitle: 'IT Assets & Maintenance',
      to: '/it',
      icon: Icons.Monitor,
      gradient: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
      color: '#4f46e5',
      shadow: 'rgba(79, 70, 229, 0.42)',
      badge: stats.it?.open_tickets > 0 ? `${stats.it.open_tickets} بلاغ صيانة مفتوح` : 'الأصول والدعم الفني',
      badgeHighlight: (stats.it?.open_tickets || 0) > 0,
      desc: 'إدارة أصول وأجهزة IT (أجهزة كمبيوتر، طابعات، كاميرات، شبكات، بصمة)، تذاكر الدعم الفني والأعطال، الصيانة الدورية، والنسخ الاحتياطي وأمان النظام.',
      metrics: [
        { label: 'الأجهزة المسجلة', value: stats.it?.total_assets ?? '—' },
        { label: 'صيانة مستحقة', value: stats.it?.due_maintenance ?? '—' },
      ],
      quickLinks: [
        { label: 'الأصول', to: '/it' },
        { label: 'تذاكر الأعطال', to: '/it' },
        { label: 'النسخ الاحتياطي', to: '/it' },
      ],
    },
  ];

  const visibleModules = MODULES.filter((m) => canAccessPath(user, m.to));

  const todayStr = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div>
      {/* Ultra-Animated Executive Hero */}
      <section className="hub-hero">
        <div className="hub-grid-pattern" />
        <div className="hub-orb-a" />
        <div className="hub-orb-b" />

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 24,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: '1 1 360px', minWidth: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 14px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.24)',
                fontSize: 12,
                fontWeight: 700,
                color: '#dbeafe',
                marginBottom: 14,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#34d399',
                  boxShadow: '0 0 10px #34d399',
                  animation: 'pulseDot 1.8s ease-in-out infinite',
                }}
              />
              <span>{todayStr}</span>
              <span>•</span>
              <span>{roleLabel}</span>
            </div>

            <h1 style={{ fontSize: 32, color: '#ffffff', margin: '0 0 8px', lineHeight: 1.28 }}>
              مرحباً {user?.full_name || user?.username} 👋
            </h1>
            <p style={{ color: 'rgba(226, 232, 240, 0.9)', fontSize: 14.5, maxWidth: 660, lineHeight: 1.75 }}>
              {roleDesc || 'منظومة الأنصار ERP المتكاملة — اختر المديول المطلوب للبدء فوراً في متابعة الإنتاج، الجودة، العملاء، الموارد البشرية، وتكنولوجيا المعلومات.'}
            </p>
          </div>

          {/* Floating Animated Brand Emblem */}
          <div
            className="hub-logo-float"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '18px 22px',
              borderRadius: 20,
              background: 'rgba(255, 255, 255, 0.1)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              boxShadow: '0 18px 38px rgba(2, 6, 23, 0.35)',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11.5, color: '#bfdbfe', fontWeight: 600 }}>المديولات المتاحة</div>
              <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: '#ffffff', lineHeight: 1.1 }}>
                <AnimatedNumber value={visibleModules.length} />
              </div>
            </div>
            <div style={{ width: 1, height: 42, background: 'rgba(255,255,255,0.22)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 11.5, color: '#bfdbfe', fontWeight: 600 }}>الأوامر المؤرشفة</div>
              <div className="tabular-nums" style={{ fontSize: 30, fontWeight: 900, color: '#7dd3fc', lineHeight: 1.1 }}>
                <AnimatedNumber value={stats.archiveCount || 0} />
              </div>
            </div>
            {stats.prod && (
              <>
                <div style={{ width: 1, height: 42, background: 'rgba(255,255,255,0.22)' }} />
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 11.5, color: '#bfdbfe', fontWeight: 600 }}>إنتاج اليوم</div>
                  <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 900, color: '#6ee7b7', lineHeight: 1.1 }}>
                    <AnimatedNumber value={Math.round(stats.prod.produced_today_kg || 0)} suffix=" ك" />
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Section Title */}
      <div className="flex-between mb-3" style={{ padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icons.Grid size={20} style={{ color: 'var(--brand-600)' }} />
          <h2 style={{ margin: 0, fontSize: 19 }}>مديولات نظام الأنصار ERP</h2>
        </div>
        <span className="text-muted" style={{ fontSize: 12.5 }}>
          اضغط على أي مديول للدخول مباشرة
        </span>
      </div>

      {/* Animated Modules Grid */}
      <div className="modules-grid mb-6">
        {visibleModules.map((mod) => {
          const IconCmp = mod.icon;
          return (
            <div
              key={mod.key}
              className="module-card"
              style={{
                '--mod-gradient': mod.gradient,
                '--mod-color': mod.color,
                '--mod-shadow': mod.shadow,
              }}
            >
              <Link
                to={mod.to}
                style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div className="flex-between" style={{ alignItems: 'flex-start', gap: 12 }}>
                  <div className="module-card-icon">
                    <IconCmp size={27} />
                  </div>
                  <span
                    className="badge"
                    style={{
                      background: mod.badgeHighlight ? 'rgba(239, 68, 68, 0.14)' : `${mod.color}14`,
                      color: mod.badgeHighlight ? '#dc2626' : mod.color,
                      borderColor: mod.badgeHighlight ? 'rgba(239, 68, 68, 0.3)' : `${mod.color}30`,
                      fontSize: 11,
                    }}
                  >
                    {mod.badgeHighlight && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: '#dc2626',
                          animation: 'pulseDot 1.6s infinite',
                        }}
                      />
                    )}
                    <span>{mod.badge}</span>
                  </span>
                </div>

                <div>
                  <h3 style={{ margin: '0 0 2px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {mod.title}
                  </h3>
                  <div style={{ fontSize: 11.5, color: mod.color, fontWeight: 700, marginBottom: 8 }}>
                    {mod.enTitle}
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                    {mod.desc}
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {mod.metrics.map((mt) => (
                    <div
                      key={mt.label}
                      style={{
                        padding: '8px 11px',
                        borderRadius: 11,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div className="text-muted" style={{ fontSize: 11 }}>{mt.label}</div>
                      <div className="tabular-nums" style={{ fontSize: 15, fontWeight: 800, color: mod.color }}>
                        {mt.value}
                      </div>
                    </div>
                  ))}
                </div>
              </Link>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  paddingTop: 12,
                  borderTop: '1px dashed var(--border)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                  {mod.quickLinks.map((ql) => (
                    <Link
                      key={ql.label}
                      to={ql.to}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border)',
                        color: 'var(--text-secondary)',
                        textDecoration: 'none',
                      }}
                    >
                      {ql.label}
                    </Link>
                  ))}
                </div>

                <Link
                  to={mod.to}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12.5,
                    fontWeight: 800,
                    color: mod.color,
                    textDecoration: 'none',
                  }}
                >
                  <span>دخول</span>
                  <Icons.ArrowLeft size={15} className="module-card-arrow" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer credit */}
      <div className="text-center text-muted" style={{ fontSize: 12, padding: '8px 0 18px' }}>
        Al-Ansar Plastic Factory ERP • v7.0 •{' '}
        <Link to="/developer" style={{ fontWeight: 700 }}>تطوير: إسلام عباس رمضان</Link>
      </div>
    </div>
  );
}
