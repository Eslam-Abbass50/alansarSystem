import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import StatCard from '../../components/StatCard.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';

function hasVal(v) {
  return v !== null && v !== undefined && String(v).trim() !== '';
}

export default function ArchiveDetail() {
  const { year, orderNumber } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = canManageOrders(user);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      <EmptyState
        title="الأمر غير موجود في الأرشيف"
        description="لم يتم العثور على أمر التشغيل المطلوب."
        action={
          <Link to="/archive">
            <button className="btn">العودة للأرشيف</button>
          </Link>
        }
      />
    );
  }

  const formatDate = (d) => {
    if (!d) return null;
    return new Date(d).toLocaleDateString('ar-EG', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const filmRows = [
    { label: 'الكمية المطلوبة', value: order.film?.quantity_kg ? `${order.film.quantity_kg} كجم` : order.film?.raw_quantity },
    { label: 'النوع', value: order.film?.material_type },
    { label: 'العرض', value: order.film?.width },
    { label: 'الطول', value: order.film?.length },
    { label: 'السمك', value: order.film?.thickness },
    { label: 'وزن العينة', value: order.film?.sample_weight },
    { label: 'اللون', value: order.film?.color },
    { label: 'المعالجة', value: order.film?.treatment },
    { label: 'وزن كور الفيلم', value: order.film?.core_weight },
    { label: 'خلطة الخارجي', value: order.film?.outer_recipe ? `${order.film.outer_recipe}${order.film?.outer_batches ? ` (خلطات: ${order.film.outer_batches})` : ''}${order.film?.outer_feed_ratio ? ` (دفع: ${order.film.outer_feed_ratio})` : ''}` : '' },
    { label: 'خلطة الوسط', value: order.film?.mid_recipe ? `${order.film.mid_recipe}${order.film?.mid_batches ? ` (خلطات: ${order.film.mid_batches})` : ''}${order.film?.mid_feed_ratio ? ` (دفع: ${order.film.mid_feed_ratio})` : ''}` : '' },
    { label: 'خلطة الداخلي', value: order.film?.inner_recipe ? `${order.film.inner_recipe}${order.film?.inner_batches ? ` (خلطات: ${order.film.inner_batches})` : ''}${order.film?.inner_feed_ratio ? ` (دفع: ${order.film.inner_feed_ratio})` : ''}` : '' },
    { label: 'أوزان الخامات', value: order.film?.raw_materials_weights, span: true },
    { label: 'ملاحظات الفيلم', value: order.film?.notes, span: true },
  ].filter((r) => hasVal(r.value));

  const printingRows = [
    { label: 'عدد الألوان', value: order.printing?.colors_count },
    { label: 'ألوان الطباعة', value: order.printing?.colors },
    { label: 'ملاحظات الطباعة / تاريخ الإنتاج', value: order.printing?.notes, span: true },
    { label: 'محيط السلندر', value: order.printing?.cylinder_circumference },
    { label: 'طول / عرض الكيس', value: (order.printing?.bag_length || order.printing?.bag_width) ? `${order.printing?.bag_width || '—'} × ${order.printing?.bag_length || '—'}` : '' },
    { label: 'وزن رول الفيلم', value: order.printing?.film_roll_weight },
    { label: 'وزن الرول في الطباعة', value: order.printing?.roll_weight },
    { label: 'وزن كور الطباعة', value: order.printing?.core_weight },
    { label: 'عرض الوحدة السليتر', value: order.printing?.unit_width },
    { label: 'الوزن السليتر / القطر الخارجي', value: order.printing?.slitter_weight_or_od },
    { label: 'نوع الوزن السليتر', value: order.printing?.slitter_weight_type },
    { label: 'خصم الكور السليتر', value: order.printing?.slitter_core_deduction },
    { label: 'ملاحظات السليتر', value: order.printing?.slitter_notes, span: true },
  ].filter((r) => hasVal(r.value));

  const cuttingRows = [
    { label: 'نوع اللحام', value: order.cutting?.seal_type },
    { label: 'شكل المنتج', value: order.cutting?.product_shape },
    { label: 'مقاس التفصيل', value: order.cutting?.cut_dimensions },
    { label: 'وزن الشيكارة', value: order.cutting?.sack_weight },
    { label: 'ملاحظات التقطيع', value: order.cutting?.notes, span: true },
  ].filter((r) => hasVal(r.value));

  const extraRows = [
    { label: 'السعر', value: order.price },
    { label: 'نوع الإذن', value: order.invoice_type },
    { label: 'اسم العميل الصحيح', value: order.correct_customer_name },
    { label: 'رقم أمر التوريد', value: order.client_po_number },
    { label: 'أمر التوريد الداخلي', value: order.internal_po_number },
    { label: 'العميل يخصم كور', value: order.warehouse?.customer_deducts_core },
    { label: 'نوع الكور', value: order.warehouse?.core_type },
    { label: 'خصم الكور', value: order.warehouse?.core_deduction },
    { label: 'المندوب', value: order.sales_rep },
    { label: 'كود المعد', value: order.prepared_by_code },
    { label: 'تاريخ التسليم', value: formatDate(order.delivery_date) },
    { label: 'ملاحظات للمخزن', value: order.warehouse?.notes, span: true },
  ].filter((r) => hasVal(r.value));

  return (
    <div>
      <div className="flex-between mb-4">
        <Link
          to="/archive"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--text-muted)',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <Icons.ArrowRight size={15} />
          <span>العودة لخط الأستاك (الأرشيف)</span>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/archive/${order.fiscal_year}/${order.order_number}/print`}>
            <button className="btn">
              <Icons.Printer size={16} />
              <span>طباعة بطاقة التشغيل</span>
            </button>
          </Link>
          {canManage && (
            <>
              <Link to={`/archive/new/form?edit=${order.order_number}&editYear=${order.fiscal_year}`}>
                <button className="btn-secondary">
                  <Icons.Edit size={16} />
                  <span>تعديل</span>
                </button>
              </Link>
              <Link to={`/archive/new/form?source=${order.order_number}&sourceYear=${order.fiscal_year}`}>
                <button className="btn-secondary">
                  <Icons.Copy size={16} />
                  <span>نسخ لأمر جديد</span>
                </button>
              </Link>
              <button className="btn-danger" onClick={() => setDeleteOpen(true)}>
                <Icons.Trash size={16} />
                <span>حذف</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Card */}
      <div
        className="card mb-4"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)',
          color: '#f1f5f9',
          border: '1px solid rgba(147, 197, 253, 0.2)',
        }}
      >
        <div className="flex-between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#dbeafe',
                }}
              >
                أمر أرشيف — سنة {order.fiscal_year}
              </span>
              {order.is_urgent && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: '#fbbf24',
                    color: '#451a03',
                  }}
                >
                  <Icons.Zap size={13} />
                  مستعجل
                </span>
              )}
            </div>
            <h1 style={{ fontSize: 30, margin: '4px 0', color: '#ffffff' }} className="tabular-nums">
              #{order.order_number}
            </h1>
            <div style={{ fontSize: 17, fontWeight: 600, color: '#dbeafe' }}>{order.order_name}</div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              fontSize: 13.5,
              color: 'rgba(226, 232, 240, 0.88)',
            }}
          >
            {order.customer_name && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.User size={15} />
                <span>{order.customer_name}</span>
              </div>
            )}
            {order.order_date && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.Calendar size={15} />
                <span>{formatDate(order.order_date)}</span>
              </div>
            )}
            {order.address && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.MapPin size={15} />
                <span>{order.address}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Specs */}
      <div className="grid-3 mb-4">
        <StatCard
          icon={<Icons.Scale size={20} />}
          label="الكمية المطلوبة"
          value={order.film?.quantity_kg ? `${order.film.quantity_kg} كجم` : order.film?.raw_quantity || '—'}
          accent="brand"
        />
        <StatCard
          icon={<Icons.Layers size={20} />}
          label="نوع الخامة"
          value={order.film?.material_type || '—'}
          accent="success"
        />
        <StatCard
          icon={<Icons.Palette size={20} />}
          label="لون الفيلم"
          value={order.film?.color || '—'}
          accent="warning"
        />
      </div>

      {filmRows.length > 0 && (
        <Section title="بيانات الفيلم" icon={<Icons.Film size={17} />}>
          {filmRows.map((r) => (
            <Row key={r.label} label={r.label} value={r.value} span={r.span} />
          ))}
        </Section>
      )}

      {printingRows.length > 0 && (
        <Section title="الطباعة والسليتر" icon={<Icons.Printer size={17} />}>
          {printingRows.map((r) => (
            <Row key={r.label} label={r.label} value={r.value} span={r.span} />
          ))}
        </Section>
      )}

      {cuttingRows.length > 0 && (
        <Section title="التقطيع والتشطيب" icon={<Icons.Scissors size={17} />}>
          {cuttingRows.map((r) => (
            <Row key={r.label} label={r.label} value={r.value} span={r.span} />
          ))}
        </Section>
      )}

      {extraRows.length > 0 && (
        <Section title="معلومات تجارية وإدارية" icon={<Icons.Dollar size={17} />}>
          {extraRows.map((r) => (
            <Row key={r.label} label={r.label} value={r.value} span={r.span} />
          ))}
        </Section>
      )}

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title="حذف أمر من الأرشيف"
        itemLabel={`${order.fiscal_year} / #${order.order_number} — ${order.order_name}`}
        description="سيتم حذف أمر الأرشيف نهائياً من السجل التاريخي ولن يمكن التراجع عن ذلك."
        deleting={deleting}
        onCancel={() => !deleting && setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await api.delete(`/archive/${order.fiscal_year}/${order.order_number}`);
            showToast(`تم حذف أمر الأرشيف #${order.order_number}`);
            navigate('/archive');
          } catch (e) {
            showToast(e.response?.data?.error || 'تعذر حذف أمر الأرشيف', 'error');
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}

function Section({ title, icon, children }) {
  return (
    <div className="card mb-4">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 12,
          marginBottom: 10,
          borderBottom: '1.5px solid var(--border)',
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 9,
            background: 'var(--brand-100)',
            color: 'var(--brand-700)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {icon}
        </div>
        <h3 style={{ margin: 0 }}>{title}</h3>
      </div>
      <div className="grid-2">{children}</div>
    </div>
  );
}

function Row({ label, value, span }) {
  return (
    <div
      style={{
        gridColumn: span ? '1 / -1' : undefined,
        padding: '9px 0',
        borderBottom: '1px solid var(--border)',
      }}
    >
      <div className="text-muted" style={{ fontSize: 12, marginBottom: 3 }}>
        {label}
      </div>
      <div style={{ fontWeight: 600, fontSize: 13.5 }}>{value}</div>
    </div>
  );
}
