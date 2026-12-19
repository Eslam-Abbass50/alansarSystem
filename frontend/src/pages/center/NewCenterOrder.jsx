import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const TABS = [
  { key: 'basic', label: 'البيانات الأساسية', icon: Icons.Orders },
  { key: 'film', label: 'فيلم البولي إيثيلين والخلطات', icon: Icons.Film },
  { key: 'lamination', label: 'خامات الطباعة والتبطين والصمغ', icon: Icons.Layers },
  { key: 'printing', label: 'مواصفات الطباعة والسلندر', icon: Icons.Printer },
  { key: 'slitter', label: 'السليتر والتقطيع', icon: Icons.Scissors },
  { key: 'commercial', label: 'المخزن والأسعار', icon: Icons.Dollar },
];

export default function NewCenterOrder() {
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
    order_code: '',
    order_date: new Date().toISOString().slice(0, 10),
    delivery_date: '',
    delivery_status_text: '',
    is_urgent: false,
    order_condition: 'جديدة',
    order_category: 'COMMERCIAL',
    customer_id: '',
    customer_name_snapshot: '',
    client_po_number: '',
    product_name: '',
    ordered_qty_kg: '',
    raw_qty_text: '',
    unit_price: '',
    price_display: '',
    plate_cost: '',
    plate_cost_display: '',
    invoice_type: 'INVOICE',
    invoice_type_label: 'فاتورة',
    prepared_by_code: '',
    prepared_by_name: '',
    sales_rep_name: '',
    customer_deducts_core: '',
    core_type: '',
    core_deduction_notes: '',
    warehouse_notes: '',
    notes: '',
  });

  const [film, setFilm] = useState({
    pe_qty_kg: '',
    pe_qty_text: '',
    material_type: 'لو',
    width_spec: '',
    film_color: '',
    thickness_text: '',
    corona_treatment: 'BOTH_SIDES',
    treatment_text: 'وجهين',
    film_roll_weight: '',
    target_meters: '',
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
    print_substrate: '',
    print_sub_width: '',
    print_sub_thick: '',
    print_sub_qty_kg: '',
    print_sub_treatment: '',
    print_notes: '',
    lam1_substrate: '',
    lam1_width: '',
    lam1_thick: '',
    lam1_qty_kg: '',
    lam2_substrate: '',
    lam2_width: '',
    lam2_thick: '',
    lam2_qty_kg: '',
    glue_type: '',
    resin_ratio: '',
    hardener_ratio: '',
    colors_count: '',
    colors_count_text: '',
    ink_colors: '',
    print_surface: 'REVERSE',
    print_type_text: 'عكسي',
    unwind_direction: '',
    production_date_label: '',
    cylinder_circumference: '',
    repeat_length_count: '',
    photocell_spec: '',
    unit_width_cm: '',
    repeat_width_count: '',
    gear_teeth: '',
    plate_thickness: '',
    anilox: '',
    viscosity: '',
  });

  const [finishing, setFinishing] = useState({
    slit_unit_width_cm: '',
    slit_unwind_dir: '',
    slit_target_meters: '',
    slit_target_wt_or_od: '',
    slit_weight_type: 'قائم',
    slit_core_inner_diam: '',
    slit_core_deduction: '',
    slit_notes: '',
    cut_dimensions: '',
    bag_shape: '',
    bag_length_cm: '',
    bag_width_cm: '',
    seal_type: '',
    sack_or_box_weight_kg: '',
    cutting_notes: '',
  });

  useEffect(() => {
    api.get('/customers').then((r) => setCustomers(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!editId && !copyId) {
      api
        .get(`/orders/next-code?line_type=CENTER&year=${order.fiscal_year}`)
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
          order_code: editId ? o.order_code : '',
          order_date: editId && o.order_date ? o.order_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
          delivery_date: editId && o.delivery_date ? o.delivery_date.slice(0, 10) : '',
          delivery_status_text: o.delivery_status_text || '',
          is_urgent: o.is_urgent || false,
          order_condition: copyId ? 'قديمة' : o.order_condition || 'جديدة',
          order_category: o.order_category || 'COMMERCIAL',
          customer_id: o.customer_id?.id || o.customer_id || '',
          customer_name_snapshot: o.customer_id?.trade_name || o.customer_name_snapshot || '',
          client_po_number: o.client_po_number || '',
          product_name: o.product_name || '',
          ordered_qty_kg: copyId ? '' : o.ordered_qty_kg ?? '',
          raw_qty_text: o.raw_qty_text || '',
          unit_price: o.unit_price ?? '',
          price_display: o.price_display || '',
          plate_cost: o.plate_cost ?? '',
          plate_cost_display: o.plate_cost_display || '',
          invoice_type: o.invoice_type || 'INVOICE',
          invoice_type_label: o.invoice_type_label || 'فاتورة',
          prepared_by_code: o.prepared_by_code || '',
          prepared_by_name: o.prepared_by_name || '',
          sales_rep_name: o.sales_rep_name || '',
          customer_deducts_core: o.customer_deducts_core || '',
          core_type: o.core_type || '',
          core_deduction_notes: o.core_deduction_notes || '',
          warehouse_notes: o.warehouse_notes || '',
          notes: o.notes || '',
        }));
        if (data.film_spec) {
          setFilm((prev) => ({ ...prev, ...data.film_spec, pe_qty_kg: data.film_spec.pe_qty_kg ?? '', target_meters: data.film_spec.target_meters ?? '' }));
        }
        if (data.print_lam_spec) {
          setPrintLam((prev) => ({
            ...prev,
            ...data.print_lam_spec,
            colors_count: data.print_lam_spec.colors_count ?? '',
            repeat_length_count: data.print_lam_spec.repeat_length_count ?? '',
            repeat_width_count: data.print_lam_spec.repeat_width_count ?? '',
          }));
        }
        if (data.finishing_spec) {
          setFinishing((prev) => ({ ...prev, ...data.finishing_spec }));
        }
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
          line_type: 'CENTER',
          customer_id: order.customer_id || null,
          customer_name_snapshot: order.customer_name_snapshot || selectedCust?.trade_name || '',
          ordered_qty_kg: Number(order.ordered_qty_kg) || 0,
          unit_price: order.unit_price !== '' ? Number(order.unit_price) : null,
          plate_cost: order.plate_cost !== '' ? Number(order.plate_cost) : 0,
          delivery_date: order.delivery_date || null,
        },
        film_spec: {
          ...film,
          pe_qty_kg: film.pe_qty_kg !== '' ? Number(film.pe_qty_kg) : null,
          target_meters: film.target_meters !== '' ? Number(film.target_meters) : null,
        },
        print_lam_spec: {
          ...printLam,
          colors_count: printLam.colors_count !== '' ? Number(printLam.colors_count) : null,
          repeat_length_count: printLam.repeat_length_count !== '' ? Number(printLam.repeat_length_count) : null,
          repeat_width_count: printLam.repeat_width_count !== '' ? Number(printLam.repeat_width_count) : null,
        },
        finishing_spec: { ...finishing },
      };

      if (editId) {
        await api.put(`/orders/${editId}`, payload);
        showToast('تم تحديث أمر السنتر بنجاح');
        navigate(`/center/${editId}`);
      } else {
        const { data } = await api.post('/orders', payload);
        showToast('تم إنشاء أمر السنتر بنجاح');
        navigate(`/center/${data.id}`);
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
        title={editId ? `تعديل أمر سنتر #${order.order_code}` : copyId ? 'نسخ وتعديل أمر سنتر' : 'إنشاء أمر سنتر جديد'}
        subtitle="تغطية كاملة لجدول السنتر (72 عمود): الفيلم، التبطين والصمغ، الطباعة، السليتر، التفصيل، والأسعار"
        icon={<Icons.Layers size={20} />}
        backTo="/center"
        backLabel="العودة إلى السنتر"
      />

      {/* Stepper Tabs */}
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
                  flex: '1 1 155px',
                  justifyContent: 'flex-start',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: isActive ? 'var(--brand-700)' : 'var(--bg-subtle)',
                  color: isActive ? '#ffffff' : 'var(--text-secondary)',
                  border: isActive ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                  fontSize: 12.5,
                }}
              >
                <span
                  style={{
                    width: 22, height: 22, borderRadius: 6,
                    background: isActive ? 'rgba(255,255,255,0.2)' : 'var(--bg-secondary)',
                    color: isActive ? '#fff' : 'var(--text-primary)',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11.5, fontWeight: 800,
                  }}
                >
                  {idx + 1}
                </span>
                <IconCmp size={15} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card mb-4">
          {tab === 'basic' && (
            <div className="grid-3">
              <Field label="كود أمر السنتر" required>
                <input
                  value={order.order_code}
                  onChange={(e) => setOrder({ ...order, order_code: e.target.value })}
                  placeholder="مثال: A616"
                  required
                />
              </Field>
              <Field label="السنة المالية" required>
                <input
                  type="number"
                  value={order.fiscal_year}
                  onChange={(e) => setOrder({ ...order, fiscal_year: +e.target.value })}
                  required
                />
              </Field>
              <Field label="حالة الطلبية">
                <select value={order.order_condition} onChange={(e) => setOrder({ ...order, order_condition: e.target.value })}>
                  <option value="جديدة">جديدة</option>
                  <option value="قديمة">قديمة (تكراري)</option>
                  <option value="عينة">عينة</option>
                </select>
              </Field>
              <Field label="تاريخ الطلبية" required>
                <input type="date" value={order.order_date} onChange={(e) => setOrder({ ...order, order_date: e.target.value })} required />
              </Field>
              <Field label="تاريخ التسليم">
                <input type="date" value={order.delivery_date} onChange={(e) => setOrder({ ...order, delivery_date: e.target.value })} />
              </Field>
              <Field label="حالة التسليم النصية">
                <input
                  value={order.delivery_status_text}
                  onChange={(e) => setOrder({ ...order, delivery_status_text: e.target.value })}
                  placeholder="تم التنفيذ / لم ينفذ / مستعجل"
                />
              </Field>

              <Field label="اختيار العميل (من الدليل)">
                <select
                  value={order.customer_id}
                  onChange={(e) => {
                    const c = customers.find((x) => x.id === e.target.value);
                    setOrder({ ...order, customer_id: e.target.value, customer_name_snapshot: c ? c.trade_name : order.customer_name_snapshot });
                  }}
                >
                  <option value="">— اختر أو اكتب بالأسفل —</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.trade_name}</option>)}
                </select>
              </Field>
              <Field label="اسم العميل" required>
                <input
                  value={order.customer_name_snapshot}
                  onChange={(e) => setOrder({ ...order, customer_name_snapshot: e.target.value })}
                  placeholder="اسم العميل كما يظهر ببطاقة التشغيل"
                  required
                />
              </Field>
              <Field label="رقم أمر التوريد">
                <input value={order.client_po_number} onChange={(e) => setOrder({ ...order, client_po_number: e.target.value })} />
              </Field>

              <Field label="اسم الطلبية (الصنف)" required span={2}>
                <input
                  value={order.product_name}
                  onChange={(e) => setOrder({ ...order, product_name: e.target.value })}
                  placeholder="مثال: ارز الوطنية / رول تغليف..."
                  required
                />
              </Field>
              <Field label="الكمية المطلوبة الإجمالية (كجم)" required>
                <input
                  type="number" step="0.01"
                  value={order.ordered_qty_kg}
                  onChange={(e) => setOrder({ ...order, ordered_qty_kg: e.target.value })}
                  required
                />
              </Field>

              <Field label="نوع الطلب">
                <select value={order.order_category} onChange={(e) => setOrder({ ...order, order_category: e.target.value })}>
                  <option value="COMMERCIAL">تجاري</option>
                  <option value="SAMPLE">عينة</option>
                </select>
              </Field>
              <Field label="الأولوية">
                <select value={String(order.is_urgent)} onChange={(e) => setOrder({ ...order, is_urgent: e.target.value === 'true' })}>
                  <option value="false">عادي</option>
                  <option value="true">مستعجل</option>
                </select>
              </Field>
              <Field label="معد التقرير / الكود">
                <input
                  value={order.prepared_by_name}
                  onChange={(e) => setOrder({ ...order, prepared_by_name: e.target.value })}
                  placeholder="مثال: محمد شحاته"
                />
              </Field>
            </div>
          )}

          {tab === 'film' && (
            <div>
              <div className="grid-3 mb-4">
                <Field label="الكمية المطلوبة من البولي إيثيلين (كجم)">
                  <input type="number" step="0.01" value={film.pe_qty_kg} onChange={(e) => setFilm({ ...film, pe_qty_kg: e.target.value })} />
                </Field>
                <Field label="نوع المنتج">
                  <input value={film.material_type} onChange={(e) => setFilm({ ...film, material_type: e.target.value })} placeholder="لو / هاي / شرنك / بولي إيثيلين" />
                </Field>
                <Field label="عرض الفيلم">
                  <input value={film.width_spec} onChange={(e) => setFilm({ ...film, width_spec: e.target.value })} placeholder="77سم سليتر فردة واحدة" />
                </Field>
                <Field label="لون الفيلم">
                  <input value={film.film_color} onChange={(e) => setFilm({ ...film, film_color: e.target.value })} placeholder="شفاف / أبيض" />
                </Field>
                <Field label="سمك الفيلم (ميكرون)">
                  <input value={film.thickness_text} onChange={(e) => setFilm({ ...film, thickness_text: e.target.value })} placeholder="42 / 20-22" />
                </Field>
                <Field label="المعالجة">
                  <input value={film.treatment_text} onChange={(e) => setFilm({ ...film, treatment_text: e.target.value })} placeholder="وجهين / وجه واحد / سادة" />
                </Field>
                <Field label="وزن الرول">
                  <input value={film.film_roll_weight} onChange={(e) => setFilm({ ...film, film_roll_weight: e.target.value })} />
                </Field>
                <Field label="الطول المتري للفيلم (متر)">
                  <input type="number" value={film.target_meters} onChange={(e) => setFilm({ ...film, target_meters: e.target.value })} />
                </Field>
                <Field label="أوزان الخامات">
                  <input value={film.raw_materials_weights} onChange={(e) => setFilm({ ...film, raw_materials_weights: e.target.value })} />
                </Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>الخلطات الثلاثية (خارجي / وسط / داخلي)</h4>
              <div className="grid-3 mb-3">
                <Field label="خلطة الخارجي"><input value={film.outer_recipe} onChange={(e) => setFilm({ ...film, outer_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الخارجي"><input value={film.outer_batches} onChange={(e) => setFilm({ ...film, outer_batches: e.target.value })} /></Field>
                <Field label="دفع الخارجي (%)"><input value={film.outer_feed_ratio} onChange={(e) => setFilm({ ...film, outer_feed_ratio: e.target.value })} /></Field>

                <Field label="خلطة الوسط"><input value={film.mid_recipe} onChange={(e) => setFilm({ ...film, mid_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الوسط"><input value={film.mid_batches} onChange={(e) => setFilm({ ...film, mid_batches: e.target.value })} /></Field>
                <Field label="دفع الوسط (%)"><input value={film.mid_feed_ratio} onChange={(e) => setFilm({ ...film, mid_feed_ratio: e.target.value })} /></Field>

                <Field label="خلطة الداخلي"><input value={film.inner_recipe} onChange={(e) => setFilm({ ...film, inner_recipe: e.target.value })} /></Field>
                <Field label="عدد خلطات الداخلي"><input value={film.inner_batches} onChange={(e) => setFilm({ ...film, inner_batches: e.target.value })} /></Field>
                <Field label="دفع الداخلي (%)"><input value={film.inner_feed_ratio} onChange={(e) => setFilm({ ...film, inner_feed_ratio: e.target.value })} /></Field>
              </div>

              <Field label="ملاحظات الفيلم بولي إيثيلين">
                <textarea rows={2} value={film.film_notes} onChange={(e) => setFilm({ ...film, film_notes: e.target.value })} placeholder="وزن 2م يعطي 61-62 جم للتأكيد..." />
              </Field>
            </div>
          )}

          {tab === 'lamination' && (
            <div>
              <h4 className="mb-2">خامة الطباعة الأساسية</h4>
              <div className="grid-3 mb-4">
                <Field label="خامة الطباعة"><input value={printLam.print_substrate} onChange={(e) => setPrintLam({ ...printLam, print_substrate: e.target.value })} placeholder="بولي استر / بولي بروبلين / هاي" /></Field>
                <Field label="عرض خامة الطباعة"><input value={printLam.print_sub_width} onChange={(e) => setPrintLam({ ...printLam, print_sub_width: e.target.value })} placeholder="76.00 سم" /></Field>
                <Field label="سمك خامة الطباعة"><input value={printLam.print_sub_thick} onChange={(e) => setPrintLam({ ...printLam, print_sub_thick: e.target.value })} placeholder="12 ميكرون" /></Field>
                <Field label="كمية خامة الطباعة"><input value={printLam.print_sub_qty_kg} onChange={(e) => setPrintLam({ ...printLam, print_sub_qty_kg: e.target.value })} placeholder="630 كجم" /></Field>
                <Field label="معالجة خامة الطباعة"><input value={printLam.print_sub_treatment} onChange={(e) => setPrintLam({ ...printLam, print_sub_treatment: e.target.value })} placeholder="كيميائي / كورونا" /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>خامة التبطين 1</h4>
              <div className="grid-4 mb-4">
                <Field label="خامة التبطين 1"><input value={printLam.lam1_substrate} onChange={(e) => setPrintLam({ ...printLam, lam1_substrate: e.target.value })} placeholder="بولي إيثيلين شفاف / كاست" /></Field>
                <Field label="عرض التبطين 1"><input value={printLam.lam1_width} onChange={(e) => setPrintLam({ ...printLam, lam1_width: e.target.value })} /></Field>
                <Field label="سمك التبطين 1"><input value={printLam.lam1_thick} onChange={(e) => setPrintLam({ ...printLam, lam1_thick: e.target.value })} /></Field>
                <Field label="كمية التبطين 1"><input value={printLam.lam1_qty_kg} onChange={(e) => setPrintLam({ ...printLam, lam1_qty_kg: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>خامة التبطين 2</h4>
              <div className="grid-4 mb-4">
                <Field label="خامة التبطين 2"><input value={printLam.lam2_substrate} onChange={(e) => setPrintLam({ ...printLam, lam2_substrate: e.target.value })} /></Field>
                <Field label="عرض التبطين 2"><input value={printLam.lam2_width} onChange={(e) => setPrintLam({ ...printLam, lam2_width: e.target.value })} /></Field>
                <Field label="سمك التبطين 2"><input value={printLam.lam2_thick} onChange={(e) => setPrintLam({ ...printLam, lam2_thick: e.target.value })} /></Field>
                <Field label="كمية التبطين 2"><input value={printLam.lam2_qty_kg} onChange={(e) => setPrintLam({ ...printLam, lam2_qty_kg: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>مواصفات الصمغ (O.W.CENTER)</h4>
              <div className="grid-3">
                <Field label="نوع الصمغ"><input value={printLam.glue_type} onChange={(e) => setPrintLam({ ...printLam, glue_type: e.target.value })} placeholder="morchan" /></Field>
                <Field label="نسبة الريزن"><input value={printLam.resin_ratio} onChange={(e) => setPrintLam({ ...printLam, resin_ratio: e.target.value })} placeholder="100" /></Field>
                <Field label="نسبة المثبت"><input value={printLam.hardener_ratio} onChange={(e) => setPrintLam({ ...printLam, hardener_ratio: e.target.value })} placeholder="80" /></Field>
              </div>
            </div>
          )}

          {tab === 'printing' && (
            <div className="grid-3">
              <Field label="عدد الألوان"><input type="number" value={printLam.colors_count} onChange={(e) => setPrintLam({ ...printLam, colors_count: e.target.value, colors_count_text: e.target.value ? `${e.target.value} لون` : '' })} /></Field>
              <Field label="ألوان الطباعة"><input value={printLam.ink_colors} onChange={(e) => setPrintLam({ ...printLam, ink_colors: e.target.value })} placeholder="أسود+أبيض+سيان+ماجنتا+أصفر" /></Field>
              <Field label="نوع الطباعة">
                <select value={printLam.print_surface || 'REVERSE'} onChange={(e) => setPrintLam({ ...printLam, print_surface: e.target.value, print_type_text: e.target.value === 'REVERSE' ? 'عكسي' : 'سطحي' })}>
                  <option value="REVERSE">عكسي</option>
                  <option value="SURFACE">سطحي</option>
                </select>
              </Field>
              <Field label="اتجاه اللف المطبعة"><input value={printLam.unwind_direction} onChange={(e) => setPrintLam({ ...printLam, unwind_direction: e.target.value })} /></Field>
              <Field label="تاريخ الإنتاج (المطبوع)"><input value={printLam.production_date_label} onChange={(e) => setPrintLam({ ...printLam, production_date_label: e.target.value })} placeholder="أكتوبر ونوفمبر" /></Field>
              <Field label="محيط السليندر (سم)"><input value={printLam.cylinder_circumference} onChange={(e) => setPrintLam({ ...printLam, cylinder_circumference: e.target.value })} /></Field>
              <Field label="عدد التكرار في الطول"><input type="number" value={printLam.repeat_length_count} onChange={(e) => setPrintLam({ ...printLam, repeat_length_count: e.target.value })} /></Field>
              <Field label="الفوتوسيل"><input value={printLam.photocell_spec} onChange={(e) => setPrintLam({ ...printLam, photocell_spec: e.target.value })} /></Field>
              <Field label="عرض الوحدة (سم)"><input value={printLam.unit_width_cm} onChange={(e) => setPrintLam({ ...printLam, unit_width_cm: e.target.value })} /></Field>
              <Field label="عدد التكرار في العرض"><input type="number" value={printLam.repeat_width_count} onChange={(e) => setPrintLam({ ...printLam, repeat_width_count: e.target.value })} /></Field>
              <Field label="الترس"><input value={printLam.gear_teeth} onChange={(e) => setPrintLam({ ...printLam, gear_teeth: e.target.value })} /></Field>
              <Field label="سمك السريل (مم)"><input value={printLam.plate_thickness} onChange={(e) => setPrintLam({ ...printLam, plate_thickness: e.target.value })} placeholder="1.14 / 1.7 / 2.54" /></Field>
              <Field label="انالوكس"><input value={printLam.anilox} onChange={(e) => setPrintLam({ ...printLam, anilox: e.target.value })} /></Field>
              <Field label="اللزوجة"><input value={printLam.viscosity} onChange={(e) => setPrintLam({ ...printLam, viscosity: e.target.value })} /></Field>
              <Field label="ملاحظات الطباعة" span={3}><textarea rows={2} value={printLam.print_notes} onChange={(e) => setPrintLam({ ...printLam, print_notes: e.target.value })} /></Field>
            </div>
          )}

          {tab === 'slitter' && (
            <div>
              <h4 className="mb-2">قسم السليتر</h4>
              <div className="grid-3 mb-4">
                <Field label="عرض وحدة السليتر"><input value={finishing.slit_unit_width_cm} onChange={(e) => setFinishing({ ...finishing, slit_unit_width_cm: e.target.value })} placeholder="37.00 سم" /></Field>
                <Field label="اتجاه اللف سليتر"><input value={finishing.slit_unwind_dir} onChange={(e) => setFinishing({ ...finishing, slit_unwind_dir: e.target.value })} /></Field>
                <Field label="الطول المتري"><input value={finishing.slit_target_meters} onChange={(e) => setFinishing({ ...finishing, slit_target_meters: e.target.value })} /></Field>
                <Field label="الوزن / القطر الخارجي"><input value={finishing.slit_target_wt_or_od} onChange={(e) => setFinishing({ ...finishing, slit_target_wt_or_od: e.target.value })} placeholder="30 سم / أقصى قطر" /></Field>
                <Field label="نوع الوزن">
                  <select value={finishing.slit_weight_type} onChange={(e) => setFinishing({ ...finishing, slit_weight_type: e.target.value })}>
                    <option value="قائم">قائم</option>
                    <option value="صافي">صافي</option>
                    <option value="قائم على الاستيكر">قائم على الاستيكر</option>
                  </select>
                </Field>
                <Field label="خصم الكور سليتر"><input value={finishing.slit_core_deduction} onChange={(e) => setFinishing({ ...finishing, slit_core_deduction: e.target.value })} placeholder="نصف الكور / كل الكور" /></Field>
                <Field label="قطر الكور الداخلي"><input value={finishing.slit_core_inner_diam} onChange={(e) => setFinishing({ ...finishing, slit_core_inner_diam: e.target.value })} /></Field>
                <Field label="ملاحظات السليتر" span={2}><input value={finishing.slit_notes} onChange={(e) => setFinishing({ ...finishing, slit_notes: e.target.value })} /></Field>
              </div>

              <h4 className="mb-2" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>قسم التقطيع والتفصيل</h4>
              <div className="grid-3">
                <Field label="مقاس التفصيل"><input value={finishing.cut_dimensions} onChange={(e) => setFinishing({ ...finishing, cut_dimensions: e.target.value })} placeholder="شيت 31*30 سم" /></Field>
                <Field label="شكل المنتج"><input value={finishing.bag_shape} onChange={(e) => setFinishing({ ...finishing, bag_shape: e.target.value })} placeholder="رولات / شيت / كيس لحام ثلاثي" /></Field>
                <Field label="وزن الشيكارة / الكرتونة"><input value={finishing.sack_or_box_weight_kg} onChange={(e) => setFinishing({ ...finishing, sack_or_box_weight_kg: e.target.value })} /></Field>
                <Field label="عرض الكيس"><input value={finishing.bag_width_cm} onChange={(e) => setFinishing({ ...finishing, bag_width_cm: e.target.value })} /></Field>
                <Field label="طول الكيس"><input value={finishing.bag_length_cm} onChange={(e) => setFinishing({ ...finishing, bag_length_cm: e.target.value })} /></Field>
                <Field label="نوع اللحام"><input value={finishing.seal_type} onChange={(e) => setFinishing({ ...finishing, seal_type: e.target.value })} /></Field>
                <Field label="ملاحظات التقطيع" span={3}><textarea rows={2} value={finishing.cutting_notes} onChange={(e) => setFinishing({ ...finishing, cutting_notes: e.target.value })} /></Field>
              </div>
            </div>
          )}

          {tab === 'commercial' && (
            <div className="grid-3">
              <Field label="السعر (رقم)"><input type="number" step="0.01" value={order.unit_price} onChange={(e) => setOrder({ ...order, unit_price: e.target.value })} /></Field>
              <Field label="نص السعر (للعرض والطباعة)"><input value={order.price_display} onChange={(e) => setOrder({ ...order, price_display: e.target.value })} placeholder="مثال: 160 غير / شامل" /></Field>
              <Field label="نوع الإذن">
                <select value={order.invoice_type} onChange={(e) => setOrder({ ...order, invoice_type: e.target.value, invoice_type_label: e.target.options[e.target.selectedIndex].text })}>
                  <option value="INVOICE">فاتورة</option>
                  <option value="NORMAL">عادي</option>
                  <option value="FREE_ZONE">منطقة حرة</option>
                </select>
              </Field>
              <Field label="ثمن السريل (رقم)"><input type="number" step="0.01" value={order.plate_cost} onChange={(e) => setOrder({ ...order, plate_cost: e.target.value })} /></Field>
              <Field label="ثمن السريل (نص)"><input value={order.plate_cost_display} onChange={(e) => setOrder({ ...order, plate_cost_display: e.target.value })} placeholder="ع العميل / 16500" /></Field>
              <Field label="اسم المندوب"><input value={order.sales_rep_name} onChange={(e) => setOrder({ ...order, sales_rep_name: e.target.value })} /></Field>
              <Field label="العميل يخصم كور"><input value={order.customer_deducts_core} onChange={(e) => setOrder({ ...order, customer_deducts_core: e.target.value })} placeholder="نعم / لا / خصم الكور كامل" /></Field>
              <Field label="نوع الكور"><input value={order.core_type} onChange={(e) => setOrder({ ...order, core_type: e.target.value })} placeholder="خفيف / ثقيل" /></Field>
              <Field label="كود المعد"><input value={order.prepared_by_code} onChange={(e) => setOrder({ ...order, prepared_by_code: e.target.value })} /></Field>
              <Field label="ملاحظات المخزن" span={3}><textarea rows={2} value={order.warehouse_notes} onChange={(e) => setOrder({ ...order, warehouse_notes: e.target.value })} /></Field>
            </div>
          )}
        </div>

        {error && (
          <div className="alert alert-danger">
            <Icons.AlertTriangle size={16} />
            <span>{error}</span>
          </div>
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
            <span>{submitting ? 'جاري الحفظ...' : editId ? 'حفظ التعديلات' : 'حفظ أمر السنتر'}</span>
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
