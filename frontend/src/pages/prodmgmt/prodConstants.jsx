import { Icons } from '../../components/Icons.jsx';

export const PROD_STAGES = [
  { key: 'FILM', label: 'إنتاج الفيلم', short: 'الفيلم', path: '/prod-mgmt/film', color: '#2563eb', icon: Icons.Film, desc: 'البثق وتشكيل الرولات، متابعة الورديات والهالك وتسليم الطباعة/التبطين' },
  { key: 'PRINT', label: 'إنتاج الطباعة', short: 'الطباعة', path: '/prod-mgmt/print', color: '#7c3aed', icon: Icons.Printer, desc: 'الطباعة على الرولات، متابعة الاستلام من الفيلم وتسليم التبطين أو السليتر' },
  { key: 'LAMINATION', label: 'إنتاج التبطين', short: 'التبطين', path: '/prod-mgmt/lamination', color: '#0891b2', icon: Icons.Layers, desc: 'تبطين الخامات الداخلية والخارجية (بروبلين / كاست / بولي إستر) وحساب الهالك' },
  { key: 'SLITTER', label: 'إنتاج السليتر', short: 'السليتر', path: '/prod-mgmt/slitter', color: '#d97706', icon: Icons.Sliders, desc: 'القص الطولي وتقسيم البكرات، متابعة التسليم والاستلام بين المراحل' },
  { key: 'CUTTING', label: 'إنتاج التقطيع', short: 'التقطيع', path: '/prod-mgmt/cutting', color: '#059669', icon: Icons.Scissors, desc: 'التفصيل والتقطيع النهائي، تجهيز الشكاير والكراتين والتسليم للمخزن' },
];

export const STAGE_MAP = Object.fromEntries(PROD_STAGES.map((s) => [s.key, s]));

export function getStageLabel(key) {
  if (key === 'PENDING_DECISION') return 'بانتظار قرار التشغيل';
  if (key === 'WAREHOUSE') return 'المخزن';
  if (key === 'EXTERNAL') return 'تشغيل خارجي';
  if (key === 'DONE') return 'مكتمل بالكامل';
  return STAGE_MAP[key]?.label || key;
}

export const SHIFTS = [
  { number: 1, label: 'الوردية الأولى', short: 'وردية 1', color: '#2563eb' },
  { number: 2, label: 'الوردية الثانية', short: 'وردية 2', color: '#0891b2' },
  { number: 3, label: 'الوردية الثالثة', short: 'وردية 3', color: '#7c3aed' },
];

export const JOB_TYPES = [
  { value: 'INTERNAL', label: 'إنتاج داخلي', color: '#2563eb', bg: 'var(--brand-50)' },
  { value: 'EXTERNAL_INBOUND', label: 'وارد من الخارج', color: '#d97706', bg: 'var(--warning-soft)' },
  { value: 'EXTERNAL_OUTBOUND', label: 'صادر للخارج', color: '#7c3aed', bg: 'rgba(124,58,237,0.12)' },
];

export const JOB_TYPE_MAP = Object.fromEntries(JOB_TYPES.map((j) => [j.value, j]));

// نظام الألوان الواضح حسب المتطلبات: أخضر مكتمل، أصفر تحت التشغيل، أحمر لم يبدأ، أزرق في انتظار الانتقال
export const TRACKING_STATUS_META = {
  COMPLETED: { label: 'مكتمل', dot: '#10b981', color: '#059669', bg: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.35)' },
  IN_PROGRESS: { label: 'تحت التشغيل', dot: '#f59e0b', color: '#b45309', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.38)' },
  NOT_STARTED: { label: 'لم يبدأ التشغيل', dot: '#ef4444', color: '#dc2626', bg: 'rgba(239, 68, 68, 0.13)', border: 'rgba(239, 68, 68, 0.34)' },
  AWAITING_HANDOVER: { label: 'بانتظار الانتقال للمرحلة التالية', dot: '#3b82f6', color: '#1d4ed8', bg: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.35)' },
  SKIPPED: { label: 'غير مطلوبة', dot: '#94a3b8', color: '#64748b', bg: 'var(--bg-subtle)', border: 'var(--border)' },
};

export const EXTERNAL_MATERIALS = [
  'بولي بروبلين (Polypropylene)',
  'كاست (Cast / CPP)',
  'بولي إستر (Polyester / PET)',
  'BOPP',
  'نايلون (PA)',
  'أخرى',
];

export function fmtKg(val) {
  return Number(val || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 });
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function makeIdempotencyKey(prefix = 'pm') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function ProdStatusBadge({ status, compact = false }) {
  const meta = TRACKING_STATUS_META[status] || TRACKING_STATUS_META.NOT_STARTED;
  return (
    <span
      className="badge"
      style={{
        background: meta.bg,
        color: meta.color,
        borderColor: meta.border,
        fontSize: compact ? 11 : 12,
        padding: compact ? '2px 8px' : '4px 10px',
      }}
    >
      <span
        style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: meta.dot,
          flexShrink: 0,
        }}
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function JobTypeBadge({ jobType }) {
  const meta = JOB_TYPE_MAP[jobType] || JOB_TYPE_MAP.INTERNAL;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 9px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        color: meta.color,
        background: meta.bg,
        whiteSpace: 'nowrap',
      }}
    >
      {meta.label}
    </span>
  );
}
