import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isFactoryGM } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const EMPTY_FORM = {
  recipe_code: '',
  order_code_ref: '',
  fiscal_year: new Date().getFullYear(),
  customer_name: '',
  product_name: '',
  material_type: 'لو',
  width_spec: '',
  thickness_spec: '',
  film_color: '',
  recipe_title: 'خلطة معتمدة للتشغيل',
  outer_recipe: '',
  outer_batches: '',
  outer_feed_ratio: '',
  mid_recipe: '',
  mid_batches: '',
  mid_feed_ratio: '',
  inner_recipe: '',
  inner_batches: '',
  inner_feed_ratio: '',
  raw_materials_weights: '',
  notes: '',
  is_approved: true,
};

export default function FilmRecipesArchivePage() {
  const { user } = useAuth();
  const gmAccess = isFactoryGM(user);
  const { showToast } = useToast();

  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [historyItem, setHistoryItem] = useState(null);

  async function load(q = search) {
    setLoading(true);
    try {
      const { data } = await api.get('/film-recipes', { params: q.trim() ? { search: q.trim() } : {} });
      setRecipes(data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openNew() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      recipe_code: item.recipe_code || '',
      order_code_ref: item.order_code_ref || '',
      fiscal_year: item.fiscal_year || new Date().getFullYear(),
      customer_name: item.customer_name || '',
      product_name: item.product_name || '',
      material_type: item.material_type || 'لو',
      width_spec: item.width_spec || '',
      thickness_spec: item.thickness_spec || '',
      film_color: item.film_color || '',
      recipe_title: item.recipe_title || '',
      outer_recipe: item.outer_recipe || '',
      outer_batches: item.outer_batches || '',
      outer_feed_ratio: item.outer_feed_ratio || '',
      mid_recipe: item.mid_recipe || '',
      mid_batches: item.mid_batches || '',
      mid_feed_ratio: item.mid_feed_ratio || '',
      inner_recipe: item.inner_recipe || '',
      inner_batches: item.inner_batches || '',
      inner_feed_ratio: item.inner_feed_ratio || '',
      raw_materials_weights: item.raw_materials_weights || '',
      notes: item.notes || '',
      is_approved: item.is_approved !== false,
    });
    setShowModal(true);
  }

  async function lookupOrderSpecs() {
    const code = form.order_code_ref.trim();
    if (!code) return;
    try {
      const { data } = await api.get(`/orders/lookup/${encodeURIComponent(code)}`);
      if (data.source === 'ORDER' && data.order) {
        const o = data.order;
        const f = data.film_spec || {};
        setForm((p) => ({
          ...p,
          fiscal_year: o.fiscal_year || p.fiscal_year,
          customer_name: o.customer_id?.trade_name || o.customer_name_snapshot || p.customer_name,
          product_name: o.product_name || p.product_name,
          material_type: f.material_type || p.material_type,
          width_spec: f.width_spec || p.width_spec,
          thickness_spec: f.thickness_text || (f.thickness_micron ? String(f.thickness_micron) : p.thickness_spec),
          film_color: f.film_color || p.film_color,
          outer_recipe: f.outer_recipe || p.outer_recipe,
          outer_batches: f.outer_batches || p.outer_batches,
          outer_feed_ratio: f.outer_feed_ratio || p.outer_feed_ratio,
          mid_recipe: f.mid_recipe || p.mid_recipe,
          mid_batches: f.mid_batches || p.mid_batches,
          mid_feed_ratio: f.mid_feed_ratio || p.mid_feed_ratio,
          inner_recipe: f.inner_recipe || p.inner_recipe,
          inner_batches: f.inner_batches || p.inner_batches,
          inner_feed_ratio: f.inner_feed_ratio || p.inner_feed_ratio,
          raw_materials_weights: f.raw_materials_weights || p.raw_materials_weights,
        }));
        showToast('تم استدعاء بيانات الطلبية والخلطة');
      } else if (data.source === 'ARCHIVE' && data.archive_order) {
        const a = data.archive_order;
        setForm((p) => ({
          ...p,
          fiscal_year: a.fiscal_year || p.fiscal_year,
          customer_name: a.customer_name || p.customer_name,
          product_name: a.order_name || p.product_name,
          material_type: a.film?.material_type || p.material_type,
          width_spec: a.film?.width || p.width_spec,
          thickness_spec: a.film?.thickness || p.thickness_spec,
          film_color: a.film?.color || p.film_color,
          outer_recipe: a.film?.outer_recipe || p.outer_recipe,
          outer_batches: a.film?.outer_batches || p.outer_batches,
          outer_feed_ratio: a.film?.outer_feed_ratio || p.outer_feed_ratio,
          mid_recipe: a.film?.mid_recipe || p.mid_recipe,
          mid_batches: a.film?.mid_batches || p.mid_batches,
          mid_feed_ratio: a.film?.mid_feed_ratio || p.mid_feed_ratio,
          inner_recipe: a.film?.inner_recipe || p.inner_recipe,
          inner_batches: a.film?.inner_batches || p.inner_batches,
          inner_feed_ratio: a.film?.inner_feed_ratio || p.inner_feed_ratio,
          raw_materials_weights: a.film?.raw_materials_weights || p.raw_materials_weights,
        }));
        showToast('تم استدعاء الخلطة من الأرشيف');
      }
    } catch {
      showToast('لم يتم العثور على أمر بهذا الرقم', 'info');
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/film-recipes/${editingId}`, form);
        showToast('تم تعديل الخلطة وحفظ نسخة في سجل التعديلات');
      } else {
        await api.post('/film-recipes', form);
        showToast('تمت إضافة الخلطة إلى أرشيف خلطات الفيلم');
      }
      setShowModal(false);
      load(search);
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function syncFromArchive() {
    setSyncing(true);
    try {
      const { data } = await api.post('/film-recipes/sync-from-archive');
      showToast(`تمت مزامنة ${data.synced} خلطة من الأرشيف والأوامر`);
      load(search);
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function removeRecipe(id) {
    await api.delete(`/film-recipes/${id}`);
    showToast('تم حذف الخلطة');
    load(search);
  }

  const approvedCount = recipes.filter((r) => r.is_approved).length;

  return (
    <div>
      <PageHeader
        title="أرشيف خلطات الفيلم لكل طلبية"
        subtitle={
          gmAccess
            ? 'خاص بمدير عام المصنع: وضع واعتماد وتعديل خلطات الفيلم (خارجي / وسط / داخلي) وسحبها في خطة الفيلم'
            : 'عرض الخلطات المعتمدة من مدير عام المصنع لاستخدامها في خطة الفيلم والتشغيل (للقراءة فقط)'
        }
        icon={<Icons.Sparkles size={20} />}
        actions={
          gmAccess && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn-secondary" onClick={syncFromArchive} disabled={syncing}>
                <Icons.RotateCcw size={15} />
                <span>{syncing ? 'جاري المزامنة...' : 'مزامنة من الأرشيف'}</span>
              </button>
              <button className="btn btn-lg" onClick={openNew}>
                <Icons.Plus size={17} />
                <span>إضافة خلطة جديدة</span>
              </button>
            </div>
          )
        }
      />

      {!gmAccess && (
        <div className="alert alert-info mb-4">
          <Icons.Sparkles size={17} />
          <span>وضع و تعديل خلطات الفيلم متاح حصرياً لمدير عام المصنع. يمكنك الاطلاع هنا على الخلطات المعتمدة واختيارها في خطة الفيلم.</span>
        </div>
      )}

      <div className="grid-3 mb-4 stagger-grid">
        <StatCard label="إجمالي الخلطات بالأرشيف" value={recipes.length} accent="brand" icon={<Icons.Layers size={20} />} />
        <StatCard label="خلطات معتمدة للتشغيل" value={approvedCount} accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard label="خلطات موقوفة / للمراجعة" value={recipes.length - approvedCount} accent="warning" icon={<Icons.Clock size={20} />} />
      </div>

      {/* Search */}
      <div className="card mb-4">
        <div style={{ display: 'flex', gap: 10 }}>
          <div className="input-with-icon" style={{ flex: 1 }}>
            <span className="input-icon"><Icons.Search size={16} /></span>
            <input
              placeholder="ابحث باسم الطلبية، اسم العميل، رقم الأمر، أو مكونات الخلطة (مثل: لينير / شرنك / 1210)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load(search)}
            />
          </div>
          <button className="btn" onClick={() => load(search)}>
            <Icons.Search size={15} /><span>بحث</span>
          </button>
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : recipes.length === 0 ? (
        <EmptyState
          icon={<Icons.Sparkles size={28} />}
          title="لا توجد خلطات فيلم مسجلة بعد"
          description={gmAccess ? 'أضف أول خلطة أو اضغط مزامنة من الأرشيف لسحب خلطات الطلبيات السابقة.' : 'لم يقم مدير عام المصنع بإضافة خلطات بعد.'}
          action={gmAccess && <button className="btn" onClick={openNew}><Icons.Plus size={16} /><span>إضافة خلطة</span></button>}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {recipes.map((r) => (
            <div key={r.id} className="card card-hover" style={{ borderRight: `4px solid ${r.is_approved ? 'var(--success)' : 'var(--warning)'}` }}>
              <div className="flex-between mb-3">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="badge badge-BRAND tabular-nums">{r.recipe_code}</span>
                    {r.order_code_ref && <span className="badge badge-BRAND tabular-nums">أمر #{r.order_code_ref}</span>}
                    <span className={`badge ${r.is_approved ? 'badge-COMPLETED' : 'badge-PENDING'}`}>
                      <span className="badge-dot" />
                      {r.is_approved ? 'خلطة معتمدة' : 'غير معتمدة'}
                    </span>
                    <span className="text-muted tabular-nums" style={{ fontSize: 11.5 }}>إصدار V{r.version || 1}</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 17 }}>{r.product_name}</h3>
                  <div className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                    العميل: <strong>{r.customer_name || 'عام'}</strong> • النوع: <strong>{r.material_type || '—'}</strong> • العرض: {r.width_spec || '—'} • السمك: {r.thickness_spec || '—'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {r.history?.length > 0 && (
                    <button className="btn-secondary btn-sm" onClick={() => setHistoryItem(r)}>
                      <Icons.Clock size={14} /><span>السجل ({r.history.length})</span>
                    </button>
                  )}
                  {gmAccess && (
                    <>
                      <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>
                        <Icons.Edit size={14} /><span>تعديل الخلطة</span>
                      </button>
                      <button className="btn-ghost btn-icon" onClick={() => removeRecipe(r.id)} title="حذف">
                        <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="grid-3">
                <LayerBox title="طبقة الخارجي" recipe={r.outer_recipe} batches={r.outer_batches} feed={r.outer_feed_ratio} color="#2563eb" />
                <LayerBox title="طبقة الوسط" recipe={r.mid_recipe} batches={r.mid_batches} feed={r.mid_feed_ratio} color="#0891b2" />
                <LayerBox title="طبقة الداخلي" recipe={r.inner_recipe} batches={r.inner_batches} feed={r.inner_feed_ratio} color="#059669" />
              </div>

              {(r.raw_materials_weights || r.notes) && (
                <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: 'var(--bg-subtle)', fontSize: 12.5 }}>
                  {r.raw_materials_weights && <div><strong>أوزان الخامات:</strong> {r.raw_materials_weights}</div>}
                  {r.notes && <div className="text-muted"><strong>ملاحظات المدير العام:</strong> {r.notes}</div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal (GM Only) */}
      {showModal && gmAccess && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 860, maxHeight: '92vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-4" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
              <h2 style={{ margin: 0 }}>{editingId ? 'تعديل خلطة الفيلم' : 'وضع خلطة فيلم جديدة لطلبية'}</h2>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setShowModal(false)}><Icons.X size={18} /></button>
            </div>

            <form onSubmit={handleSave}>
              <div className="grid-3 mb-3">
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>رقم أمر الشغل (اختياري للجلب)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input value={form.order_code_ref} onChange={(e) => setForm({ ...form, order_code_ref: e.target.value })} placeholder="957 أو A616" />
                    <button type="button" className="btn-secondary btn-sm" onClick={lookupOrderSpecs}>جلب</button>
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اسم العميل</label>
                  <input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>اسم الطلبية <span className="required">*</span></label>
                  <input value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} required />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>نوع المنتج</label>
                  <input value={form.material_type} onChange={(e) => setForm({ ...form, material_type: e.target.value })} placeholder="لو / هاي / شرنك" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>العرض / السمك / اللون</label>
                  <input value={form.width_spec} onChange={(e) => setForm({ ...form, width_spec: e.target.value })} placeholder="مثال: 77سم - 42 ميكرون" />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>عنوان الخلطة</label>
                  <input value={form.recipe_title} onChange={(e) => setForm({ ...form, recipe_title: e.target.value })} />
                </div>
              </div>

              <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
                <strong style={{ display: 'block', marginBottom: 10 }}>مكونات الخلطات الثلاث (خارجي / وسط / داخلي)</strong>
                <div className="grid-3 mb-2">
                  <input placeholder="خلطة الخارجي (مثال: 1ش 3625 + 1ش شرنك)" value={form.outer_recipe} onChange={(e) => setForm({ ...form, outer_recipe: e.target.value })} />
                  <input placeholder="عدد خلطات الخارجي" value={form.outer_batches} onChange={(e) => setForm({ ...form, outer_batches: e.target.value })} />
                  <input placeholder="نسبة دفع الخارجي (%)" value={form.outer_feed_ratio} onChange={(e) => setForm({ ...form, outer_feed_ratio: e.target.value })} />

                  <input placeholder="خلطة الوسط" value={form.mid_recipe} onChange={(e) => setForm({ ...form, mid_recipe: e.target.value })} />
                  <input placeholder="عدد خلطات الوسط" value={form.mid_batches} onChange={(e) => setForm({ ...form, mid_batches: e.target.value })} />
                  <input placeholder="نسبة دفع الوسط (%)" value={form.mid_feed_ratio} onChange={(e) => setForm({ ...form, mid_feed_ratio: e.target.value })} />

                  <input placeholder="خلطة الداخلي" value={form.inner_recipe} onChange={(e) => setForm({ ...form, inner_recipe: e.target.value })} />
                  <input placeholder="عدد خلطات الداخلي" value={form.inner_batches} onChange={(e) => setForm({ ...form, inner_batches: e.target.value })} />
                  <input placeholder="نسبة دفع الداخلي (%)" value={form.inner_feed_ratio} onChange={(e) => setForm({ ...form, inner_feed_ratio: e.target.value })} />
                </div>
              </div>

              <div className="grid-2 mb-3">
                <input placeholder="أوزان الخامات الإجمالية" value={form.raw_materials_weights} onChange={(e) => setForm({ ...form, raw_materials_weights: e.target.value })} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={form.is_approved} onChange={(e) => setForm({ ...form, is_approved: e.target.checked })} />
                  <span>اعتماد الخلطة للتشغيل في خطة الفيلم</span>
                </label>
              </div>
              <textarea rows={2} placeholder="ملاحظات مدير عام المصنع..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mb-3" />

              <div className="flex-between">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
                <button type="submit" className="btn" disabled={saving}>
                  <Icons.Save size={16} /><span>{saving ? 'جاري الحفظ...' : 'حفظ واعتماد الخلطة'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Modal */}
      {historyItem && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setHistoryItem(null)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 720, maxHeight: '85vh', overflowY: 'auto', padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-3">
              <h3 style={{ margin: 0 }}>سجل تعديلات الخلطة — {historyItem.product_name}</h3>
              <button className="btn-ghost btn-icon" onClick={() => setHistoryItem(null)}><Icons.X size={18} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {historyItem.history.map((h, i) => (
                <div key={i} style={{ padding: 12, borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12.5 }}>
                  <div className="flex-between mb-1">
                    <strong>بواسطة: {h.changed_by_name || 'مدير عام المصنع'}</strong>
                    <span className="text-muted tabular-nums">{new Date(h.changed_at).toLocaleString('ar-EG')}</span>
                  </div>
                  <div><strong>خارجي:</strong> {h.outer_recipe || '—'} (خلطات: {h.outer_batches || '—'} | دفع: {h.outer_feed_ratio || '—'})</div>
                  <div><strong>وسط:</strong> {h.mid_recipe || '—'} (خلطات: {h.mid_batches || '—'} | دفع: {h.mid_feed_ratio || '—'})</div>
                  <div><strong>داخلي:</strong> {h.inner_recipe || '—'} (خلطات: {h.inner_batches || '—'} | دفع: {h.inner_feed_ratio || '—'})</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LayerBox({ title, recipe, batches, feed, color }) {
  return (
    <div style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: 12, fontWeight: 800, color, marginBottom: 4 }}>{title}</div>
      <div style={{ fontSize: 13, fontWeight: 600, minHeight: 20 }}>{recipe || '—'}</div>
      {(batches || feed) && (
        <div className="text-muted tabular-nums" style={{ fontSize: 11.5, marginTop: 4 }}>
          {batches ? `الخلطات: ${batches}` : ''} {batches && feed ? '•' : ''} {feed ? `الدفع: ${feed}%` : ''}
        </div>
      )}
    </div>
  );
}
