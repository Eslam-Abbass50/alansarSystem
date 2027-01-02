import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const QUALITY_STAGES = [
  { value: 'GENERAL', label: 'عام (كل المصنع)' },
  { value: 'FILM', label: 'قسم الفيلم' },
  { value: 'PRINT', label: 'قسم الطباعة' },
  { value: 'LAMINATION', label: 'قسم التبطين' },
  { value: 'SLITTER', label: 'قسم السليتر' },
  { value: 'CUTTING', label: 'قسم التقطيع' },
  { value: 'WAREHOUSE', label: 'قسم المخزن' },
];

const SEVERITY_META = {
  STANDARD: { label: 'قياسية', bg: 'var(--brand-50)', color: 'var(--brand-700)' },
  IMPORTANT: { label: 'هامة', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  CRITICAL: { label: 'حرجة / إلزامية', bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

export default function QualityModulePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [tab, setTab] = useState('print-plan'); // 'print-plan' | 'center' | 'stack' | 'instructions'
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState({});
  const [centerOrders, setCenterOrders] = useState([]);
  const [stackOrders, setStackOrders] = useState([]);
  const [printPlans, setPrintPlans] = useState([]);
  const [instructions, setInstructions] = useState([]);
  const [search, setSearch] = useState('');

  // Print Plan Form
  const [ppForm, setPpForm] = useState({
    order_code_ref: '',
    line_type: 'CENTER',
    customer_name: '',
    product_name: '',
    ordered_qty_kg: '',
    colors_count: '',
    ink_colors: '',
    cylinder_circumference: '',
    print_type: 'سطحي',
    machine_code: '',
    scheduled_date: new Date().toISOString().slice(0, 10),
    is_urgent: false,
    quality_notes: '',
    notes: '',
  });
  const [savingPp, setSavingPp] = useState(false);

  // Quality Instruction Form
  const [qiForm, setQiForm] = useState({
    title: '',
    stage: 'PRINT',
    severity: 'IMPORTANT',
    order_code_ref: '',
    instructions: '',
    acceptance_criteria: '',
  });
  const [savingQi, setSavingQi] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [ovRes, cRes, sRes, ppRes, qiRes] = await Promise.all([
        api.get('/quality/overview'),
        api.get('/orders', { params: { line_type: 'CENTER', limit: 120 } }),
        api.get('/archive', { params: { limit: 60, sort: 'newest' } }),
        api.get('/quality/print-plan'),
        api.get('/quality/instructions'),
      ]);
      setOverview(ovRes.data || {});
      setCenterOrders(cRes.data || []);
      setStackOrders(sRes.data?.items || []);
      setPrintPlans(ppRes.data || []);
      setInstructions(qiRes.data || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل بيانات الجودة', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookupOrderForPrint() {
    const code = ppForm.order_code_ref.trim();
    if (!code) return;
    try {
      const { data } = await api.get(`/orders/lookup/${encodeURIComponent(code)}`);
      if (data.source === 'ORDER' && data.order) {
        setPpForm((f) => ({
          ...f,
          line_type: data.order.line_type || 'CENTER',
          customer_name: data.order.customer_id?.trade_name || data.order.customer_name_snapshot || '',
          product_name: data.order.product_name || '',
          ordered_qty_kg: data.order.ordered_qty_kg || '',
          colors_count: data.print_lam_spec?.colors_count_text || data.print_lam_spec?.colors_count || '',
          ink_colors: data.print_lam_spec?.ink_colors || '',
          cylinder_circumference: data.print_lam_spec?.cylinder_circumference || '',
        }));
        showToast('تم جلب مواصفات الطباعة للأمر تلقائياً');
      } else if (data.source === 'ARCHIVE' && data.archive_order) {
        const a = data.archive_order;
        setPpForm((f) => ({
          ...f,
          line_type: 'STACK',
          customer_name: a.customer_name || '',
          product_name: a.order_name || '',
          ordered_qty_kg: a.film?.quantity_kg || '',
          colors_count: a.printing?.colors_count || '',
          ink_colors: a.printing?.colors || '',
          cylinder_circumference: a.printing?.cylinder_circumference || '',
        }));
        showToast('تم جلب بيانات الأمر من الأستاك تلقائياً');
      }
    } catch {
      showToast('لم يتم العثور على أمر بهذا الرقم', 'error');
    }
  }

  async function addPrintPlan(e) {
    e.preventDefault();
    setSavingPp(true);
    try {
      await api.post('/quality/print-plan', {
        ...ppForm,
        ordered_qty_kg: Number(ppForm.ordered_qty_kg) || 0,
      });
      showToast('تم إضافة البند إلى خطة الطباعة');
      setPpForm({
        ...ppForm,
        order_code_ref: '',
        customer_name: '',
        product_name: '',
        ordered_qty_kg: '',
        colors_count: '',
        ink_colors: '',
        cylinder_circumference: '',
        quality_notes: '',
        notes: '',
      });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ البند', 'error');
    } finally {
      setSavingPp(false);
    }
  }

  async function updatePrintPlan(id, patch) {
    await api.put(`/quality/print-plan/${id}`, patch);
    showToast('تم تحديث خطة الطباعة');
    loadAll();
  }

  async function addInstruction(e) {
    e.preventDefault();
    setSavingQi(true);
    try {
      await api.post('/quality/instructions', qiForm);
      showToast('تم نشر تعليمة الجودة بنجاح');
      setQiForm({
        title: '',
        stage: 'PRINT',
        severity: 'IMPORTANT',
        order_code_ref: '',
        instructions: '',
        acceptance_criteria: '',
      });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ التعليمة', 'error');
    } finally {
      setSavingQi(false);
    }
  }

  const qLower = search.trim().toLowerCase();
  const filteredCenter = qLower
    ? centerOrders.filter((o) =>
        `${o.order_code} ${o.product_name} ${o.customer_name_snapshot}`.toLowerCase().includes(qLower)
      )
    : centerOrders;
  const filteredStack = qLower
    ? stackOrders.filter((o) =>
        `${o.order_number} ${o.order_name} ${o.customer_name}`.toLowerCase().includes(qLower)
      )
    : stackOrders;

  return (
    <div>
      <PageHeader
        title="مديول الجودة وخطة الطباعة — Quality Module"
        subtitle="إدارة كاملة لأوردرات السنتر والأستاك (عرض / إضافة / تعديل)، خطة الطباعة، وتعليمات الجودة"
        icon={<Icons.Shield size={20} style={{ color: '#059669' }} />}
        actions={
          <>
            <Link to="/center/new">
              <button type="button" className="btn">
                <Icons.Plus size={16} /><span>أمر سنتر جديد</span>
              </button>
            </Link>
            <Link to="/archive/new">
              <button type="button" className="btn-success">
                <Icons.Plus size={16} /><span>أمر أستاك جديد</span>
              </button>
            </Link>
          </>
        }
      />

      {/* KPIs */}
      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="أوامر خط السنتر" value={overview.center_orders || 0} accent="brand" icon={<Icons.Layers size={20} />} />
        <StatCard label="أوامر خط الأستاك" value={overview.stack_orders || 0} accent="info" icon={<Icons.Archive size={20} />} />
        <StatCard label="خطة الطباعة النشطة" value={(overview.print_queued || 0) + (overview.print_running || 0)} accent="warning" icon={<Icons.Printer size={20} />} hint={`مكتمل: ${overview.print_completed || 0}`} />
        <StatCard label="تعليمات الجودة الفعالة" value={overview.instructions_active || 0} accent="success" icon={<Icons.ClipboardCheck size={20} />} hint={`حرجة: ${overview.instructions_critical || 0}`} />
      </div>

      {/* Tabs */}
      <div className="card mb-4" style={{ padding: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { key: 'print-plan', label: 'خطة الطباعة', icon: Icons.Printer },
            { key: 'center', label: `أوردرات السنتر (${centerOrders.length})`, icon: Icons.Layers },
            { key: 'stack', label: `أوردرات الأستاك (${stackOrders.length})`, icon: Icons.Archive },
            { key: 'instructions', label: `تعليمات الجودة (${instructions.length})`, icon: Icons.ClipboardCheck },
          ].map((t) => {
            const IconCmp = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                className={tab === t.key ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                onClick={() => setTab(t.key)}
                style={{ padding: '8px 14px' }}
              >
                <IconCmp size={15} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading && centerOrders.length === 0 && stackOrders.length === 0 ? (
        <Loading />
      ) : (
        <>
          {/* TAB 1: PRINT PLAN */}
          {tab === 'print-plan' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">إضافة بند جديد إلى خطة الطباعة</h3>
                <form onSubmit={addPrintPlan} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>رقم الأمر *</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        placeholder="مثال: A616 أو 957"
                        value={ppForm.order_code_ref}
                        onChange={(e) => setPpForm({ ...ppForm, order_code_ref: e.target.value })}
                        required
                      />
                      <button type="button" className="btn-secondary btn-sm" onClick={lookupOrderForPrint}>جلب</button>
                    </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>اسم الطلبية *</label>
                    <input value={ppForm.product_name} onChange={(e) => setPpForm({ ...ppForm, product_name: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>العميل</label>
                    <input value={ppForm.customer_name} onChange={(e) => setPpForm({ ...ppForm, customer_name: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الكمية (كجم)</label>
                    <input type="number" value={ppForm.ordered_qty_kg} onChange={(e) => setPpForm({ ...ppForm, ordered_qty_kg: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>عدد الألوان</label>
                    <input value={ppForm.colors_count} onChange={(e) => setPpForm({ ...ppForm, colors_count: e.target.value })} placeholder="مثال: 6 ألوان" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>ألوان الأحبار</label>
                    <input value={ppForm.ink_colors} onChange={(e) => setPpForm({ ...ppForm, ink_colors: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>محيط السلندر / الماكينة</label>
                    <input value={ppForm.cylinder_circumference} onChange={(e) => setPpForm({ ...ppForm, cylinder_circumference: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>تاريخ التشغيل</label>
                    <input type="date" value={ppForm.scheduled_date} onChange={(e) => setPpForm({ ...ppForm, scheduled_date: e.target.value })} />
                  </div>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>ملاحظات / تعليمات جودة الطباعة</label>
                    <input value={ppForm.quality_notes} onChange={(e) => setPpForm({ ...ppForm, quality_notes: e.target.value })} placeholder="مطابقة درجات الألوان، اتجاه اللف، الفوتوسيل..." />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" style={{ width: 'auto' }} checked={ppForm.is_urgent} onChange={(e) => setPpForm({ ...ppForm, is_urgent: e.target.checked })} />
                      <span>مستعجل</span>
                    </label>
                  </div>
                  <button type="submit" className="btn" disabled={savingPp}>
                    <Icons.Plus size={15} /><span>{savingPp ? 'جاري الإضافة...' : 'إضافة للخطة'}</span>
                  </button>
                </form>
              </div>

              {printPlans.length === 0 ? (
                <EmptyState icon={<Icons.Printer size={28} />} title="خطة الطباعة فارغة حالياً" description="أضف أول أمر في خطة الطباعة مع الألوان ومحيط السلندر وملاحظات الجودة." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>الأمر</th>
                        <th>الطلبية والعميل</th>
                        <th>الألوان والسلندر</th>
                        <th>الكمية</th>
                        <th>التاريخ</th>
                        <th>فحص الجودة</th>
                        <th>الحالة</th>
                        <th style={{ width: 60 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {printPlans.map((p) => (
                        <tr key={p.id}>
                          <td className="tabular-nums">
                            <strong style={{ color: 'var(--brand-700)' }}>#{p.order_code_ref}</strong>
                            {p.is_urgent && <Icons.Zap size={13} style={{ color: 'var(--warning)', marginRight: 4 }} />}
                            <div className="text-muted" style={{ fontSize: 11 }}>{p.line_type === 'CENTER' ? 'سنتر' : 'أستاك'}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 700 }}>{p.product_name}</div>
                            <div className="text-muted" style={{ fontSize: 11.5 }}>{p.customer_name || '—'}</div>
                          </td>
                          <td style={{ fontSize: 12 }}>
                            <div>{p.colors_count || '—'} {p.ink_colors ? `(${p.ink_colors})` : ''}</div>
                            <div className="text-muted">{p.cylinder_circumference || ''}</div>
                          </td>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>{p.ordered_qty_kg || 0} كجم</td>
                          <td className="tabular-nums">{p.scheduled_date}</td>
                          <td>
                            <button
                              type="button"
                              className={p.quality_checked ? 'btn-success btn-sm' : 'btn-secondary btn-sm'}
                              onClick={() => updatePrintPlan(p.id, { quality_checked: !p.quality_checked })}
                            >
                              {p.quality_checked ? 'معتمد جودة ✓' : 'اعتماد الفحص'}
                            </button>
                          </td>
                          <td>
                            <select
                              value={p.status}
                              onChange={(e) => updatePrintPlan(p.id, { status: e.target.value })}
                              style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                            >
                              <option value="QUEUED">في الانتظار</option>
                              <option value="RUNNING">قيد الطباعة</option>
                              <option value="COMPLETED">مكتمل</option>
                              <option value="HOLD">معلق</option>
                            </select>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn-ghost btn-icon"
                              onClick={async () => { await api.delete(`/quality/print-plan/${p.id}`); showToast('تم الحذف'); loadAll(); }}
                              title="حذف"
                            >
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
          )}

          {/* TAB 2: CENTER ORDERS */}
          {tab === 'center' && (
            <div>
              <div className="card mb-4">
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <input style={{ flex: '1 1 260px', maxWidth: 460 }} placeholder="بحث سريع في أوامر السنتر..." value={search} onChange={(e) => setSearch(e.target.value)} />
                  <Link to="/center/new"><button className="btn"><Icons.Plus size={15} /><span>إضافة أمر سنتر</span></button></Link>
                </div>
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>الكود</th><th>الطلبية</th><th>العميل</th><th>الكمية</th><th>الحالة</th><th style={{ width: 170 }}>إجراءات</th></tr>
                  </thead>
                  <tbody>
                    {filteredCenter.map((o) => (
                      <tr key={o.id}>
                        <td className="tabular-nums"><strong>#{o.order_code}</strong></td>
                        <td style={{ fontWeight: 600 }}>{o.product_name}</td>
                        <td>{o.customer_id?.trade_name || o.customer_name_snapshot || '—'}</td>
                        <td className="tabular-nums">{o.ordered_qty_kg} كجم</td>
                        <td><StatusBadge status={o.status} /></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <Link to={`/center/${o.id}`}><button className="btn-secondary btn-sm"><Icons.Eye size={14} /><span>تفاصيل</span></button></Link>
                            <button className="btn btn-sm" onClick={() => navigate(`/center/new?edit=${o.id}`)}><Icons.Edit size={14} /><span>تعديل</span></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: STACK / ARCHIVE ORDERS */}
          {tab === 'stack' && (
            <div>
              <div className="card mb-4">
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  <input style={{ flex: '1 1 260px', maxWidth: 460 }} placeholder="بحث سريع في أوامر الأستاك..." value={search} onChange={(e) => setSearch(e.target.value)} />
                  <Link to="/archive/new"><button className="btn-success"><Icons.Plus size={15} /><span>إضافة أمر أستاك</span></button></Link>
                </div>
              </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>رقم الأمر</th><th>الطلبية</th><th>العميل</th><th>الخامة</th><th>الكمية</th><th style={{ width: 170 }}>إجراءات</th></tr>
                  </thead>
                  <tbody>
                    {filteredStack.map((o) => (
                      <tr key={o.id}>
                        <td className="tabular-nums"><strong>#{o.order_number}</strong> <span className="text-muted">({o.fiscal_year})</span></td>
                        <td style={{ fontWeight: 600 }}>{o.order_name}</td>
                        <td>{o.customer_name || '—'}</td>
                        <td><span className="badge badge-BRAND">{o.film?.material_type || '—'}</span></td>
                        <td className="tabular-nums">{o.film?.quantity_kg || o.film?.raw_quantity || '—'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <Link to={`/archive/${o.fiscal_year}/${o.order_number}`}><button className="btn-secondary btn-sm"><Icons.Eye size={14} /><span>تفاصيل</span></button></Link>
                            <button className="btn btn-sm" onClick={() => navigate(`/archive/new/form?edit=${o.order_number}&editYear=${o.fiscal_year}`)}><Icons.Edit size={14} /><span>تعديل</span></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: QUALITY INSTRUCTIONS */}
          {tab === 'instructions' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">إضافة تعليمة جودة / معيار فحص جديد</h3>
                <form onSubmit={addInstruction} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>عنوان التعليمة *</label>
                    <input value={qiForm.title} onChange={(e) => setQiForm({ ...qiForm, title: e.target.value })} placeholder="مثال: فحص قوة اللحام والسمك قبل التعبئة" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>المرحلة / القسم</label>
                    <select value={qiForm.stage} onChange={(e) => setQiForm({ ...qiForm, stage: e.target.value })}>
                      {QUALITY_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>درجة الأهمية</label>
                    <select value={qiForm.severity} onChange={(e) => setQiForm({ ...qiForm, severity: e.target.value })}>
                      <option value="STANDARD">قياسية</option>
                      <option value="IMPORTANT">هامة</option>
                      <option value="CRITICAL">حرجة / إلزامية</option>
                    </select>
                  </div>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>تفاصيل التعليمات *</label>
                    <textarea rows={2} value={qiForm.instructions} onChange={(e) => setQiForm({ ...qiForm, instructions: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>معيار القبول / الرفض</label>
                    <input value={qiForm.acceptance_criteria} onChange={(e) => setQiForm({ ...qiForm, acceptance_criteria: e.target.value })} placeholder="مثال: تفاوت السمك ±3%" />
                  </div>
                  <button type="submit" className="btn" disabled={savingQi}>
                    <Icons.Save size={15} /><span>{savingQi ? 'جاري النشر...' : 'نشر التعليمة'}</span>
                  </button>
                </form>
              </div>

              {instructions.length === 0 ? (
                <EmptyState icon={<Icons.ClipboardCheck size={28} />} title="لا توجد تعليمات جودة مسجلة" description="أضف تعليمات الجودة ومعايير الفحص لكل قسم إنتاجي." />
              ) : (
                <div className="grid-2 stagger-grid">
                  {instructions.map((qi) => {
                    const sev = SEVERITY_META[qi.severity] || SEVERITY_META.IMPORTANT;
                    const stLabel = QUALITY_STAGES.find((s) => s.value === qi.stage)?.label || qi.stage;
                    return (
                      <div key={qi.id} className="card" style={{ borderRight: `4px solid ${sev.color}` }}>
                        <div className="flex-between mb-2">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                            <span className="badge badge-BRAND">{qi.code}</span>
                            <span className="badge" style={{ background: sev.bg, color: sev.color }}>{sev.label}</span>
                            <span className="text-muted" style={{ fontSize: 12 }}>{stLabel}</span>
                          </div>
                          <button
                            type="button"
                            className="btn-ghost btn-icon"
                            onClick={async () => { await api.delete(`/quality/instructions/${qi.id}`); showToast('تم حذف التعليمة'); loadAll(); }}
                          >
                            <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                          </button>
                        </div>
                        <h4 style={{ margin: '0 0 6px' }}>{qi.title}</h4>
                        <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                          {qi.instructions}
                        </p>
                        {qi.acceptance_criteria && (
                          <div style={{ padding: '7px 10px', borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12 }}>
                            <strong>معيار القبول:</strong> {qi.acceptance_criteria}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
