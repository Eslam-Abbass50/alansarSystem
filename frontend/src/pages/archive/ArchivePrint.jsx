import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

const C = {
  primary: '#1e3a8a',
  primaryLight: '#2563eb',
  accent: '#0f172a',
  soft: '#93c5fd',
  bg: '#f8fafc',
  white: '#ffffff',
  text: '#0f172a',
  muted: '#64748b',
  border: '#cbd5e1',
};

export default function ArchivePrint() {
  const { year, orderNumber } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = year ? `/archive/${year}/${orderNumber}` : `/archive/${orderNumber}`;
    api
      .get(url)
      .then((r) => setOrder(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [year, orderNumber]);

  if (loading) return <Loading />;
  if (!order) {
    return (
      <div style={{ padding: 40, maxWidth: 600, margin: '0 auto' }}>
        <EmptyState
          title="الأمر غير موجود"
          action={
            <Link to="/archive">
              <button className="btn">العودة للأرشيف</button>
            </Link>
          }
        />
      </div>
    );
  }

  const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  return (
    <div style={{ padding: 24, background: 'var(--bg-secondary)', minHeight: '100vh' }}>
      <div className="flex-between mb-4" style={{ maxWidth: 1100, margin: '0 auto 18px' }}>
        <Link to={`/archive/${order.fiscal_year}/${order.order_number}`}>
          <button className="btn-secondary">
            <Icons.ArrowRight size={15} />
            <span>العودة لتفاصيل الأمر</span>
          </button>
        </Link>
        <button className="btn" onClick={() => window.print()}>
          <Icons.Printer size={16} />
          <span>طباعة البطاقة</span>
        </button>
      </div>

      <div
        className="print-card"
        style={{
          maxWidth: 1100,
          margin: '0 auto',
          background: C.white,
          padding: 0,
          boxShadow: '0 14px 42px rgba(15, 23, 42, 0.12)',
          color: C.text,
          borderRadius: 16,
          overflow: 'hidden',
          border: `1px solid ${C.border}`,
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            background: `linear-gradient(135deg, ${C.primary} 0%, ${C.primaryLight} 100%)`,
            color: C.bg,
            padding: '24px 32px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 14,
                background: 'rgba(243, 235, 225, 0.14)',
                color: C.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1.5px solid rgba(243, 235, 225, 0.3)',
              }}
            >
              <Icons.Factory size={26} />
            </div>
            <div>
              <h1 style={{ fontSize: 22, color: C.bg, marginBottom: 4, fontWeight: 800 }}>
                مصنع الأنصار للبلاستيك
              </h1>
              <p style={{ fontSize: 11, color: C.soft, letterSpacing: 0.5 }}>
                F-ANSAR-OP-07-02 — بطاقة تشغيل إنتاج
              </p>
            </div>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 11, color: C.soft, marginBottom: 2 }}>رقم أمر الشغل</div>
            <div className="tabular-nums" style={{ fontSize: 36, fontWeight: 900, lineHeight: 1, color: C.bg }}>
              #{order.order_number}
            </div>
            <div className="tabular-nums" style={{ fontSize: 11.5, color: C.soft, marginTop: 6 }}>
              سنة {order.fiscal_year} — {formatDate(order.order_date)}
            </div>
          </div>
        </div>

        {/* Info Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '2fr 2fr 1fr',
            gap: 1,
            background: C.border,
            borderBottom: `2px solid ${C.border}`,
          }}
        >
          <div style={{ background: C.bg, padding: '12px 16px' }}>
            <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 2 }}>العميل</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: C.primary }}>
              {order.customer_name || '—'}
            </div>
          </div>
          <div style={{ background: C.bg, padding: '12px 16px' }}>
            <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 2 }}>اسم الطلبية</div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: C.primary }}>
              {order.order_name}
            </div>
          </div>
          <div style={{ background: C.bg, padding: '12px 16px' }}>
            <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 2 }}>تاريخ التسليم</div>
            <div className="tabular-nums" style={{ fontSize: 13.5, fontWeight: 700, color: C.primary }}>
              {formatDate(order.delivery_date)}
            </div>
          </div>
        </div>

        {/* 4 Sections Grid */}
        <div style={{ padding: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <PrintSection title="بيانات الفيلم" icon={<Icons.Film size={15} />} accent={C.primaryLight}>
              <PrintRow
                label="الكمية المطلوبة"
                value={order.film?.quantity_kg ? `${order.film.quantity_kg} كجم` : order.film?.raw_quantity}
                highlight
              />
              <PrintRow label="نوع المنتج" value={order.film?.material_type} />
              <PrintRow label="العرض" value={order.film?.width} />
              <PrintRow label="الطول" value={order.film?.length} />
              <PrintRow label="السمك" value={order.film?.thickness} />
              <PrintRow label="وزن العينة" value={order.film?.sample_weight} />
              <PrintRow label="لون الفيلم" value={order.film?.color} />
              <PrintRow label="المعالجة" value={order.film?.treatment} />
              <PrintRow label="خارجي" value={order.film?.outer_recipe} />
              <PrintRow label="وسط" value={order.film?.mid_recipe} />
              <PrintRow label="داخلي" value={order.film?.inner_recipe} />
              <PrintRow label="أوزان الخامات" value={order.film?.raw_materials_weights} span />
              <PrintRow label="ملاحظات" value={order.film?.notes} span />
            </PrintSection>

            <PrintSection title="الطباعة والسليتر" icon={<Icons.Printer size={15} />} accent={C.accent}>
              <PrintRow label="عدد الألوان" value={order.printing?.colors_count} highlight />
              <PrintRow label="ألوان الطباعة" value={order.printing?.colors} highlight />
              <PrintRow label="ملاحظات الطباعة" value={order.printing?.notes} span highlight />
              <PrintRow label="محيط السلندر" value={order.printing?.cylinder_circumference} />
              <PrintRow label="وزن الرول" value={order.printing?.roll_weight} />
              <PrintRow label="عرض الوحدة" value={order.printing?.unit_width} />
              <PrintRow label="ملاحظات السليتر" value={order.printing?.slitter_notes} span />
            </PrintSection>

            <PrintSection title="التقطيع والتشطيب" icon={<Icons.Scissors size={15} />} accent={C.primaryLight}>
              <PrintRow label="نوع اللحام" value={order.cutting?.seal_type} />
              <PrintRow label="شكل المنتج" value={order.cutting?.product_shape} />
              <PrintRow label="مقاس التفصيل" value={order.cutting?.cut_dimensions} />
              <PrintRow label="وزن الشيكارة" value={order.cutting?.sack_weight} highlight />
              <PrintRow label="ملاحظات التقطيع" value={order.cutting?.notes} span highlight />
            </PrintSection>

            <PrintSection title="معلومات إضافية" icon={<Icons.Dollar size={15} />} accent={C.accent}>
              <PrintRow label="السعر" value={order.price} />
              <PrintRow label="نوع الإذن" value={order.invoice_type} />
              <PrintRow label="المندوب" value={order.sales_rep} />
              <PrintRow label="العنوان" value={order.address} span />
              {order.is_urgent && (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    background: '#fef3c7',
                    color: '#92400e',
                    padding: 10,
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 800,
                    textAlign: 'center',
                    marginTop: 6,
                    border: '1px solid #fcd34d',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Icons.Zap size={14} />
                  <span>أمر تشغيل مستعجل</span>
                </div>
              )}
            </PrintSection>
          </div>

          {/* Signatures */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 30,
              marginTop: 36,
              paddingTop: 22,
              borderTop: `2px dashed ${C.soft}`,
            }}
          >
            <SigBox label="أمين المخزن" />
            <SigBox label="مشرف الإنتاج" />
            <SigBox label="مراقب الجودة" />
          </div>

          <p style={{ textAlign: 'center', fontSize: 10.5, color: C.muted, marginTop: 22 }}>
            الأنصار للبلاستيك © 2026 — نظام ERP / MES
          </p>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-card, .print-card * { visibility: visible; }
          .print-card {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            box-shadow: none !important;
            border-radius: 0 !important;
            border: none !important;
          }
          @page { size: A4; margin: 10mm; }
        }
      `}</style>
    </div>
  );
}

function PrintSection({ title, icon, accent, children }) {
  return (
    <div style={{ border: `1.5px solid ${accent}40`, borderRadius: 12, overflow: 'hidden', background: 'white' }}>
      <div
        style={{
          background: accent,
          color: 'white',
          padding: '9px 14px',
          fontSize: 13,
          fontWeight: 800,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {icon}
        <span>{title}</span>
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

function PrintRow({ label, value, span, highlight }) {
  return (
    <div
      style={{
        gridColumn: span ? '1 / -1' : undefined,
        display: 'flex',
        justifyContent: 'space-between',
        padding: '7px 10px',
        borderBottom: '1px solid #e2e8f0',
        fontSize: 12,
        background: highlight ? '#eff6ff' : 'transparent',
        gap: 8,
        borderRadius: 4,
      }}
    >
      <span style={{ color: '#64748b', flexShrink: 0, fontWeight: 600 }}>{label}</span>
      <strong
        style={{
          textAlign: 'left',
          maxWidth: '65%',
          color: highlight ? '#1e3a8a' : '#0f172a',
          wordBreak: 'break-word',
        }}
      >
        {value || '—'}
      </strong>
    </div>
  );
}

function SigBox({ label }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ borderBottom: '1.5px solid #1e3a8a', height: 48, marginBottom: 8 }} />
      <div style={{ fontSize: 11.5, color: '#0f172a', fontWeight: 700 }}>{label}</div>
    </div>
  );
}
