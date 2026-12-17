import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ProductionLogForm from '../production/ProductionLogForm.jsx';
import OrderSpecsCard, { SpecRow } from './OrderSpecsCard.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { ProgressRing, AnimatedNumber, useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = canManageOrders(user);
  const [data, setData] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // الخامات المنصرفة من المخزن للإنتاج (من شيت امر شغل & O.W.CENTER)
  const [issuanceRows, setIssuanceRows] = useState([]);
  const [newIssuance, setNewIssuance] = useState({
    item_name: '',
    issue_date: new Date().toISOString().slice(0, 10),
    qty_kg: '',
    material_type: '',
    receiver_name: '',
    warehouse_keeper: '',
  });
  const [savingIssuance, setSavingIssuance] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [detailRes, summaryRes] = await Promise.all([
        api.get(`/orders/${id}`),
        api.get(`/production/summary/${id}`),
      ]);
      setData(detailRes.data);
      setSummary(summaryRes.data);
      setIssuanceRows(detailRes.data.order?.warehouse_issuance || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function changeStatus(status) {
    await api.patch(`/orders/${id}/status`, { status });
    showToast('تم تحديث حالة الأمر');
    loadAll();
  }

  async function addIssuance(e) {
    e.preventDefault();
    if (!newIssuance.item_name.trim() || !newIssuance.qty_kg) return;
    setSavingIssuance(true);
    try {
      const next = [...issuanceRows, { ...newIssuance, qty_kg: Number(newIssuance.qty_kg) || 0 }];
      await api.patch(`/orders/${id}/warehouse-issuance`, { warehouse_issuance: next });
      setIssuanceRows(next);
      setNewIssuance({
        item_name: '',
        issue_date: new Date().toISOString().slice(0, 10),
        qty_kg: '',
        material_type: '',
        receiver_name: '',
        warehouse_keeper: '',
      });
      showToast('تم تسجيل صرف الخامات من المخزن');
    } catch {
      showToast('تعذر الحفظ', 'error');
    } finally {
      setSavingIssuance(false);
    }
  }

  async function removeIssuance(idx) {
    const next = issuanceRows.filter((_, i) => i !== idx);
    await api.patch(`/orders/${id}/warehouse-issuance`, { warehouse_issuance: next });
    setIssuanceRows(next);
    showToast('تم حذف البند');
  }

  if (loading) return <Loading />;
  if (!data) {
    return (
      <EmptyState
        title="أمر التشغيل غير موجود"
        description="ربما تم حذف هذا الأمر أو أن الرابط غير صحيح."
        action={<Link to="/orders"><button className="btn">العودة لقائمة الأوامر</button></Link>}
      />
    );
  }

  const { order, film_spec, print_lam_spec, finishing_spec, production_logs } = data;
  const isCenter = order.line_type === 'CENTER';
  const backUrl = isCenter ? '/center' : '/orders';
  const editUrl = isCenter ? `/center/new?edit=${order.id}` : `/orders/new?edit=${order.id}`;
  const copyUrl = isCenter ? `/center/new?copy=${order.id}` : `/orders/new?copy=${order.id}`;

  const progressPct = summary?.ordered_qty_kg
    ? Math.min(100, Math.round((summary.total_good_kg / summary.ordered_qty_kg) * 100))
    : 0;

  const totalIssuedKg = issuanceRows.reduce((s, r) => s + (Number(r.qty_kg) || 0), 0);

  const filmRows = film_spec
    ? [
        ['كمية البولي إيثيلين', film_spec.pe_qty_kg ? `${film_spec.pe_qty_kg} كجم` : film_spec.pe_qty_text],
        ['نوع المنتج', film_spec.material_type],
        ['العرض', film_spec.width_spec],
        ['الطول', film_spec.length_text || (film_spec.length_cm ? `${film_spec.length_cm} سم` : null)],
        ['السمك', film_spec.thickness_text || (film_spec.thickness_micron ? `${film_spec.thickness_micron} ميكرون` : null)],
        ['وزن العينة', film_spec.sample_weight_text || (film_spec.sample_weight_g ? `${film_spec.sample_weight_g} جم` : null)],
        ['لون الفيلم', film_spec.film_color],
        ['المعالجة', film_spec.treatment_text || film_spec.corona_treatment],
        ['الطول المتري للفيلم', film_spec.target_meters ? `${film_spec.target_meters} متر` : null],
        ['وزن رول الفيلم', film_spec.film_roll_weight],
        ['وزن كور الفيلم', film_spec.film_core_weight],
        ['أوزان الخامات', film_spec.raw_materials_weights],
        ['خلطة الخارجي', film_spec.outer_recipe ? `${film_spec.outer_recipe} (خلطات: ${film_spec.outer_batches || '—'} | دفع: ${film_spec.outer_feed_ratio || '—'})` : null],
        ['خلطة الوسط', film_spec.mid_recipe ? `${film_spec.mid_recipe} (خلطات: ${film_spec.mid_batches || '—'} | دفع: ${film_spec.mid_feed_ratio || '—'})` : null],
        ['خلطة الداخلي', film_spec.inner_recipe ? `${film_spec.inner_recipe} (خلطات: ${film_spec.inner_batches || '—'} | دفع: ${film_spec.inner_feed_ratio || '—'})` : null],
        ['ملاحظات الفيلم', film_spec.film_notes],
      ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    : [];

  const lamRows = print_lam_spec
    ? [
        ['خامة الطباعة', print_lam_spec.print_substrate],
        ['عرض خامة الطباعة', print_lam_spec.print_sub_width],
        ['سمك خامة الطباعة', print_lam_spec.print_sub_thick],
        ['كمية خامة الطباعة', print_lam_spec.print_sub_qty_kg],
        ['معالجة خامة الطباعة', print_lam_spec.print_sub_treatment],
        ['خامة التبطين 1', print_lam_spec.lam1_substrate ? `${print_lam_spec.lam1_substrate} (${print_lam_spec.lam1_width || ''} × ${print_lam_spec.lam1_thick || ''} | ${print_lam_spec.lam1_qty_kg || ''})` : null],
        ['خامة التبطين 2', print_lam_spec.lam2_substrate ? `${print_lam_spec.lam2_substrate} (${print_lam_spec.lam2_width || ''} × ${print_lam_spec.lam2_thick || ''} | ${print_lam_spec.lam2_qty_kg || ''})` : null],
        ['نوع الصمغ', print_lam_spec.glue_type],
        ['الريزن / المثبت', (print_lam_spec.resin_ratio || print_lam_spec.hardener_ratio) ? `ريزن ${print_lam_spec.resin_ratio || '—'} / مثبت ${print_lam_spec.hardener_ratio || '—'}` : null],
      ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    : [];

  const printRows = print_lam_spec
    ? [
        ['عدد الألوان', print_lam_spec.colors_count_text || print_lam_spec.colors_count],
        ['ألوان الطباعة', print_lam_spec.ink_colors],
        ['نوع الطباعة', print_lam_spec.print_type_text || (print_lam_spec.print_surface === 'REVERSE' ? 'عكسي' : print_lam_spec.print_surface === 'SURFACE' ? 'سطحي' : null)],
        ['اتجاه اللف', print_lam_spec.unwind_direction],
        ['محيط السليندر', print_lam_spec.cylinder_circumference],
        ['التكرار (طول × عرض)', (print_lam_spec.repeat_length_count || print_lam_spec.repeat_width_count) ? `${print_lam_spec.repeat_length_count || '—'} × ${print_lam_spec.repeat_width_count || '—'}` : null],
        ['الفوتوسيل', print_lam_spec.photocell_spec],
        ['عرض الوحدة', print_lam_spec.unit_width_cm],
        ['الترس', print_lam_spec.gear_teeth],
        ['سمك السريل', print_lam_spec.plate_thickness],
        ['تاريخ الإنتاج / بيانات', print_lam_spec.production_date_label],
        ['وزن الرول بالطباعة', print_lam_spec.print_target_roll_wt],
        ['وزن كور الطباعة', print_lam_spec.print_core_weight_kg],
        ['ملاحظات الطباعة', print_lam_spec.print_notes],
      ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    : [];

  const finishingRows = finishing_spec
    ? [
        ['عرض وحدة السليتر', finishing_spec.slit_unit_width_cm],
        ['اتجاه لف السليتر', finishing_spec.slit_unwind_dir],
        ['الطول المتري سليتر', finishing_spec.slit_target_meters],
        ['الوزن / القطر الخارجي', finishing_spec.slit_target_wt_or_od],
        ['نوع الوزن السليتر', finishing_spec.slit_weight_type],
        ['خصم الكور سليتر', finishing_spec.slit_core_deduction],
        ['ملاحظات السليتر', finishing_spec.slit_notes],
        ['نوع اللحام', finishing_spec.seal_type],
        ['شكل المنتج', finishing_spec.bag_shape],
        ['مقاس التفصيل', finishing_spec.cut_dimensions],
        ['أبعاد الكيس', (finishing_spec.bag_width_cm || finishing_spec.bag_length_cm) ? `${finishing_spec.bag_width_cm || '—'} × ${finishing_spec.bag_length_cm || '—'}` : null],
        ['وزن الشيكارة / الكرتونة', finishing_spec.sack_or_box_weight_kg],
        ['ملاحظات التقطيع', finishing_spec.cutting_notes],
      ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    : [];

  const financialRows = [
    ['السعر', order.price_display || (order.unit_price ? `${order.unit_price} جنيه` : null)],
    ['نوع الإذن', order.invoice_type_label || (order.invoice_type === 'INVOICE' ? 'فاتورة' : 'عادي')],
    ['ثمن السريل / الكليشيه', order.plate_cost_display || (order.plate_cost ? `${order.plate_cost} جنيه` : null)],
    ['رقم أمر التوريد', order.client_po_number],
    ['أمر التوريد الداخلي', order.internal_po_number],
    ['العميل يخصم كور', order.customer_deducts_core],
    ['نوع الكور', order.core_type],
    ['خصم الكور', order.core_deduction_notes],
    ['المندوب', order.sales_rep_name],
    ['معد التقرير', order.prepared_by_name || order.prepared_by_code],
    ['ملاحظات المخزن', order.warehouse_notes],
  ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');

  return (
    <div>
      <div className="flex-between mb-3">
        <Link to={backUrl} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)', fontSize: 13, fontWeight: 600 }}>
          <Icons.ArrowRight size={15} />
          <span>العودة إلى {isCenter ? 'السنتر' : 'أوامر الأستاك'}</span>
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/orders/${order.id}/print`}>
            <button className="btn">
              <Icons.Printer size={16} />
              <span>طباعة بطاقات الأقسام</span>
            </button>
          </Link>
          {canManage && (
            <>
              <button className="btn-secondary" onClick={() => navigate(editUrl)}>
                <Icons.Edit size={15} /><span>تعديل</span>
              </button>
              <button className="btn-secondary" onClick={() => navigate(copyUrl)}>
                <Icons.Copy size={15} /><span>نسخ</span>
              </button>
              <button className="btn-danger" onClick={() => setDeleteOpen(true)}>
                <Icons.Trash size={15} /><span>حذف</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hero Header */}
      <div className="card hero-banner mb-4">
        <div className="hero-orb" style={{ top: -60, left: -40, width: 200, height: 200, background: 'rgba(56, 189, 248, 0.25)' }} />
        <div className="flex-between" style={{ alignItems: 'flex-start', position: 'relative', zIndex: 1 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 11px', borderRadius: 999, background: 'rgba(255,255,255,0.15)', color: '#dbeafe' }}>
                {isCenter ? 'خط السنتر (CENTER)' : 'خط الأستاك (STACK)'} • {order.fiscal_year}
              </span>
              {order.order_condition && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: 'rgba(14,165,233,0.28)', color: '#e0f2fe' }}>
                  {order.order_condition}
                </span>
              )}
              {order.is_urgent && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, padding: '3px 10px', borderRadius: 999, background: '#fbbf24', color: '#451a03' }}>
                  <Icons.Zap size={13} /> مستعجل
                </span>
              )}
            </div>
            <h1 style={{ color: '#ffffff', fontSize: 28, marginBottom: 4 }} className="tabular-nums">
              أمر شغل #{order.order_code}
            </h1>
            <div style={{ fontSize: 17, fontWeight: 600, color: '#dbeafe' }}>{order.product_name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', marginTop: 10, fontSize: 13, color: 'rgba(226, 232, 240, 0.88)' }}>
              {(order.customer_id?.trade_name || order.customer_name_snapshot) && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icons.User size={14} />
                  {order.customer_id?.trade_name || order.customer_name_snapshot}
                </span>
              )}
              {order.order_date && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icons.Calendar size={14} />
                  تاريخ الطلبية: {new Date(order.order_date).toLocaleDateString('ar-EG')}
                </span>
              )}
              {(order.delivery_date || order.delivery_status_text) && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icons.Truck size={14} />
                  التسليم: {order.delivery_date ? new Date(order.delivery_date).toLocaleDateString('ar-EG') : order.delivery_status_text}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusBadge status={order.status} />
            <select value={order.status} onChange={(e) => changeStatus(e.target.value)} aria-label="تغيير حالة الأمر" style={{ width: 'auto', minWidth: 145 }}>
              <option value="PENDING">قيد الانتظار</option>
              <option value="IN_PROGRESS">قيد التنفيذ</option>
              <option value="COMPLETED">مكتمل</option>
              <option value="HOLD">معلق</option>
            </select>
          </div>
        </div>
      </div>

      {/* Production Summary */}
      {summary && (
        <div className="card mb-4">
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <ProgressRing percent={progressPct} size={86} stroke={8} color="var(--brand-600)" label="إنجاز" />
            <div style={{ flex: 1, minWidth: 260 }}>
              <div className="grid-4">
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                  <div className="text-muted" style={{ fontSize: 12 }}>الكمية المطلوبة</div>
                  <div className="tabular-nums" style={{ fontSize: 21, fontWeight: 800, marginTop: 4 }}>
                    <AnimatedNumber value={summary.ordered_qty_kg} suffix=" كجم" />
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                  <div className="text-muted" style={{ fontSize: 12 }}>الإنتاج السليم</div>
                  <div className="tabular-nums" style={{ fontSize: 21, fontWeight: 800, color: 'var(--success)', marginTop: 4 }}>
                    <AnimatedNumber value={summary.total_good_kg} suffix=" كجم" decimals={1} />
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                  <div className="text-muted" style={{ fontSize: 12 }}>إجمالي الهالك</div>
                  <div className="tabular-nums" style={{ fontSize: 21, fontWeight: 800, color: 'var(--danger)', marginTop: 4 }}>
                    {summary.total_waste_kg} <span style={{ fontSize: 12 }}>كجم ({summary.waste_percentage}%)</span>
                  </div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                  <div className="text-muted" style={{ fontSize: 12 }}>الانحراف</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, gap: 6 }}>
                    <span className="tabular-nums" style={{ fontSize: 18, fontWeight: 800 }}>
                      {summary.variance_kg > 0 ? '+' : ''}{summary.variance_kg} كجم
                    </span>
                    <StatusBadge status={summary.variance_type} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Technical Specs Grid */}
      <div className="grid-2 mb-4">
        {filmRows.length > 0 && (
          <OrderSpecsCard title="قسم الفيلم والخلطات الثلاث" icon={<Icons.Film size={17} />}>
            {filmRows.map(([k, v]) => <SpecRow key={k} label={k} value={v} />)}
          </OrderSpecsCard>
        )}
        {lamRows.length > 0 && (
          <OrderSpecsCard title="خامات الطباعة والتبطين والصمغ" icon={<Icons.Layers size={17} />}>
            {lamRows.map(([k, v]) => <SpecRow key={k} label={k} value={v} />)}
          </OrderSpecsCard>
        )}
        {printRows.length > 0 && (
          <OrderSpecsCard title="مواصفات الطباعة والسلندر" icon={<Icons.Printer size={17} />}>
            {printRows.map(([k, v]) => <SpecRow key={k} label={k} value={v} />)}
          </OrderSpecsCard>
        )}
        {finishingRows.length > 0 && (
          <OrderSpecsCard title="السليتر والتقطيع والتفصيل" icon={<Icons.Scissors size={17} />}>
            {finishingRows.map(([k, v]) => <SpecRow key={k} label={k} value={v} />)}
          </OrderSpecsCard>
        )}
        {financialRows.length > 0 && (
          <OrderSpecsCard title="البيانات التجارية والمخزن والكور" icon={<Icons.Dollar size={17} />}>
            {financialRows.map(([k, v]) => <SpecRow key={k} label={k} value={v} />)}
          </OrderSpecsCard>
        )}
      </div>

      {/* الخامات المنصرفة من المخزن للإنتاج (من شيت امر شغل & O.W.CENTER) */}
      <div className="card mb-4">
        <div className="flex-between mb-3">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icons.Warehouse size={18} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>الخامات المنصرفة من المخزن للإنتاج</h3>
            <span className="badge badge-BRAND tabular-nums">الإجمالي: {totalIssuedKg.toLocaleString('ar-EG')} كجم</span>
          </div>
        </div>

        <form onSubmit={addIssuance} style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1fr 1.2fr 1.2fr 1.2fr auto', gap: 8, marginBottom: 14 }}>
          <input placeholder="الصنف / الخامة *" value={newIssuance.item_name} onChange={(e) => setNewIssuance({ ...newIssuance, item_name: e.target.value })} required />
          <input type="date" value={newIssuance.issue_date} onChange={(e) => setNewIssuance({ ...newIssuance, issue_date: e.target.value })} />
          <input type="number" step="0.01" placeholder="الكمية كجم *" value={newIssuance.qty_kg} onChange={(e) => setNewIssuance({ ...newIssuance, qty_kg: e.target.value })} required />
          <input placeholder="النوع" value={newIssuance.material_type} onChange={(e) => setNewIssuance({ ...newIssuance, material_type: e.target.value })} />
          <input placeholder="المستلم" value={newIssuance.receiver_name} onChange={(e) => setNewIssuance({ ...newIssuance, receiver_name: e.target.value })} />
          <input placeholder="أمين المخزن" value={newIssuance.warehouse_keeper} onChange={(e) => setNewIssuance({ ...newIssuance, warehouse_keeper: e.target.value })} />
          <button type="submit" className="btn" disabled={savingIssuance}><Icons.Plus size={15} /><span>صرف</span></button>
        </form>

        {issuanceRows.length > 0 && (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>الصنف</th><th>التاريخ</th><th>الكمية (كجم)</th><th>النوع</th><th>المستلم</th><th>أمين المخزن</th><th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {issuanceRows.map((r, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>{r.item_name}</td>
                    <td className="tabular-nums">{r.issue_date ? new Date(r.issue_date).toLocaleDateString('ar-EG') : '—'}</td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{r.qty_kg}</td>
                    <td>{r.material_type || '—'}</td>
                    <td>{r.receiver_name || '—'}</td>
                    <td>{r.warehouse_keeper || '—'}</td>
                    <td>
                      <button type="button" className="btn-ghost btn-icon" onClick={() => removeIssuance(i)} title="حذف">
                        <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Production Logs */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icons.Factory size={18} style={{ color: 'var(--brand-600)' }} />
            <h3 style={{ margin: 0 }}>سجلات الإنتاج بالأقسام</h3>
            <span className="badge badge-BRAND tabular-nums">{production_logs.length} سجل</span>
          </div>
          <button className="btn" onClick={() => setShowLogForm(true)}>
            <Icons.Plus size={16} /><span>إضافة سجل إنتاج</span>
          </button>
        </div>

        {production_logs.length === 0 ? (
          <div className="text-center text-muted" style={{ padding: '44px 20px' }}>
            لا توجد سجلات إنتاج مسجلة لهذا الأمر بعد — اضغط "إضافة سجل إنتاج" للبدء.
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>المرحلة</th><th>التاريخ</th><th>الوردية</th><th>الماكينة</th><th>القائم</th><th>الكور</th><th>الصافي (كجم)</th><th>الهالك (كجم)</th>
                </tr>
              </thead>
              <tbody>
                {production_logs.map((log) => (
                  <tr key={log.id}>
                    <td><span className="badge badge-BRAND">{log.stage}</span></td>
                    <td className="tabular-nums">{new Date(log.shift_date).toLocaleDateString('ar-EG')}</td>
                    <td>{log.shift_name || '—'}</td>
                    <td className="tabular-nums">{log.machine_code || '—'}</td>
                    <td className="tabular-nums">{log.gross_weight_kg}</td>
                    <td className="tabular-nums">{log.core_weight_kg}</td>
                    <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{log.net_good_weight_kg}</td>
                    <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 600 }}>{log.waste_weight_kg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showLogForm && (
        <ProductionLogForm orderId={id} onClose={() => setShowLogForm(false)} onSuccess={loadAll} />
      )}

      <ConfirmDeleteModal
        isOpen={deleteOpen}
        title="حذف أمر الشغل"
        itemLabel={`#${order.order_code} — ${order.product_name}`}
        description="سيتم حذف أمر الشغل ومواصفات الفيلم والطباعة والتقطيع وسجلات الإنتاج المرتبطة به نهائياً."
        deleting={deleting}
        onCancel={() => !deleting && setDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await api.delete(`/orders/${order.id}`);
            showToast(`تم حذف الأمر #${order.order_code}`);
            navigate(backUrl);
          } catch (e) {
            showToast(e.response?.data?.error || 'تعذر حذف الأمر', 'error');
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
