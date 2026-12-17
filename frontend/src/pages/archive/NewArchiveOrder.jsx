import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function NewArchiveOrder() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const editOrderNumber = searchParams.get('edit');
  const editYear = searchParams.get('editYear');
  const isEditMode = Boolean(editOrderNumber);
  const sourceOrderNumber = searchParams.get('source');
  const sourceYear = searchParams.get('sourceYear');
  const presetCustomer = searchParams.get('customer');

  const currentYear = new Date().getFullYear();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [availableYears, setAvailableYears] = useState([]);
  const [nextNumber, setNextNumber] = useState(1);
  const [sourceOrder, setSourceOrder] = useState(null);

  const [form, setForm] = useState({
    fiscal_year: currentYear,
    customer_name: presetCustomer || '',
    order_name: '',
    order_date: new Date().toISOString().slice(0, 10),
    delivery_date: '',
    film: {
      quantity_kg: '',
      raw_quantity: '',
      material_type: 'لو',
      width: '',
      length: '',
      thickness: '',
      sample_weight: '',
      color: '',
      notes: '',
      treatment: '',
      outer_recipe: '',
      mid_recipe: '',
      inner_recipe: '',
      outer_batches: '',
      mid_batches: '',
      inner_batches: '',
      outer_feed_ratio: '',
      mid_feed_ratio: '',
      inner_feed_ratio: '',
      raw_materials_weights: '',
    },
    printing: {
      colors_count: '',
      colors: '',
      notes: '',
      cylinder_circumference: '',
      roll_weight: '',
      unit_width: '',
      slitter_notes: '',
    },
    cutting: {
      seal_type: '',
      product_shape: '',
      cut_dimensions: '',
      sack_weight: '',
      notes: '',
    },
    warehouse: {
      core_deduction: '',
      customer_deducts_core: '',
      core_type: '',
      notes: '',
    },
    client_po_number: '',
    internal_po_number: '',
    address: '',
    sales_rep: '',
    price: '',
    invoice_type: 'فاتورة',
    is_urgent: false,
  });

  useEffect(() => {
    api
      .get('/archive/years')
      .then((r) => {
        const list = r.data.map((y) => y.year);
        if (!list.includes(currentYear)) list.push(currentYear);
        if (!list.includes(currentYear + 1)) list.push(currentYear + 1);
        setAvailableYears(list.sort((a, b) => b - a));
      })
      .catch(() => setAvailableYears([currentYear, currentYear + 1]));
  }, [currentYear]);

  useEffect(() => {
    async function load() {
      try {
        const targetNum = editOrderNumber || sourceOrderNumber;
        const targetYr = editOrderNumber ? editYear : sourceYear;

        if (!isEditMode) {
          const numRes = await api.get(`/archive/next-number?year=${form.fiscal_year}`);
          setNextNumber(numRes.data.next_order_number);
        }

        if (targetNum) {
          const srcRes = await api.get(
            targetYr
              ? `/archive/${targetYr}/${targetNum}`
              : `/archive/${targetNum}`
          );
          const src = srcRes.data;
          setSourceOrder(src);

          setForm((f) => ({
            ...f,
            fiscal_year: isEditMode ? (src.fiscal_year || Number(editYear) || f.fiscal_year) : f.fiscal_year,
            customer_name: src.customer_name || '',
            order_name: src.order_name || '',
            order_date: isEditMode && src.order_date ? String(src.order_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
            delivery_date: isEditMode && src.delivery_date ? String(src.delivery_date).slice(0, 10) : '',
            film: {
              quantity_kg: isEditMode ? (src.film?.quantity_kg ?? '') : '',
              raw_quantity: isEditMode ? (src.film?.raw_quantity || '') : '',
              material_type: src.film?.material_type || 'لو',
              width: src.film?.width || '',
              length: src.film?.length || '',
              thickness: src.film?.thickness || '',
              sample_weight: src.film?.sample_weight || '',
              color: src.film?.color || '',
              notes: src.film?.notes || '',
              treatment: src.film?.treatment || '',
              outer_recipe: src.film?.outer_recipe || '',
              mid_recipe: src.film?.mid_recipe || '',
              inner_recipe: src.film?.inner_recipe || '',
              outer_batches: src.film?.outer_batches || '',
              mid_batches: src.film?.mid_batches || '',
              inner_batches: src.film?.inner_batches || '',
              outer_feed_ratio: src.film?.outer_feed_ratio || '',
              mid_feed_ratio: src.film?.mid_feed_ratio || '',
              inner_feed_ratio: src.film?.inner_feed_ratio || '',
              raw_materials_weights: src.film?.raw_materials_weights || '',
            },
            printing: {
              colors_count: src.printing?.colors_count || '',
              colors: src.printing?.colors || '',
              notes: src.printing?.notes || '',
              cylinder_circumference: src.printing?.cylinder_circumference || '',
              roll_weight: src.printing?.roll_weight || '',
              unit_width: src.printing?.unit_width || '',
              slitter_notes: src.printing?.slitter_notes || '',
            },
            cutting: {
              seal_type: src.cutting?.seal_type || '',
              product_shape: src.cutting?.product_shape || '',
              cut_dimensions: src.cutting?.cut_dimensions || '',
              sack_weight: src.cutting?.sack_weight || '',
              notes: src.cutting?.notes || '',
            },
            warehouse: {
              core_deduction: isEditMode ? (src.warehouse?.core_deduction || '') : f.warehouse.core_deduction,
              customer_deducts_core: isEditMode ? (src.warehouse?.customer_deducts_core || '') : f.warehouse.customer_deducts_core,
              core_type: isEditMode ? (src.warehouse?.core_type || '') : f.warehouse.core_type,
              notes: isEditMode ? (src.warehouse?.notes || '') : f.warehouse.notes,
            },
            client_po_number: isEditMode ? (src.client_po_number || '') : f.client_po_number,
            internal_po_number: isEditMode ? (src.internal_po_number || '') : f.internal_po_number,
            address: src.address || '',
            sales_rep: src.sales_rep || '',
            price: src.price || '',
            invoice_type: src.invoice_type || 'فاتورة',
            is_urgent: src.is_urgent || false,
          }));
        }
      } catch (err) {
        setError(err.response?.data?.error || err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOrderNumber, editYear, sourceOrderNumber, sourceYear]);

  useEffect(() => {
    if (loading || isEditMode) return;
    api
      .get(`/archive/next-number?year=${form.fiscal_year}`)
      .then((r) => setNextNumber(r.data.next_order_number))
      .catch(() => {});
  }, [form.fiscal_year, loading, isEditMode]);

  function updateField(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function updateNested(section, field, value) {
    setForm((f) => ({ ...f, [section]: { ...f[section], [field]: value } }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.film.quantity_kg || Number(form.film.quantity_kg) <= 0) {
      setError('الكمية مطلوبة ويجب أن تكون أكبر من صفر');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        fiscal_year: Number(form.fiscal_year),
        order_date: form.order_date ? new Date(form.order_date) : new Date(),
        delivery_date: form.delivery_date ? new Date(form.delivery_date) : null,
        film: { ...form.film, quantity_kg: Number(form.film.quantity_kg) || 0 },
      };

      const res = isEditMode
        ? await api.put(`/archive/${editYear || form.fiscal_year}/${editOrderNumber}`, payload)
        : await api.post('/archive/create', payload);
      showToast(isEditMode ? `تم تحديث أمر الأرشيف #${res.data.order_number}` : `تم حفظ أمر الأرشيف #${res.data.order_number}`);
      navigate(`/archive/${res.data.fiscal_year}/${res.data.order_number}`);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loading />;

  return (
    <div>
      <PageHeader
        title={isEditMode ? `تعديل أمر أستاك #${editOrderNumber}` : sourceOrder ? 'نسخ وتعديل أمر أستاك' : 'أمر أستاك جديد'}
        subtitle={
          isEditMode
            ? `تحديث بيانات ومواصفات الأمر #${editOrderNumber} (${editYear || form.fiscal_year})`
            : sourceOrder
              ? `منسوخ من الأمر #${sourceOrder.order_number} (${sourceOrder.fiscal_year}) — سيُحفظ في سنة ${form.fiscal_year}`
              : 'أدخل المواصفات الكاملة لأمر التشغيل الجديد على خط الأستاك'
        }
        icon={isEditMode ? <Icons.Edit size={20} /> : sourceOrder ? <Icons.Copy size={20} /> : <Icons.PlusCircle size={20} />}
        backTo={isEditMode ? `/archive/${editYear || form.fiscal_year}/${editOrderNumber}` : '/archive'}
        backLabel={isEditMode ? 'العودة للأمر' : 'العودة لخط الأستاك'}
        actions={
          <Link to={isEditMode ? `/archive/${editYear || form.fiscal_year}/${editOrderNumber}` : '/archive'}>
            <button type="button" className="btn-secondary">
              إلغاء
            </button>
          </Link>
        }
      />

      {!isEditMode && sourceOrder && (
        <div
          className="card mb-4"
          style={{
            background: 'linear-gradient(135deg, #0369a1 0%, #0284c7 100%)',
            color: '#ffffff',
            border: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                background: 'rgba(255,255,255,0.18)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Icons.Copy size={22} />
            </div>
            <div>
              <div style={{ fontSize: 12, opacity: 0.9, fontWeight: 600 }}>
                الأمر المصدر (للمرجعية)
              </div>
              <div style={{ fontSize: 17, fontWeight: 800 }}>
                {sourceOrder.fiscal_year} / #{sourceOrder.order_number} — {sourceOrder.order_name}
              </div>
              <div style={{ fontSize: 13, opacity: 0.9, marginTop: 2 }}>
                العميل: {sourceOrder.customer_name} • الكمية السابقة: {sourceOrder.film?.quantity_kg || '—'} كجم
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fiscal Year & Number Preview */}
      {isEditMode ? (
        <div className="card mb-4" style={{ background: 'var(--bg-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <div>
              <div className="text-muted" style={{ fontSize: 12 }}>وضع التعديل المباشر</div>
              <div className="tabular-nums" style={{ fontSize: 20, fontWeight: 800, color: 'var(--brand-700)' }}>
                {form.fiscal_year} / #{editOrderNumber}
              </div>
            </div>
            <div style={{ marginRight: 'auto', fontSize: 13, color: 'var(--text-secondary)' }}>
              العميل: <strong>{form.customer_name || '—'}</strong> • الصنف: <strong>{form.order_name || '—'}</strong>
            </div>
          </div>
        </div>
      ) : (
        <div className="card mb-4" style={{ background: 'var(--bg-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            <div>
              <div className="text-muted" style={{ fontSize: 12, marginBottom: 4 }}>
                السنة المالية
              </div>
              <select
                value={form.fiscal_year}
                onChange={(e) => updateField('fiscal_year', Number(e.target.value))}
                className="tabular-nums"
                style={{ fontSize: 15, fontWeight: 700, minWidth: 140 }}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-muted" style={{ fontSize: 12, marginBottom: 4 }}>
                رقم الأمر التالي
              </div>
              <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 800, color: 'var(--brand-700)' }}>
                #{nextNumber}
              </div>
            </div>
            <div style={{ marginRight: 'auto', fontSize: 13, color: 'var(--text-secondary)' }}>
              سيتم حفظ الأمر برقم:{' '}
              <strong className="tabular-nums" style={{ color: 'var(--brand-700)' }}>
                {form.fiscal_year} / #{nextNumber}
              </strong>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <SectionCard step={1} title="البيانات العامة">
          <div className="grid-2">
            <Field label="تاريخ الأمر" required>
              <input
                type="date"
                value={form.order_date}
                onChange={(e) => updateField('order_date', e.target.value)}
                required
              />
            </Field>
            <Field label="تاريخ التسليم">
              <input
                type="date"
                value={form.delivery_date}
                onChange={(e) => updateField('delivery_date', e.target.value)}
              />
            </Field>
            <Field label="اسم العميل" required>
              <input
                value={form.customer_name}
                onChange={(e) => updateField('customer_name', e.target.value)}
                required
              />
            </Field>
            <Field label="اسم الطلبية" required>
              <input
                value={form.order_name}
                onChange={(e) => updateField('order_name', e.target.value)}
                required
              />
            </Field>
            <Field label="العنوان">
              <input
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
              />
            </Field>
            <Field label="المندوب">
              <input
                value={form.sales_rep}
                onChange={(e) => updateField('sales_rep', e.target.value)}
              />
            </Field>
            <Field label="نوع الإذن">
              <select
                value={form.invoice_type}
                onChange={(e) => updateField('invoice_type', e.target.value)}
              >
                <option value="فاتورة">فاتورة</option>
                <option value="عادي">عادي</option>
                <option value="فاتورة+السريل">فاتورة + السريل</option>
              </select>
            </Field>
            <Field label="الأولوية">
              <select
                value={String(form.is_urgent)}
                onChange={(e) => updateField('is_urgent', e.target.value === 'true')}
              >
                <option value="false">عادي</option>
                <option value="true">مستعجل</option>
              </select>
            </Field>
          </div>
        </SectionCard>

        <SectionCard step={2} title="بيانات الفيلم">
          <div className="grid-2">
            <Field label="الكمية (كجم)" required>
              <input
                type="number"
                step="0.01"
                value={form.film.quantity_kg}
                onChange={(e) => updateNested('film', 'quantity_kg', e.target.value)}
                placeholder="مثال: 400"
                required
              />
            </Field>
            <Field label="النوع">
              <select
                value={form.film.material_type}
                onChange={(e) => updateNested('film', 'material_type', e.target.value)}
              >
                <option value="لو">لو (LDPE)</option>
                <option value="هاي">هاي (HDPE)</option>
                <option value="هاي محبب">هاي محبب</option>
                <option value="هيفي">هيفي</option>
                <option value="شرنك">شرنك</option>
                <option value="PET">PET</option>
                <option value="BOPP">BOPP</option>
                <option value="CPP">CPP</option>
              </select>
            </Field>
            <Field label="العرض">
              <input
                value={form.film.width}
                onChange={(e) => updateNested('film', 'width', e.target.value)}
              />
            </Field>
            <Field label="الطول">
              <input
                value={form.film.length}
                onChange={(e) => updateNested('film', 'length', e.target.value)}
              />
            </Field>
            <Field label="السمك">
              <input
                value={form.film.thickness}
                onChange={(e) => updateNested('film', 'thickness', e.target.value)}
              />
            </Field>
            <Field label="وزن العينة">
              <input
                value={form.film.sample_weight}
                onChange={(e) => updateNested('film', 'sample_weight', e.target.value)}
              />
            </Field>
            <Field label="اللون">
              <input
                value={form.film.color}
                onChange={(e) => updateNested('film', 'color', e.target.value)}
              />
            </Field>
            <Field label="المعالجة">
              <select
                value={form.film.treatment}
                onChange={(e) => updateNested('film', 'treatment', e.target.value)}
              >
                <option value="">— بدون —</option>
                <option value="ساده">ساده</option>
                <option value="معالج وجه">معالج وجه واحد</option>
                <option value="معالج وجهين">معالج وجهين</option>
              </select>
            </Field>
            <Field label="خلطة الخارجي">
              <input value={form.film.outer_recipe} onChange={(e) => updateNested('film', 'outer_recipe', e.target.value)} />
            </Field>
            <Field label="خلطة الوسط">
              <input value={form.film.mid_recipe} onChange={(e) => updateNested('film', 'mid_recipe', e.target.value)} />
            </Field>
            <Field label="خلطة الداخلي">
              <input value={form.film.inner_recipe} onChange={(e) => updateNested('film', 'inner_recipe', e.target.value)} />
            </Field>
            <Field label="أوزان الخامات">
              <input value={form.film.raw_materials_weights} onChange={(e) => updateNested('film', 'raw_materials_weights', e.target.value)} />
            </Field>
            <Field label="ملاحظات الفيلم" span={2}>
              <textarea
                rows={2}
                value={form.film.notes}
                onChange={(e) => updateNested('film', 'notes', e.target.value)}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard step={3} title="الطباعة والسليتر">
          <div className="grid-2">
            <Field label="عدد الألوان">
              <input
                value={form.printing.colors_count}
                onChange={(e) => updateNested('printing', 'colors_count', e.target.value)}
                placeholder="2، 4، 6..."
              />
            </Field>
            <Field label="ألوان الطباعة">
              <input
                value={form.printing.colors}
                onChange={(e) => updateNested('printing', 'colors', e.target.value)}
                placeholder="أحمر، أزرق..."
              />
            </Field>
            <Field label="محيط السلندر">
              <input
                value={form.printing.cylinder_circumference}
                onChange={(e) =>
                  updateNested('printing', 'cylinder_circumference', e.target.value)
                }
              />
            </Field>
            <Field label="وزن الرول">
              <input
                value={form.printing.roll_weight}
                onChange={(e) => updateNested('printing', 'roll_weight', e.target.value)}
              />
            </Field>
            <Field label="عرض الوحدة">
              <input
                value={form.printing.unit_width}
                onChange={(e) => updateNested('printing', 'unit_width', e.target.value)}
              />
            </Field>
            <Field label="ملاحظات الطباعة" span={2}>
              <textarea
                rows={3}
                value={form.printing.notes}
                onChange={(e) => updateNested('printing', 'notes', e.target.value)}
              />
            </Field>
            <Field label="ملاحظات السليتر" span={2}>
              <textarea
                rows={2}
                value={form.printing.slitter_notes}
                onChange={(e) => updateNested('printing', 'slitter_notes', e.target.value)}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard step={4} title="التقطيع والتشطيب">
          <div className="grid-2">
            <Field label="نوع اللحام">
              <input
                value={form.cutting.seal_type}
                onChange={(e) => updateNested('cutting', 'seal_type', e.target.value)}
              />
            </Field>
            <Field label="شكل المنتج">
              <input
                value={form.cutting.product_shape}
                onChange={(e) => updateNested('cutting', 'product_shape', e.target.value)}
              />
            </Field>
            <Field label="مقاس التفصيل">
              <input
                value={form.cutting.cut_dimensions}
                onChange={(e) => updateNested('cutting', 'cut_dimensions', e.target.value)}
              />
            </Field>
            <Field label="وزن الشيكارة (كجم)">
              <input
                value={form.cutting.sack_weight}
                onChange={(e) => updateNested('cutting', 'sack_weight', e.target.value)}
              />
            </Field>
            <Field label="ملاحظات التقطيع" span={2}>
              <textarea
                rows={3}
                value={form.cutting.notes}
                onChange={(e) => updateNested('cutting', 'notes', e.target.value)}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard step={5} title="السعر">
          <Field label="السعر">
            <input
              value={form.price}
              onChange={(e) => updateField('price', e.target.value)}
              placeholder="مثال: 76 ج"
            />
          </Field>
        </SectionCard>

        {error && (
          <div className="alert alert-danger">
            <Icons.AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="flex-between">
          <Link to={isEditMode ? `/archive/${editYear || form.fiscal_year}/${editOrderNumber}` : '/archive'}>
            <button type="button" className="btn-secondary">
              إلغاء
            </button>
          </Link>
          <button type="submit" className="btn btn-lg" disabled={saving}>
            <Icons.Save size={17} />
            <span>{saving ? 'جاري الحفظ...' : isEditMode ? 'حفظ التعديلات' : 'حفظ الأمر'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

function SectionCard({ step, title, children }) {
  return (
    <div className="card mb-4">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          paddingBottom: 12,
          marginBottom: 16,
          borderBottom: '1.5px solid var(--border)',
        }}
      >
        <span
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            background: 'var(--brand-700)',
            color: '#ffffff',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12.5,
            fontWeight: 800,
          }}
        >
          {step}
        </span>
        <h3 style={{ margin: 0 }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Field({ label, required, span, children }) {
  return (
    <div
      className="form-group"
      style={{ gridColumn: span === 2 ? '1 / -1' : undefined, marginBottom: 0 }}
    >
      <label>
        {label}
        {required && <span className="required">*</span>}
      </label>
      {children}
    </div>
  );
}
