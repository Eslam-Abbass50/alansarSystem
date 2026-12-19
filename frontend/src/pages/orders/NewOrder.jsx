import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const TABS = [
  { key: 'basic', label: 'البيانات الأساسية', icon: Icons.Orders },
  { key: 'film', label: 'الفيلم والخلطات الثلاث', icon: Icons.Film },
  { key: 'printing', label: 'الطباعة والسليتر', icon: Icons.Printer },
  { key: 'cutting', label: 'التقطيع والمخزن والسعر', icon: Icons.Scissors },
];

export default function NewOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const copyId = searchParams.get('copy');
  const editId = searchParams.get('edit');
  const { showToast } = useToast();

  const [tab, setTab] = useState('basic');
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(Boolean(copyId || editId));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [order, setOrder] = useState({
    fiscal_year: new Date().getFullYear(),
    line_type: 'STACK',
    order_code: '',
    order_date: new Date().toISOString().slice(0, 10),
    delivery_date: '',
    delivery_status_text: '',
    is_urgent: false,
    order_category: 'COMMERCIAL',
    customer_id: '',
    customer_name_snapshot: '',
    correct_customer_name: '',
    address: '',
    client_po_number: '',
    internal_po_number: '',
    product_name: '',
    ordered_qty_kg: '',
    unit_price: '',
    price_display: '',
    invoice_type: 'NORMAL',
    invoice_type_label: 'عادي',
    sales_rep_name: '',
    prepared_by_code: '',
    prepared_by_name: '',
    customer_deducts_core: '',
    core_type: '',
    core_deduction_notes: '',
    warehouse_notes: '',
    status: 'PENDING',
  });

  const [film, setFilm] = useState({
    material_type: 'لو',
    width_spec: '',
    length_cm: '',
    length_text: '',
    thickness_micron: '',
    thickness_text: '',
    sample_weight_g: '',
    sample_weight_text: '',
    film_color: '',
    corona_treatment: 'NONE',
    treatment_text: 'ساده',
    target_meters: '',
    film_roll_weight: '',
    film_core_weight: '',
    raw_materials_weights: '',
    outer_recipe: '',
    outer_batches: '',
    outer_feed_ratio: '',
    mid_recipe: '',
    mid_batches: '',
    mid_feed_ratio: '',
    inner_recipe: '',
    inner_batches: '',
    inner_feed_ratio: '',
    film_notes: '',
  });

  const [printLam, setPrintLam] = useState({
    colors_count: '',
    colors_count_text: '',
    ink_colors: '',
    print_surface: 'SURFACE',
    unwind_direction: '',
    production_date_label: '',
    cylinder_circumference: '',
    print_target_roll_wt: '',
    print_core_weight_kg: '',
    print_notes: '',
  });

  const [finishing, setFinishing] = useState({
    slit_unit_width_cm: '',
    slit_unwind_dir: '',
    slit_target_wt_or_od: '',
    slit_weight_type: 'قائم',
    slit_core_deduction: '',
    slit_notes: '',
    seal_type: '1 لحام',
    bag_shape: '',
    bag_length_cm: '',
    bag_width_cm: '',
    cut_dimensions: '',
    sack_or_box_weight_kg: '',
    cutting_notes: '',
  });

  useEffect(() => {
    api.get('/customers').then((r) => setCustomers(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!editId && !copyId) {
      api
        .get(`/orders/next-code?line_type=${order.line_type}&year=${order.fiscal_year}`)
        .then((r) => setOrder((o) => (o.order_code ? o : { ...o, order_code: r.data.next_code })))
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const targetId = editId || copyId;
    if (!targetId) return;
    setLoading(true);
    api
      .get(`/orders/${targetId}`)
      .then(({ data }) => {
        const o = data.order || {};
        setOrder((prev) => ({
          ...prev,
          fiscal_year: editId ? o.fiscal_year : new Date().getFullYear(),
          line_type: o.line_type || 'STACK',
          order_code: editId ? o.order_code : '',
          order_date: editId && o.order_date ? o.order_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
          delivery_date: editId && o.delivery_date ? o.delivery_date.slice(0, 10) : '',
          is_urgent: o.is_urgent || false,
          customer_id: o.customer_id?.id || o.customer_id || '',
          customer_name_snapshot: o.customer_id?.trade_name || o.customer_name_snapshot || '',
          correct_customer_name: o.correct_customer_name || '',
          address: o.address || '',
          client_po_number: o.client_po_number || '',
          internal_po_number: o.internal_po_number || '',
          product_name: o.product_name || '',
          ordered_qty_kg: copyId ? '' : o.ordered_qty_kg ?? '',
          unit_price: o.unit_price ?? '',
          price_display: o.price_display || '',
          invoice_type: o.invoice_type || 'NORMAL',
          invoice_type_label: o.invoice_type_label || 'عادي',
          sales_rep_name: o.sales_rep_name || '',
          prepared_by_code: o.prepared_by_code || '',
          prepared_by_name: o.prepared_by_name || '',
          customer_deducts_core: o.customer_deducts_core || '',
          core_type: o.core_type || '',
          core_deduction_notes: o.core_deduction_notes || '',
          warehouse_notes: o.warehouse_notes || '',
        }));
        if (data.film_spec) setFilm((prev) => ({ ...prev, ...data.film_spec }));
        if (data.print_lam_spec) setPrintLam((prev) => ({ ...prev, ...data.print_lam_spec }));
        if (data.finishing_spec) setFinishing((prev) => ({ ...prev, ...data.finishing_spec }));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [editId, copyId]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const selectedCust = customers.find((c) => c.id === order.customer_id);
      const payload = {
        order: {
          ...order,
          customer_id: order.customer_id || null,
          customer_name_snapshot: order.customer_name_snapshot || selectedCust?.trade_name || '',
          ordered_qty_kg: Number(order.ordered_qty_kg) || 0,
          unit_price: order.unit_price !== '' ? Number(order.unit_price) : null,
          delivery_date: order.delivery_date || null,
        },
        film_spec: {
          ...film,
          length_cm: film.length_cm !== '' && film.length_cm != null ? Number(film.length_cm) || null : null,
          thickness_micron: film.thickness_micron !== '' && film.thickness_micron != null ? Number(film.thickness_micron) || null : null,
          sample_weight_g: film.sample_weight_g !== '' && film.sample_weight_g != null ? Number(film.sample_weight_g) || null : null,
          target_meters: film.target_meters !== '' && film.target_meters != null ? Number(film.target_meters) || null : null,
        },
        print_lam_spec: {
          ...printLam,
          colors_count: printLam.colors_count !== '' && printLam.colors_count != null ? Number(printLam.colors_count) : null,
        },
        finishing_spec: { ...finishing },
      };

      if (editId) {
        await api.put(`/orders/${editId}`, payload);
        showToast('تم حفظ التعديلات بنجاح');
        navigate(`/orders/${editId}`);
      } else {
        const { data } = await api.post('/orders', payload);
        showToast('تم إنشاء أمر الشغل بنجاح');
        navigate(`/orders/${data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Loading />;
  const activeIdx = TABS.findIndex((t) => t.key === tab);

  return (
    <div>
      <PageHeader
        title={editId ? `تعديل أمر شغل #${order.order_code}` : 'إنشاء أمر شغل (أستاك)'}
        subtitle="شاملة لجميع أعمدة شيت أمر الشغل والأرشيف: الخلطات الثلاثية، عدد الخلطات، الدفع، السليتر، والتقطيع"
        icon={<Icons.Orders size={20} />}
        backTo="/orders"
        backLabel="العودة لقائمة الأوامر"
      />

      <div className="card mb-4" style={{ padding: '10px 12px' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TABS.map((t, idx) => {
            const IconCmp = t.icon;
            const isActive = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                style={{
                  flex: '1 1 180px', justifyContent: 'flex-start', padding: '10px 14px', borderRadius: 10,
                  background: isActive ? 'var(--brand-700)' : 'var(--bg-subtle)',
                  color: isActive ? '#ffffff' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                }}
              >
                <span style={{
                  width: 24, height: 24, borderRadius: 7,
                  background: isActive ? 'rgba(255,255,255,0.2)' : 'var(--bg-secondary)',
                  color: isActive ? '#fff' : 'var(--text-primary)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800,
                }}>{idx + 1}</span>
                <IconCmp size={16} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card mb-4">
          {tab === 'basic' && (
            <div className="grid-3">
              <Field label="السنة المالية" required>
                <input type="number" value={order.fiscal_year} onChange={(e) => setOrder({ ...order, fiscal_year: +e.target.value })} required />
              </Field>
              <Field label="الخط" required>
                <select value={order.line_type} onChange={(e) => setOrder({ ...order, line_type: e.target.value })}>
                  <option value="STACK">خط الأستاك (STACK)</option>
                  <option value="CENTER">خط السنتر (CENTER)</option>
                </select>
              </Field>
              <Field label="رقم أمر الشغل" required>
                <input value={order.order_code} onChange={(e) => setOrder({ ...order, order_code: e.target.value })} placeholder="957" required />
              </Field>

              <Field label="تاريخ الطلبية" required>
                <input type="date" value={order.order_date} onChange={(e) => setOrder({ ...order, order_date: e.target.value })} required />
              </Field>
              <Field label="تاريخ التسليم">
                <input type="date" value={order.delivery_date} onChange={(e) => setOrder({ ...order, delivery_date: e.target.value })} />
              </Field>
              <Field label="الأولوية">
                <select value={String(order.is_urgent)} onChange={(e) => setOrder({ ...order, is_urgent: e.target.value === 'true' })}>
                  <option value="false">عادي</option>
                  <option value="true">مستعجل</option>
                </select>
              </Field>

              <Field label="اختيار العميل (المعتمدين)">
                <select
                  value={order.customer_id}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    setOrder({
                      ...order,
                      customer_id: e.target.value,
                      customer_name_snapshot: c ? c.trade_name : order.customer_name_snapshot,
                      correct_customer_name: c ? c.legal_invoice_name : order.correct_customer_name,
                    });
                  }}
                >
                  <option value="">— اختر من القائمة أو اكتب يدوياً —</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
                </select>
              </Field>
              <Field label="اسم العميل" required>
                <input value={order.customer_name_snapshot} onChange={(e) => setOrder({ ...order, customer_name_snapshot: e.target.value })} required />
              </Field>
              <Field label="اسم العميل الصحيح">
                <input value={order.correct_customer_name} onChange={(e) => setOrder({ ...order, correct_customer_name: e.target.value })} />
              </Field>

              <Field label="اسم الطلبية / الصنف" required span={2}>
                <input value={order.product_name} onChange={(e) => setOrder({ ...order, product_name: e.target.value })} required />
              </Field>
              <Field label="الكمية المطلوبة (كجم)" required>
                <input type="number" step="0.01" value={order.ordered_qty_kg} onChange={(e) => setOrder({ ...order, ordered_qty_kg: e.target.value })} required />
              </Field>

              <Field label="رقم أمر التوريد"><input value={order.client_po_number} onChange={(e) => setOrder({ ...order, client_po_number: e.target.value })} /></Field>
              <Field label="رقم أمر التوريد الداخلي"><input value={order.internal_po_number} onChange={(e) => setOrder({ ...order, internal_po_number: e.target.value })} /></Field>
              <Field label="العنوان"><input value={order.address} onChange={(e) => setOrder({ ...order, address: e.target.value })} /></Field>
            </div>
          )}

          {tab === 'film' && (
            <div>
              <div className="grid-3 mb-4">
                <Field label="نوع المنتج">
                  <select value={film.material_type} onChange={(e) => setFilm({ ...film, material_type: e.target.value })}>
                    <option value="لو">لو (LDPE)</option>
                    <option value="هاي">هاي (HDPE)</option>
                    <option value="هاي محبب">هاي محبب</option>
                    <option value="هيفي">هيفي (HEAVY)</option>
                    <option value="شرنك">شرنك (SHRINK)</option>
                    <option value="بروبلين">بروبلين</option>
                    <option value="PET">PET</option>
                    <option value="BOPP">BOPP</option>
                    <option value="CPP">CPP</option>
                  </select>
                </Field>
                <Field label="العرض"><input value={film.width_spec} onChange={(e) => setFilm({ ...film, width_spec: e.target.value })} placeholder="45/5/5" /></Field>
                <Field label="الطول"><input value={film.length_text} onChange={(e) => setFilm({ ...film, length_text: e.target.value, length_cm: parseFloat(e.target.value) || '' })} placeholder="90.0 سم / رول" /></Field>
                <Field label="السمك"><input value={film.thickness_text} onChange={(e) => setFilm({ ...film, thickness_text: e.target.value, thickness_micron: parseFloat(e.target.value) || '' })} placeholder="30-35 ميكرون" /></Field>
                <Field label="وزن العينة"><input value={film.sample_weight_text} onChange={(e) => setFilm({ ...film, sample_weight_text: e.target.value })} placeholder="25 جم" /></Field>
                <Field label="لون الفيلم"><input value={film.film_color} onChange={(e) => setFilm({ ...film, film_color: e.target.value })} placeholder="شفاف / أبيض" /></Field>
                <Field label="المعالجة"><input value={film.treatment_text} onChange={(e) => setFilm({ ...film, treatment_text: e.target.value })} placeholder="ساده / معالج وجهين" /></Field>
                <Field label="وزن رول الفيلم"><input value={film.film_roll_weight} onChange={(e) => setFilm({ ...film, film_roll_weight: e.target.value })} /></Field>
                <Field label="وزن كور الفيلم"><input value={film.film_core_weight} onChange={(e) => setFilm({ ...film, film_core_weight: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>الخلطة الثلاثية وعدد الخلطات والدفع</h4>
              <div className="grid-3 mb-3">
                <Field label="خارجي"><input value={film.outer_recipe} onChange={(e) => setFilm({ ...film, outer_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الخارجي"><input value={film.outer_batches} onChange={(e) => setFilm({ ...film, outer_batches: e.target.value })} /></Field>
                <Field label="دفع الخارجي"><input value={film.outer_feed_ratio} onChange={(e) => setFilm({ ...film, outer_feed_ratio: e.target.value })} /></Field>

                <Field label="وسط"><input value={film.mid_recipe} onChange={(e) => setFilm({ ...film, mid_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الوسط"><input value={film.mid_batches} onChange={(e) => setFilm({ ...film, mid_batches: e.target.value })} /></Field>
                <Field label="دفع الوسط"><input value={film.mid_feed_ratio} onChange={(e) => setFilm({ ...film, mid_feed_ratio: e.target.value })} /></Field>

                <Field label="داخلي"><input value={film.inner_recipe} onChange={(e) => setFilm({ ...film, inner_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الداخلي"><input value={film.inner_batches} onChange={(e) => setFilm({ ...film, inner_batches: e.target.value })} /></Field>
                <Field label="دفع الداخلي"><input value={film.inner_feed_ratio} onChange={(e) => setFilm({ ...film, inner_feed_ratio: e.target.value })} /></Field>
              </div>

              <div className="grid-2">
                <Field label="أوزان الخامات الإجمالية"><input value={film.raw_materials_weights} onChange={(e) => setFilm({ ...film, raw_materials_weights: e.target.value })} /></Field>
                <Field label="ملاحظات الفيلم"><input value={film.film_notes} onChange={(e) => setFilm({ ...film, film_notes: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {tab === 'printing' && (
            <div>
              <h4 className="mb-2">قسم الطباعة</h4>
              <div className="grid-3 mb-4">
                <Field label="عدد الألوان"><input type="number" value={printLam.colors_count} onChange={(e) => setPrintLam({ ...printLam, colors_count: e.target.value, colors_count_text: e.target.value ? `${e.target.value} لون` : '' })} /></Field>
                <Field label="ألوان الطباعة"><input value={printLam.ink_colors} onChange={(e) => setPrintLam({ ...printLam, ink_colors: e.target.value })} /></Field>
                <Field label="تاريخ الإنتاج / بيانات"><input value={printLam.production_date_label} onChange={(e) => setPrintLam({ ...printLam, production_date_label: e.target.value })} /></Field>
                <Field label="محيط السليندر"><input value={printLam.cylinder_circumference} onChange={(e) => setPrintLam({ ...printLam, cylinder_circumference: e.target.value })} /></Field>
                <Field label="وزن الرول في الطباعة"><input value={printLam.print_target_roll_wt} onChange={(e) => setPrintLam({ ...printLam, print_target_roll_wt: e.target.value })} /></Field>
                <Field label="وزن كور الطباعة"><input value={printLam.print_core_weight_kg} onChange={(e) => setPrintLam({ ...printLam, print_core_weight_kg: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>قسم السليتر</h4>
              <div className="grid-3">
                <Field label="عرض الوحدة السليتر"><input value={finishing.slit_unit_width_cm} onChange={(e) => setFinishing({ ...finishing, slit_unit_width_cm: e.target.value })} /></Field>
                <Field label="اتجاه اللف السليتر"><input value={finishing.slit_unwind_dir} onChange={(e) => setFinishing({ ...finishing, slit_unwind_dir: e.target.value })} /></Field>
                <Field label="الوزن السليتر / القطر الخارجي"><input value={finishing.slit_target_wt_or_od} onChange={(e) => setFinishing({ ...finishing, slit_target_wt_or_od: e.target.value })} /></Field>
                <Field label="نوع الوزن السليتر"><input value={finishing.slit_weight_type} onChange={(e) => setFinishing({ ...finishing, slit_weight_type: e.target.value })} /></Field>
                <Field label="خصم الكور السليتر"><input value={finishing.slit_core_deduction} onChange={(e) => setFinishing({ ...finishing, slit_core_deduction: e.target.value })} /></Field>
                <Field label="ملاحظات السليتر"><input value={finishing.slit_notes} onChange={(e) => setFinishing({ ...finishing, slit_notes: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {tab === 'cutting' && (
            <div>
              <h4 className="mb-2">قسم التقطيع</h4>
              <div className="grid-3 mb-4">
                <Field label="نوع اللحام"><input value={finishing.seal_type} onChange={(e) => setFinishing({ ...finishing, seal_type: e.target.value })} placeholder="1 لحام / 2 لحام / رول" /></Field>
                <Field label="شكل المنتج"><input value={finishing.bag_shape} onChange={(e) => setFinishing({ ...finishing, bag_shape: e.target.value })} placeholder="كيس 45*90 سم" /></Field>
                <Field label="وزن الشيكارة"><input value={finishing.sack_or_box_weight_kg} onChange={(e) => setFinishing({ ...finishing, sack_or_box_weight_kg: e.target.value })} /></Field>
                <Field label="طول الكيس"><input value={finishing.bag_length_cm} onChange={(e) => setFinishing({ ...finishing, bag_length_cm: e.target.value })} /></Field>
                <Field label="عرض الكيس"><input value={finishing.bag_width_cm} onChange={(e) => setFinishing({ ...finishing, bag_width_cm: e.target.value })} /></Field>
                <Field label="مقاس التفصيل"><input value={finishing.cut_dimensions} onChange={(e) => setFinishing({ ...finishing, cut_dimensions: e.target.value })} /></Field>
                <Field label="ملاحظات التقطيع" span={3}><textarea rows={2} value={finishing.cutting_notes} onChange={(e) => setFinishing({ ...finishing, cutting_notes: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>المخزن والسعر والإدارة</h4>
              <div className="grid-3">
                <Field label="السعر (رقم)"><input type="number" step="0.01" value={order.unit_price} onChange={(e) => setOrder({ ...order, unit_price: e.target.value })} /></Field>
                <Field label="السعر (نص للطباعة)"><input value={order.price_display} onChange={(e) => setOrder({ ...order, price_display: e.target.value })} placeholder="100 غير" /></Field>
                <Field label="نوع الإذن">
                  <select value={order.invoice_type} onChange={(e) => setOrder({ ...order, invoice_type: e.target.value, invoice_type_label: e.target.options[e.target.selectedIndex].text })}>
                    <option value="NORMAL">عادي</option>
                    <option value="INVOICE">فاتورة</option>
                    <option value="FREE_ZONE">منطقة حرة</option>
                  </select>
                </Field>
                <Field label="العميل يخصم كور"><input value={order.customer_deducts_core} onChange={(e) => setOrder({ ...order, customer_deducts_core: e.target.value })} /></Field>
                <Field label="نوع الكور"><input value={order.core_type} onChange={(e) => setOrder({ ...order, core_type: e.target.value })} /></Field>
                <Field label="خصم الكور"><input value={order.core_deduction_notes} onChange={(e) => setOrder({ ...order, core_deduction_notes: e.target.value })} /></Field>
                <Field label="كود المعد"><input value={order.prepared_by_code} onChange={(e) => setOrder({ ...order, prepared_by_code: e.target.value })} /></Field>
                <Field label="معد التقرير"><input value={order.prepared_by_name} onChange={(e) => setOrder({ ...order, prepared_by_name: e.target.value })} placeholder="محمد شحاته" /></Field>
                <Field label="اسم المندوب"><input value={order.sales_rep_name} onChange={(e) => setOrder({ ...order, sales_rep_name: e.target.value })} /></Field>
                <Field label="ملاحظات للمخزن" span={3}><textarea rows={2} value={order.warehouse_notes} onChange={(e) => setOrder({ ...order, warehouse_notes: e.target.value })} /></Field>
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="alert alert-danger"><Icons.AlertTriangle size={16} /><span>{error}</span></div>
        )}

        <div className="flex-between">
          <div style={{ display: 'flex', gap: 8 }}>
            {activeIdx > 0 && (
              <button type="button" className="btn-secondary" onClick={() => setTab(TABS[activeIdx - 1].key)}>
                <Icons.ArrowRight size={15} /><span>السابق</span>
              </button>
            )}
            {activeIdx < TABS.length - 1 && (
              <button type="button" className="btn-secondary" onClick={() => setTab(TABS[activeIdx + 1].key)}>
                <span>التالي</span><Icons.ArrowLeft size={15} />
              </button>
            )}
          </div>
          <button type="submit" className="btn btn-lg" disabled={submitting}>
            <Icons.Save size={17} />
            <span>{submitting ? 'جاري الحفظ...' : editId ? 'حفظ التعديلات' : 'حفظ أمر الشغل'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, required, span, children }) {
  const spanClass = span ? ` col-span-${span}` : '';
  return (
    <div className={`form-group${spanClass}`} style={{ marginBottom: 0 }}>
      <label>{label}{required && <span className="required">*</span>}</label>
      {children}
    </div>
  );
}
