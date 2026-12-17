import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isFactoryGM, normalizeRole } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function FilmPlanPage() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const canEditPlan = role === 'FACTORY_GM' || role === 'PRODUCTION_MANAGER';
  const gmAccess = isFactoryGM(user);
  const { showToast } = useToast();

  const [items, setItems] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState({
    order_number_ref: '',
    order_date: '',
    delivery_date: '',
    customer_name: '',
    product_name: '',
    ordered_qty_kg: '',
    material_type: '',
    film_color: '',
    width_spec: '',
    machine_code: '',
    priority: 10,
    is_urgent: false,
    recipe_id: '',
    notes: '',
  });
  const [lookingUp, setLookingUp] = useState(false);

  async function load(st = statusFilter) {
    setLoading(true);
    try {
      const [planRes, recRes] = await Promise.all([
        api.get('/planning', { params: st ? { status: st } : {} }),
        api.get('/film-recipes?approved_only=true&limit=300').catch(() => ({ data: [] })),
      ]);
      setItems(planRes.data || []);
      setRecipes(recRes.data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function lookupOrder() {
    const code = form.order_number_ref.trim();
    if (!code) return;
    setLookingUp(true);
    try {
      const { data } = await api.get(`/orders/lookup/${encodeURIComponent(code)}`);
      let matchedProd = '';
      if (data.source === 'ORDER' && data.order) {
        const o = data.order;
        const f = data.film_spec || {};
        matchedProd = o.product_name || '';
        setForm((prev) => ({
          ...prev,
          order_id: o.id,
          source_type: 'ORDER',
          fiscal_year: o.fiscal_year,
          order_date: o.order_date ? o.order_date.slice(0, 10) : '',
          delivery_date: o.delivery_date ? o.delivery_date.slice(0, 10) : '',
          customer_name: o.customer_id?.trade_name || o.customer_name_snapshot || '',
          product_name: matchedProd,
          ordered_qty_kg: o.ordered_qty_kg || '',
          material_type: f.material_type || '',
          film_color: f.film_color || '',
          width_spec: f.width_spec || '',
          is_urgent: Boolean(o.is_urgent),
        }));
      } else if (data.source === 'ARCHIVE' && data.archive_order) {
        const a = data.archive_order;
        matchedProd = a.order_name || '';
        setForm((prev) => ({
          ...prev,
          source_type: 'ARCHIVE',
          fiscal_year: a.fiscal_year,
          order_date: a.order_date ? a.order_date.slice(0, 10) : '',
          delivery_date: a.delivery_date ? a.delivery_date.slice(0, 10) : '',
          customer_name: a.customer_name || '',
          product_name: matchedProd,
          ordered_qty_kg: a.film?.quantity_kg || '',
          material_type: a.film?.material_type || '',
          film_color: a.film?.color || '',
          width_spec: a.film?.width || '',
          is_urgent: Boolean(a.is_urgent),
        }));
      }
      // مطابقة تلقائية مع خلطة معتمدة من أرشيف خلطات مدير عام المصنع
      const autoRecipe = recipes.find(
        (r) =>
          r.order_code_ref === code ||
          (matchedProd && r.product_name?.toLowerCase() === matchedProd.toLowerCase())
      );
      if (autoRecipe) {
        setForm((prev) => ({ ...prev, recipe_id: autoRecipe.id }));
        showToast('تم سحب بيانات الأمر ومطابقة الخلطة المعتمدة تلقائياً');
      } else {
        showToast('تم سحب بيانات الأمر — اختر الخلطة المعتمدة للتشغيل');
      }
    } catch {
      showToast('لم يتم العثور على أمر بهذا الرقم — يمكنك الإدخال يدوياً', 'info');
    } finally {
      setLookingUp(false);
    }
  }

  async function addPlan(e) {
    e.preventDefault();
    try {
      await api.post('/planning', {
        ...form,
        ordered_qty_kg: Number(form.ordered_qty_kg) || 0,
        priority: Number(form.priority) || 10,
        order_date: form.order_date || null,
        delivery_date: form.delivery_date || null,
        recipe_id: form.recipe_id || null,
      });
      showToast('تمت إضافة البند والخلطة إلى خطة الفيلم');
      setForm({
        order_number_ref: '', order_date: '', delivery_date: '', customer_name: '',
        product_name: '', ordered_qty_kg: '', material_type: '', film_color: '',
        width_spec: '', machine_code: '', priority: 10, is_urgent: false, recipe_id: '', notes: '',
      });
      load(statusFilter);
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    }
  }

  async function updatePlan(id, patch) {
    await api.put(`/planning/${id}`, patch);
    showToast('تم تحديث خطة الفيلم');
    load(statusFilter);
  }

  async function removeItem(id) {
    await api.delete(`/planning/${id}`);
    showToast('تم حذف البند');
    load(statusFilter);
  }

  const pickedRecipe = recipes.find((r) => r.id === form.recipe_id);
  const totalKg = items.reduce((s, x) => s + (Number(x.ordered_qty_kg) || 0), 0);

  return (
    <div>
      <PageHeader
        title="خطة الفيلم والخلطات المعتمدة"
        subtitle="مدير عام المصنع يضع ويعتمد الخلطات في أرشيف الخلطات — ومدير الإنتاج يضع خطة الفيلم ويحدد الخلطة التي ستعمل"
        icon={<Icons.Sliders size={20} />}
        actions={
          <Link to="/film-recipes">
            <button className={gmAccess ? 'btn' : 'btn-secondary'}>
              <Icons.Sparkles size={16} />
              <span>{gmAccess ? 'إدارة أرشيف الخلطات (المدير العام)' : 'عرض أرشيف الخلطات المعتمدة'}</span>
            </button>
          </Link>
        }
      />

      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي البنود بالخطة" value={items.length} accent="brand" icon={<Icons.Orders size={20} />} />
        <StatCard label="في الانتظار" value={items.filter((i) => i.status === 'QUEUED').length} accent="warning" icon={<Icons.Clock size={20} />} />
        <StatCard label="قيد التشغيل الآن" value={items.filter((i) => i.status === 'RUNNING').length} accent="info" icon={<Icons.Activity size={20} />} />
        <StatCard label="إجمالي الكميات (كجم)" value={Math.round(totalKg)} accent="success" icon={<Icons.Scale size={20} />} />
      </div>

      {/* Add to Plan Form (Production Manager & Factory GM) */}
      {canEditPlan && (
        <div className="card mb-4">
          <h3 className="mb-3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.PlusCircle size={18} style={{ color: 'var(--brand-600)' }} />
            <span>وضع بند جديد في خطة الفيلم مع اختيار الخلطة المعتمدة</span>
          </h3>
          <form onSubmit={addPlan}>
            <div className="grid-4 mb-3">
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>رقم أمر الشغل *</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input value={form.order_number_ref} onChange={(e) => setForm({ ...form, order_number_ref: e.target.value })} placeholder="957 أو A616" required />
                  <button type="button" className="btn-secondary btn-sm" onClick={lookupOrder} disabled={lookingUp}>{lookingUp ? '...' : 'جلب'}</button>
                </div>
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اسم العميل</label>
                <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اسم الطلبية *</label>
                <input value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} required />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>الكمية (كجم)</label>
                <input type="number" step="0.01" value={form.ordered_qty_kg} onChange={(e) => setForm({ ...form, ordered_qty_kg: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>نوع المنتج</label>
                <input value={form.material_type} onChange={(e) => setForm({ ...form, material_type: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اللون / العرض</label>
                <input value={form.width_spec} onChange={(e) => setForm({ ...form, width_spec: e.target.value })} placeholder="العرض واللون" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>الماكينة المخصصة</label>
                <input value={form.machine_code} onChange={(e) => setForm({ ...form, machine_code: e.target.value })} placeholder="EX-01 / 3 طبقات" />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>الأولوية (1 الأعلى)</label>
                <input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
              </div>
            </div>

            {/* اختيار الخلطة المعتمدة من أرشيف المدير العام */}
            <div className="card mb-3" style={{ background: 'var(--brand-50)', border: '1px solid var(--brand-200)', padding: 14 }}>
              <label style={{ fontSize: 13, fontWeight: 800, color: 'var(--brand-800)', display: 'block', marginBottom: 6 }}>
                الخلطة التي ستعمل (معتمدة من أرشيف خلطات مدير عام المصنع)
              </label>
              <select value={form.recipe_id} onChange={(e) => setForm({ ...form, recipe_id: e.target.value })}>
                <option value="">— اختر الخلطة المعتمدة للطلبية —</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    [{r.recipe_code}] {r.product_name} {r.customer_name ? `(${r.customer_name})` : ''} — {r.outer_recipe || r.mid_recipe || r.inner_recipe || r.recipe_title}
                  </option>
                ))}
              </select>

              {pickedRecipe && (
                <div className="grid-3 mt-2" style={{ fontSize: 12 }}>
                  <div><strong>خارجي:</strong> {pickedRecipe.outer_recipe || '—'} ({pickedRecipe.outer_feed_ratio ? `${pickedRecipe.outer_feed_ratio}%` : '—'})</div>
                  <div><strong>وسط:</strong> {pickedRecipe.mid_recipe || '—'} ({pickedRecipe.mid_feed_ratio ? `${pickedRecipe.mid_feed_ratio}%` : '—'})</div>
                  <div><strong>داخلي:</strong> {pickedRecipe.inner_recipe || '—'} ({pickedRecipe.inner_feed_ratio ? `${pickedRecipe.inner_feed_ratio}%` : '—'})</div>
                </div>
              )}
            </div>

            <div className="flex-between">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" style={{ width: 'auto' }} checked={form.is_urgent} onChange={(e) => setForm({ ...form, is_urgent: e.target.checked })} />
                <span>أمر مستعجل</span>
              </label>
              <button type="submit" className="btn"><Icons.Plus size={16} /><span>إضافة للخطة بالخلطة المختارة</span></button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {[
          { v: '', l: 'الكل' },
          { v: 'QUEUED', l: 'في الانتظار' },
          { v: 'RUNNING', l: 'جاري التشغيل' },
          { v: 'COMPLETED', l: 'مكتمل' },
          { v: 'HOLD', l: 'موقوف' },
        ].map((t) => (
          <button
            key={t.v || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(t.v)}
            style={{
              background: statusFilter === t.v ? 'var(--brand-700)' : 'var(--bg-card)',
              color: statusFilter === t.v ? '#fff' : 'var(--text-primary)',
              border: '1px solid var(--border)', borderRadius: 999, padding: '6px 14px', fontSize: 12.5,
            }}
          >
            {t.l}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={<Icons.Sliders size={28} />} title="خطة الفيلم فارغة" description="أضف أوامر التشغيل أعلاه واختر الخلطة المعتمدة لكل طلبية." />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>أولوية</th><th>رقم الأمر</th><th>العميل والطلبية</th><th>الكمية / المواصفات</th><th>الماكينة</th><th>الخلطة التي ستعمل (خارجي / وسط / داخلي)</th><th>الحالة</th>
                {canEditPlan && <th style={{ width: 60 }}></th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const rec = item.selected_recipe;
                return (
                  <tr key={item.id}>
                    <td className="tabular-nums text-muted">#{item.priority || idx + 1}</td>
                    <td className="tabular-nums">
                      <strong style={{ color: 'var(--brand-700)' }}>#{item.order_number_ref}</strong>
                      {item.is_urgent && <Icons.Zap size={13} style={{ color: 'var(--warning)', marginRight: 4 }} />}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{item.customer_name || '—'}</div>
                    </td>
                    <td className="tabular-nums">
                      <strong>{item.ordered_qty_kg} كجم</strong>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{item.material_type || ''} {item.width_spec || ''}</div>
                    </td>
                    <td>
                      {canEditPlan ? (
                        <input
                          defaultValue={item.machine_code || ''}
                          onBlur={(e) => e.target.value !== (item.machine_code || '') && updatePlan(item.id, { machine_code: e.target.value })}
                          placeholder="الماكينة"
                          style={{ width: 105, padding: '5px 8px', fontSize: 12 }}
                        />
                      ) : (
                        <span>{item.machine_code || '—'}</span>
                      )}
                    </td>
                    <td style={{ minWidth: 280 }}>
                      {rec ? (
                        <div style={{ fontSize: 11.5, background: 'var(--bg-subtle)', padding: '6px 9px', borderRadius: 8, border: '1px solid var(--border)' }}>
                          <div><strong>خارجي:</strong> {rec.outer_recipe || '—'} {rec.outer_feed_ratio ? `(${rec.outer_feed_ratio}%)` : ''}</div>
                          <div><strong>وسط:</strong> {rec.mid_recipe || '—'} {rec.mid_feed_ratio ? `(${rec.mid_feed_ratio}%)` : ''}</div>
                          <div><strong>داخلي:</strong> {rec.inner_recipe || '—'} {rec.inner_feed_ratio ? `(${rec.inner_feed_ratio}%)` : ''}</div>
                          <div className="text-muted" style={{ fontSize: 10.5, marginTop: 2 }}>اعتماد: {rec.approved_by_gm || 'مدير عام المصنع'}</div>
                        </div>
                      ) : (
                        <span className="text-muted" style={{ fontSize: 12 }}>لم تُحدد خلطة بعد</span>
                      )}
                      {canEditPlan && recipes.length > 0 && (
                        <select
                          value={item.recipe_id?.id || item.recipe_id || ''}
                          onChange={(e) => e.target.value && updatePlan(item.id, { recipe_id: e.target.value })}
                          style={{ marginTop: 6, padding: '4px 6px', fontSize: 11.5 }}
                        >
                          <option value="">تغيير الخلطة من الأرشيف...</option>
                          {recipes.map((r) => (
                            <option key={r.id} value={r.id}>[{r.recipe_code}] {r.product_name}</option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      {canEditPlan ? (
                        <select value={item.status} onChange={(e) => updatePlan(item.id, { status: e.target.value })} style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}>
                          <option value="QUEUED">في الانتظار</option>
                          <option value="RUNNING">قيد التشغيل</option>
                          <option value="COMPLETED">مكتمل</option>
                          <option value="HOLD">معلق</option>
                        </select>
                      ) : (
                        <span className={`badge badge-${item.status}`}>{item.status}</span>
                      )}
                    </td>
                    {canEditPlan && (
                      <td>
                        <button className="btn-ghost btn-icon" onClick={() => removeItem(item.id)} title="حذف">
                          <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
