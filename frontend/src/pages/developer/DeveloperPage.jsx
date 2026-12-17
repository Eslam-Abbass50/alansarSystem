import { Icons } from '../../components/Icons.jsx';

const SKILL_GROUPS = [
  {
    title: 'Backend & Security',
    color: '#2563eb',
    items: [
      'Node.js',
      'Express.js',
      'RESTful APIs',
      'API Design',
      'Middleware',
      'JWT',
      'bcryptjs',
      'Authentication & Authorization',
    ],
  },
  {
    title: 'Databases & Architecture',
    color: '#0891b2',
    items: [
      'MongoDB',
      'Mongoose ODM',
      'MySQL',
      'Sequelize ORM',
      'Database Design',
      'Query Optimization',
    ],
  },
  {
    title: 'DevOps & Engineering Tools',
    color: '#7c3aed',
    items: ['Git', 'GitHub', 'Postman', 'VS Code', 'React & Vite', 'SSE Real-time'],
  },
];

const EXPERIENCES = [
  {
    role: 'MEARN Stack Developer Intern',
    org: 'Information Technology Institute (ITI) — Beni Suef, Egypt',
    period: 'July 2025 – November 2025',
    badge: 'تدريب مكثف',
    color: '#1e3a8a',
    points: [
      'تطوير ونشر تطبيقات ويب متكاملة باستخدام Node.js وExpress مع عمليات CRUD كاملة لمشاريع متنوعة.',
      'تطبيق أنظمة مصادقة وحماية آمنة باستخدام bcryptjs لتشفير كلمات المرور وJWT لإدارة الجلسات.',
      'تصميم وإدارة قواعد بيانات علائقية باستخدام MySQL وSequelize ORM لبناء جداول مترابطة وضمان تكامل البيانات.',
      'التعاون ضمن فرق عمل متعددة التخصصات لتسليم حلول برمجية وفق المتطلبات والمواعيد المحددة.',
    ],
  },
  {
    role: 'Full-Stack Developer Intern',
    org: 'Route Academy',
    period: 'Sep 2022 – Jun 2023',
    badge: 'تدريب عملي',
    color: '#0284c7',
    points: [
      'تصميم وتنفيذ عدة مشاريع Backend باستخدام Node.js وExpress بعمليات CRUD كاملة.',
      'بناء أنظمة حماية وصلاحيات مستخدمين باستخدام bcryptjs وJWT.',
    ],
  },
];

const PROJECTS = [
  {
    title: 'Ansar Factory ERP System (الأنصار ERP)',
    tag: 'مشروع حالي • Full-Stack MERN',
    color: '#1e3a8a',
    featured: true,
    summary:
      'نظام تخطيط موارد متكامل لإدارة مصنع الأنصار للتغليف المرن: خط السنتر وخط الأستاك (الأرشيف السنوي 2014–2026)، 4 أدوار وظيفية، أرشيف خلطات الفيلم، خطة الفيلم، 6 أقسام إنتاجية، حساب الهالك والأسعار، حاسبة العينة، استيراد الإكسل، وإشعارات فورية.',
    stack: ['React', 'Node.js', 'Express', 'MongoDB', 'SSE', 'RBAC'],
  },
  {
    title: 'Blood Bank System (Algeria)',
    tag: 'Freelance Project',
    color: '#dc2626',
    summary:
      'نظام إدارة لبنك الدم بالجزائر لإدارة المتبرعين، تتبع مخزون الدم، طلبات الطوارئ، والإشعارات عبر مراكز تبرع متعددة مع صلاحيات JWT (مدير، مسؤول مركز، متبرع).',
    stack: ['Node.js', 'Express', 'REST APIs', 'JWT', 'RBAC'],
  },
  {
    title: 'E-Commerce Platform',
    tag: 'Full-Stack Web App',
    color: '#059669',
    summary:
      'منصة تجارة إلكترونية متكاملة تشمل كتالوج المنتجات، سلة التسوق، إدارة الطلبات، الدفع، Refresh Tokens، وصلاحيات متعددة للمستخدمين على MongoDB.',
    stack: ['MongoDB', 'Express', 'Node.js', 'JWT Refresh'],
  },
  {
    title: 'Transportation Service Platform',
    tag: 'Graduation Project',
    color: '#0284c7',
    summary:
      'منصة نقل وتوصيل ذكية (على غرار Uber/Careem) تربط السائقين بالركاب مع تتبع حي للرحلات والمواقع اللحظية عبر WebSocket.',
    stack: ['Node.js', 'WebSockets', 'Live Tracking', 'REST API'],
  },
  {
    title: 'Blog API Project',
    tag: 'Backend Engineering',
    color: '#7c3aed',
    summary:
      'واجهة برمجية كاملة للمقالات والتعليقات وإدارة المستخدمين على MongoDB & Mongoose مع بحث وفلترة لأكثر من 100 مقال وصلاحيات (Admin, Author, Reader).',
    stack: ['MongoDB', 'Mongoose', 'Search & Filter', 'RBAC'],
  },
  {
    title: 'Saraha Anonymous Messaging',
    tag: 'Backend API',
    color: '#d97706',
    summary:
      'منصة رسائل مجهولة الهوية تتيح استقبال الرسائل بأمان مع تسجيل المستخدمين، التحقق عبر البريد الإلكتروني، وإدارة الرسائل عبر MongoDB.',
    stack: ['Node.js', 'Express', 'JWT', 'Email Verification'],
  },
];

