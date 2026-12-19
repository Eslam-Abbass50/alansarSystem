import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function WasteTrackerPage() {
  const { showToast } = useToast();
  const [data, setData] = useState({ records: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [form, setForm] = useState({
    order_number_ref: '',
    customer_name: '',
    product_name: '',
    ordered_qty_kg: '',
    material_type: '',
    width_spec: '',
    colors_count: '',
    actual_production_kg: '',
    waste_film_kg: '',
    waste_print_stack_kg: '',
    waste_cutting_kg: '',
    waste_slitter_kg: '',
    waste_center_kg: '',
    waste_lamination_kg: '',
    notes: '',
  });

  async function load(q = search) {
    setLoading(true);
    try {
      const { data: res } = await api.get('/waste', { params: q ? { search: q } : {} });
      setData(res || { records: [], summary: {} });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookupOrder() {
    const code = form.order_number_ref.trim();
    if (!code) return;
    try {
      const { data: res } = await api.get(`/orders/lookup/${encodeURIComponent(code)}`);
      if (res.source === 'ORDER' && res.order) {
        setForm((p) => ({
          ...p,
          order_id: res.order.id,
          customer_name: res.order.customer_id?.trade_name || res.order.customer_name_snapshot || '',
          product_name: res.order.product_name || '',
          ordered_qty_kg: res.order.ordered_qty_kg || '',
          material_type: res.film_spec?.material_type || '',
          width_spec: res.film_spec?.width_spec || '',
          colors_count: res.print_lam_spec?.colors_count || '',
        }));
        showToast('تم استدعاء بيانات الأمر');
      } else if (res.source === 'ARCHIVE' && res.archive_order) {
        const a = res.archive_order;
        setForm((p) => ({
          ...p,
          customer_name: a.customer_name || '',
          product_name: a.order_name || '',
          ordered_qty_kg: a.film?.quantity_kg || '',
          material_type: a.film?.material_type || '',
          width_spec: a.film?.width || '',
          colors_count: a.printing?.colors_count || '',
        }));
        showToast('تم استدعاء بيانات الأمر من الأرشيف');
      }
    } catch {
      showToast('لم يتم العثور على أمر بهذا الرقم', 'info');
    }
  }

  // Live preview of Excel formulas: Q = K+L+M+N+O+P ; R = (Q + J) - F
  const totalWaste =
    (Number(form.waste_film_kg) || 0) +
    (Number(form.waste_print_stack_kg) || 0) +
    (Number(form.waste_cutting_kg) || 0) +
    (Number(form.waste_slitter_kg) || 0) +
    (Number(form.waste_center_kg) || 0) +
    (Number(form.waste_lamination_kg) || 0);
  const actual = Number(form.actual_production_kg) || 0;
  const ordered = Number(form.ordered_qty_kg) || 0;
  const variance = totalWaste + actual - ordered;

  async function handleSave(e) {
    e.preventDefault();
    await api.post('/waste', {
      ...form,
      ordered_qty_kg: Number(form.ordered_qty_kg) || 0,
      actual_production_kg: Number(form.actual_production_kg) || 0,
      waste_film_kg: Number(form.waste_film_kg) || 0,
      waste_print_stack_kg: Number(form.waste_print_stack_kg) || 0,
      waste_cutting_kg: Number(form.waste_cutting_kg) || 0,
      waste_slitter_kg: Number(form.waste_slitter_kg) || 0,
      waste_center_kg: Number(form.waste_center_kg) || 0,
      waste_lamination_kg: Number(form.waste_lamination_kg) || 0,
    });
    showToast('تم تسجيل سجل الهالك وحساب العجز/الزيادة');
    setForm({
      order_number_ref: '', customer_name: '', product_name: '', ordered_qty_kg: '',
      material_type: '', width_spec: '', colors_count: '', actual_production_kg: '',
      waste_film_kg: '', waste_print_stack_kg: '', waste_cutting_kg: '',
      waste_slitter_kg: '', waste_center_kg: '', waste_lamination_kg: '', notes: '',
    });
    load(search);
  }

  async function removeRecord(id) {
    await api.delete(`/waste/${id}`);
    showToast('تم الحذف');
    load(search);
  }

  const s = data.summary || {};

  return (
    <div>
      <PageHeader
        title="معرفة الهالك والعجز والزيادة"
        subtitle="مطابق لشيت (معرفة الهالك): تتبع الهالك عبر الـ 6 أقسام وحساب العجز أو الزيادة تلقائياً"
        icon={<Icons.Recycle size={20} />}
      />

      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي الكميات المطلوبة" value={Math.round(s.total_ordered || 0)} suffix=" ك" accent="brand" icon={<Icons.Orders size={20} />} />
        <StatCard label="الإنتاج الفعلي" value={Math.round(s.total_actual || 0)} suffix=" ك" accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard label="مجموع الهالك" value={Math.round(s.total_waste || 0)} suffix=" ك" accent="danger" icon={<Icons.Recycle size={20} />} />
        <StatCard
          label="نسبة الهالك الإجمالية"
          value={s.total_actual + s.total_waste > 0 ? +((s.total_waste / (s.total_actual + s.total_waste)) * 100).toFixed(2) : 0}
          decimals={2}
          suffix="%"
          accent="warning"
          icon={<Icons.Activity size={20} />}
        />
      </div>

      {/* Add Waste Entry */}
      <div className="card mb-4">
        <h3 className="mb-3">تسجيل هالك أمر تشغيل</h3>
        <form onSubmit={handleSave}>
          <div className="grid-4 mb-3">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>رقم أمر الشغل *</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input value={form.order_number_ref} onChange={(e) => setForm({ ...form, order_number_ref: e.target.value })} required />
                <button type="button" className="btn-secondary btn-sm" onClick={lookupOrder}>جلب</button>
              </div>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>العميل</label>
              <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اسم الطلبية</label>
              <input value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>الكمية المطلوبة (كجم) *</label>
              <input type="number" step="0.01" value={form.ordered_qty_kg} onChange={(e) => setForm({ ...form, ordered_qty_kg: e.target.value })} required />
            </div>
          </div>

          <div className="grid-4 mb-3">
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>الإنتاج الفعلي (كجم)</label>
              <input type="number" step="0.01" value={form.actual_production_kg} onChange={(e) => setForm({ ...form, actual_production_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك الفيلم</label>
              <input type="number" step="0.01" value={form.waste_film_kg} onChange={(e) => setForm({ ...form, waste_film_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك طباعة أستاك</label>
              <input type="number" step="0.01" value={form.waste_print_stack_kg} onChange={(e) => setForm({ ...form, waste_print_stack_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك تقطيع</label>
              <input type="number" step="0.01" value={form.waste_cutting_kg} onChange={(e) => setForm({ ...form, waste_cutting_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك سليتر</label>
              <input type="number" step="0.01" value={form.waste_slitter_kg} onChange={(e) => setForm({ ...form, waste_slitter_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك سنتر</label>
              <input type="number" step="0.01" value={form.waste_center_kg} onChange={(e) => setForm({ ...form, waste_center_kg: e.target.value })} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>هالك تبطين</label>
              <input type="number" step="0.01" value={form.waste_lamination_kg} onChange={(e) => setForm({ ...form, waste_lamination_kg: e.target.value })} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <div style={{ padding: '9px 12px', borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12.5 }}>
                <span>مجموع الهالك: </span><strong style={{ color: 'var(--danger)' }}>{totalWaste.toFixed(2)}</strong>
                {' | '}
                <span>الفرق: </span>
                <strong style={{ color: variance < 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {variance > 0 ? '+' : ''}{variance.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>

          <div className="flex-between">
            <input style={{ flex: '1 1 240px', maxWidth: 460 }} placeholder="ملاحظات..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <button type="submit" className="btn"><Icons.Save size={16} /><span>حفظ سجل الهالك</span></button>
          </div>
        </form>
      </div>

      {/* Search */}
      <div className="card mb-4">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="input-with-icon" style={{ flex: '1 1 220px' }}>
            <span className="input-icon"><Icons.Search size={16} /></span>
            <input placeholder="ابحث برقم الأمر أو العميل أو الطلبية..." value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load(search)} />
          </div>
          <button className="btn" onClick={() => load(search)}>بحث</button>
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : data.records.length === 0 ? (
        <EmptyState icon={<Icons.Recycle size={28} />} title="لا توجد سجلات هالك" description="أضف أول سجل هالك لحساب الإجمالي والعجز والزيادة." />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>رقم الأمر</th><th>العميل</th><th>الطلبية</th><th>المطلوبة</th><th>الفعلي</th>
                <th>فيلم</th><th>طباعة</th><th>تقطيع</th><th>سليتر</th><th>سنتر</th><th>تبطين</th>
                <th>مجموع الهالك</th><th>العجز / الزيادة</th><th style={{ width: 50 }}></th>
              </tr>
            </thead>
            <tbody>
              {data.records.map((r) => (
                <tr key={r.id}>
                  <td className="tabular-nums"><strong style={{ color: 'var(--brand-700)' }}>#{r.order_number_ref}</strong></td>
                  <td style={{ fontWeight: 600 }}>{r.customer_name || '—'}</td>
                  <td>{r.product_name || '—'}</td>
                  <td className="tabular-nums">{r.ordered_qty_kg}</td>
                  <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{r.actual_production_kg}</td>
                  <td className="tabular-nums">{r.waste_film_kg}</td>
                  <td className="tabular-nums">{r.waste_print_stack_kg}</td>
                  <td className="tabular-nums">{r.waste_cutting_kg}</td>
                  <td className="tabular-nums">{r.waste_slitter_kg}</td>
                  <td className="tabular-nums">{r.waste_center_kg}</td>
                  <td className="tabular-nums">{r.waste_lamination_kg}</td>
                  <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 800 }}>{r.total_waste_kg}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong className="tabular-nums">{r.variance_kg > 0 ? '+' : ''}{r.variance_kg}</strong>
                      <StatusBadge status={r.variance_type} />
                    </div>
                  </td>
                  <td>
                    <button className="btn-ghost btn-icon" onClick={() => removeRecord(r.id)} title="حذف">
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
  );
}