export default function DeveloperPage() {
  return (
    <div style={{ maxWidth: 1120, margin: '0 auto' }}>
      {/* Executive Developer Hero */}
      <div className="card hero-banner mb-4" style={{ padding: '32px 30px' }}>
        <div
          className="hero-orb"
          style={{ top: -80, left: -50, width: 250, height: 250, background: 'rgba(56, 189, 248, 0.25)' }}
        />
        <div
          className="hero-orb"
          style={{
            bottom: -95,
            right: '22%',
            width: 240,
            height: 240,
            background: 'rgba(59, 130, 246, 0.22)',
            animationDelay: '2.2s',
          }}
        />

        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 26,
            flexWrap: 'wrap',
          }}
        >
          {/* Portrait */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <div
              style={{
                width: 144,
                height: 144,
                borderRadius: 24,
                padding: 4,
                background: 'linear-gradient(135deg, #38bdf8 0%, #ffffff 55%, #60a5fa 100%)',
                boxShadow: '0 18px 40px rgba(15, 23, 42, 0.45)',
              }}
            >
              <img
                src="/developer-photo.jpg"
                alt="Eslam Abbass Ramadan"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: 'center 22%',
                  borderRadius: 20,
                  display: 'block',
                }}
              />
            </div>
            <span
              style={{
                position: 'absolute',
                bottom: -8,
                left: '50%',
                transform: 'translateX(-50%)',
                background: '#10b981',
                color: '#ffffff',
                fontSize: 11,
                fontWeight: 800,
                padding: '3px 12px',
                borderRadius: 999,
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.4)',
              }}
            >
              مطور ومصمم النظام
            </span>
          </div>

          {/* Identity & Summary */}
          <div style={{ flex: '1 1 320px', minWidth: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.14)',
                color: '#dbeafe',
                fontSize: 12,
                fontWeight: 700,
                marginBottom: 10,
              }}
            >
              <Icons.Code size={14} />
              <span>Backend & Full-Stack Developer • MEARN / MERN Stack</span>
            </div>

            <h1 style={{ color: '#ffffff', fontSize: 28, margin: '0 0 4px', lineHeight: 1.25 }}>
              إسلام عباس رمضان
              <span
                style={{
                  display: 'inline-block',
                  fontSize: 16,
                  fontWeight: 600,
                  color: '#93c5fd',
                  marginRight: 10,
                }}
              >
                (Eslam Abbass Ramadan)
              </span>
            </h1>

            <p
              style={{
                color: 'rgba(226, 232, 240, 0.9)',
                fontSize: 14,
                lineHeight: 1.75,
                margin: '10px 0 16px',
                maxWidth: 740,
              }}
            >
              مطور Backend وFull-Stack متخصص في بناء واجهات RESTful APIs، أنظمة المصادقة والصلاحيات الآمنة،
              وقواعد البيانات (MongoDB وMySQL) باستخدام Node.js وExpress.js وReact، مع خبرة عملية في
              تطوير أنظمة المصانع، المنصات الخدمية، والتطبيقات القابلة للتوسع.
            </p>

            {/* Quick Contact Pills */}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(255,255,255,0.12)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  padding: '6px 12px',
                  borderRadius: 10,
                  color: '#f8fafc',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <Icons.MapPin size={14} />
                <span>بني سويف، مصر</span>
              </span>

              <a
                href="tel:+201101870867"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#ffffff',
                  color: '#1e3a8a',
                  padding: '6px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                  direction: 'ltr',
                }}
              >
                <Icons.Phone size={14} />
                <span>+20 1101870867</span>
              </a>

              <a
                href="mailto:eslamabbass.r@gmail.com"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(255,255,255,0.15)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#ffffff',
                  padding: '6px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <Icons.Mail size={14} />
                <span>eslamabbass.r@gmail.com</span>
              </a>

              <a
                href="https://github.com/Eslam-Abbass50"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(15, 23, 42, 0.55)',
                  border: '1px solid rgba(255,255,255,0.24)',
                  color: '#e2e8f0',
                  padding: '6px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <Icons.Code size={14} />
                <span>GitHub</span>
                <Icons.ExternalLink size={12} />
              </a>

              <a
                href="https://linkedin.com/in/eslam-abbass-r"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(14, 165, 233, 0.28)',
                  border: '1px solid rgba(125, 211, 252, 0.45)',
                  color: '#ffffff',
                  padding: '6px 14px',
                  borderRadius: 10,
                  fontSize: 12.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <Icons.User size={14} />
                <span>LinkedIn</span>
                <Icons.ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Technical Skills */}
      <div className="mb-4">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <Icons.Sliders size={18} style={{ color: 'var(--brand-600)' }} />
          <h2 style={{ margin: 0, fontSize: 18 }}>المهارات التقنية (Technical Skills)</h2>
        </div>

        <div className="grid-3 stagger-grid">
          {SKILL_GROUPS.map((group) => (
            <div key={group.title} className="card" style={{ borderTop: `3px solid ${group.color}` }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15, color: group.color }}>{group.title}</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {group.items.map((skill) => (
                  <span
                    key={skill}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Experience & Education */}
      <div className="grid-2 mb-4 stagger-grid">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Icons.Activity size={18} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>الخبرة والتدريب العملي</h3>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {EXPERIENCES.map((exp) => (
              <div
                key={exp.role}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  borderRight: `4px solid ${exp.color}`,
                }}
              >
                <div className="flex-between" style={{ gap: 8, marginBottom: 4 }}>
                  <strong style={{ fontSize: 14.5, color: 'var(--text-primary)' }}>{exp.role}</strong>
                  <span className="badge badge-BRAND">{exp.badge}</span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brand-700)', marginBottom: 2 }}>
                  {exp.org}
                </div>
                <div className="text-muted" style={{ fontSize: 11.5, marginBottom: 8 }}>
                  {exp.period}
                </div>
                <ul style={{ margin: 0, paddingRight: 18, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {exp.points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Icons.Award size={18} style={{ color: 'var(--brand-600)' }} />
              <h3 style={{ margin: 0 }}>التعليم والشهادات</h3>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 12,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRight: '4px solid #059669',
                marginBottom: 14,
              }}
            >
              <strong style={{ fontSize: 15, display: 'block', marginBottom: 4 }}>
                بكالوريوس علوم الحاسب والذكاء الاصطناعي
              </strong>
              <div style={{ fontSize: 13, color: 'var(--brand-700)', fontWeight: 700 }}>
                Bachelor of Computer Science and AI — جامعة بني سويف
              </div>
              <div className="text-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                Sep 2019 – Jun 2023 • GPA: 2.7 / 4.0
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Icons.CheckCircle size={16} style={{ color: 'var(--success)' }} />
                <span>
                  <strong>MEARN Stack Development</strong> — ITI (2025)
                </span>
              </div>
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border)',
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Icons.CheckCircle size={16} style={{ color: 'var(--success)' }} />
                <span>
                  <strong>Full-Stack Web Development</strong> — Route Academy (2023)
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'linear-gradient(135deg, rgba(37,99,235,0.08), rgba(14,165,233,0.08))',
              border: '1px solid rgba(37,99,235,0.18)',
              fontSize: 13,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 4 }}>اللغات والتفرغ:</div>
            <div className="text-secondary">
              • العربية (اللغة الأم) • الإنجليزية (جيد — Good)
            </div>
            <div className="text-secondary" style={{ marginTop: 2 }}>
              • متاح للعمل عن بُعد (Remote) أو الانتقال (Relocation)
            </div>
          </div>
        </div>
      </div>

      {/* Key Projects */}
      <div className="card">
        <div className="flex-between mb-3">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.Sparkles size={18} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>أبرز المشاريع البرمجية (Key Projects)</h3>
          </div>
          <a
            href="https://github.com/Eslam-Abbass50"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <Icons.Code size={14} />
            <span>حساب GitHub</span>
            <Icons.ExternalLink size={12} />
          </a>
        </div>

        <div className="grid-3 stagger-grid">
          {PROJECTS.map((p) => (
            <div
              key={p.title}
              style={{
                padding: 16,
                borderRadius: 12,
                background: p.featured ? 'rgba(37, 99, 235, 0.05)' : 'var(--bg-subtle)',
                border: p.featured ? '1.5px solid rgba(37, 99, 235, 0.35)' : '1px solid var(--border)',
                borderTop: `4px solid ${p.color}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: p.color, marginBottom: 4 }}>{p.tag}</div>
                <h4 style={{ margin: '0 0 6px', fontSize: 14.5, color: 'var(--text-primary)' }}>{p.title}</h4>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                  {p.summary}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {p.stack.map((tech) => (
                  <span
                    key={tech}
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 6,
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
