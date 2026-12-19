import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { normalizeRole } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const STAGES = [
  { key: 'FILM', label: 'قسم الفيلم', color: '#2563eb', icon: Icons.Film, desc: 'البثق، أوزان البكر والكور، الخلطة المعدلة، وتسليم الطباعة/التقطيع/المخزن' },
  { key: 'PRINT', label: 'قسم الطباعة', color: '#7c3aed', icon: Icons.Printer, desc: 'الرصيد المستلم، البكر، الأحبار المستخدمة، وهالك الفيلم والطباعة' },
  { key: 'LAMINATION', label: 'قسم التبطين', color: '#0891b2', icon: Icons.Layers, desc: 'بكر التبطين والمطبوع، استلام الخامات، وهالك 4 مراحل' },
  { key: 'SLITTER', label: 'قسم السليتر', color: '#d97706', icon: Icons.Sliders, desc: 'الرصيد المستلم، وزن 5 بكرات، هالك الفيلم والطباعة والسليتر والتعريش' },
  { key: 'CUTTING', label: 'قسم التقطيع', color: '#059669', icon: Icons.Scissors, desc: 'وزن الشيكارة، العدد، وزن الغلافة، وتسليم الكور أو البكر' },
  { key: 'WAREHOUSE', label: 'قسم المخزن', color: '#0f172a', icon: Icons.Warehouse, desc: 'استلام المنتج النهائي والتحميل، وزن الوحدة قائم/صافي، وأرقام الأذون' },
];

export default function DepartmentsBoard() {
  const { user } = useAuth();
  const userRole = normalizeRole(user?.role);
  const visibleStages = userRole === 'WAREHOUSE_MANAGER' ? STAGES.filter((s) => s.key === 'WAREHOUSE') : STAGES;

  const { showToast } = useToast();
  const [stage, setStage] = useState(userRole === 'WAREHOUSE_MANAGER' ? 'WAREHOUSE' : 'FILM');
  const [logs, setLogs] = useState([]);
  const [stageStats, setStageStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState(createEmptyForm('FILM'));
  const [saving, setSaving] = useState(false);

  function createEmptyForm(st) {
    return {
      stage: st,
      order_code_ref: '',
      shift_date: new Date().toISOString().slice(0, 10),
      shift_name: 'الأولى',
      machine_code: '',
      operator_name: '',
      roll_or_lot_number: '',
      received_balance_kg: '',
      received_printed_balance_kg: '',
      rolls_count: '',
      rolls: [
        { gross_kg: '', core_kg: '' },
        { gross_kg: '', core_kg: '' },
        { gross_kg: '', core_kg: '' },
        { gross_kg: '', core_kg: '' },
      ],
      gross_weight_kg: '',
      core_weight_kg: '',
      waste_weight_kg: '',
      waste_breakdown: {
        film_kg: '', film_lam_kg: '', print_kg: '', lamination_kg: '',
        slitter_kg: '', trim_kg: '', cutting_kg: '', center_kg: '', wrapper_kg: '',
      },
      recipe_modified: '',
      modified_by: '',
      inks_used: '',
      cores_from_print: '',
      sack_weight_kg: '',
      sacks_count: '',
      wrapper_weight_kg: '',
      cores_delivered_qty: '',
      cores_delivered_by: '',
      cores_received_by: '',
      warehouse_entry_type: 'RECEIVING',
      unit_gross_weight_kg: '',
      unit_net_weight_kg: '',
      permit_number: '',
      roll_weights_note: '',
      handover: {
        target_dept: '',
        received_gross_kg: '',
        core_weight_kg: '',
        scale_weight_kg: '',
        count: '',
        receiver_name: '',
        deliverer_name: '',
        shift_supervisor: '',
        dept_head: '',
      },
      notes: '',
    };
  }

  async function loadAll(activeStage = stage, activeSearch = search) {
    setLoading(true);
    try {
      const [logsRes, statsRes] = await Promise.all([
        api.get('/production', { params: { stage: activeStage, search: activeSearch || undefined } }),
        api.get('/production/stats-by-stage'),
      ]);
      setLogs(logsRes.data || []);
      setStageStats(statsRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll(stage, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  function openNewModal() {
    setForm(createEmptyForm(stage));
    setShowModal(true);
  }

  // حساب تلقائي لأوزان البكرات والهالك
  const rollsGross = form.rolls.reduce((s, r) => s + (Number(r.gross_kg) || 0), 0);
  const rollsCore = form.rolls.reduce((s, r) => s + (Number(r.core_kg) || 0), 0);
  const effectiveGross = form.gross_weight_kg !== '' ? Number(form.gross_weight_kg) : rollsGross;
  const effectiveCore = form.core_weight_kg !== '' ? Number(form.core_weight_kg) : rollsCore;
  const computedNet = Math.max(0, effectiveGross - effectiveCore);

  const wb = form.waste_breakdown;
  const breakdownSum = Object.values(wb).reduce((s, v) => s + (Number(v) || 0), 0);
  const effectiveWaste = form.waste_weight_kg !== '' ? Number(form.waste_weight_kg) : breakdownSum;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      // محاولة ربط رقم الأمر إن وجد
      let orderId = null;
      if (form.order_code_ref.trim()) {
        try {
          const lk = await api.get(`/orders/lookup/${encodeURIComponent(form.order_code_ref.trim())}`);
          if (lk.data?.order?.id) orderId = lk.data.order.id;
        } catch { /* optional link */ }
      }

      const cleanRolls = form.rolls
        .filter((r) => Number(r.gross_kg) > 0 || Number(r.core_kg) > 0)
        .map((r) => ({ gross_kg: Number(r.gross_kg) || 0, core_kg: Number(r.core_kg) || 0 }));

      const cleanWb = {};
      for (const [k, v] of Object.entries(form.waste_breakdown)) {
        cleanWb[k] = Number(v) || 0;
      }

      await api.post('/production', {
        ...form,
        order_id: orderId,
        rolls: cleanRolls,
        received_balance_kg: Number(form.received_balance_kg) || 0,
        received_printed_balance_kg: Number(form.received_printed_balance_kg) || 0,
        rolls_count: Number(form.rolls_count) || cleanRolls.length,
        gross_weight_kg: effectiveGross,
        core_weight_kg: effectiveCore,
        net_good_weight_kg: computedNet,
        waste_weight_kg: effectiveWaste,
        waste_breakdown: cleanWb,
        sack_weight_kg: Number(form.sack_weight_kg) || 0,
        sacks_count: Number(form.sacks_count) || 0,
        wrapper_weight_kg: Number(form.wrapper_weight_kg) || 0,
        cores_delivered_qty: Number(form.cores_delivered_qty) || 0,
        unit_gross_weight_kg: Number(form.unit_gross_weight_kg) || 0,
        unit_net_weight_kg: Number(form.unit_net_weight_kg) || 0,
        handover: {
          ...form.handover,
          received_gross_kg: Number(form.handover.received_gross_kg) || 0,
          core_weight_kg: Number(form.handover.core_weight_kg) || 0,
          scale_weight_kg: Number(form.handover.scale_weight_kg) || 0,
          count: Number(form.handover.count) || 0,
        },
      });

      showToast('تم حفظ سجل الوردية بنجاح');
      setShowModal(false);
      loadAll(stage, search);
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function deleteLog(id) {
    await api.delete(`/production/${id}`);
    showToast('تم حذف السجل');
    loadAll(stage, search);
  }

  const activeStageMeta = STAGES.find((s) => s.key === stage) || STAGES[0];
  const currStat = stageStats.find((s) => s._id === stage) || { count: 0, total_good: 0, total_waste: 0, total_gross: 0 };

  return (
    <div>
      <PageHeader
        title="شاشات الأقسام الستة والمخزن"
        subtitle={activeStageMeta.desc}
        icon={<Icons.Factory size={20} />}
        actions={
          <button className="btn btn-lg" onClick={openNewModal}>
            <Icons.Plus size={17} />
            <span>تسجيل وردية ({activeStageMeta.label})</span>
          </button>
        }
      />

      {/* Stage Selector Pills */}
      <div className="card mb-4" style={{ padding: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          {visibleStages.map((st) => {
            const IconCmp = st.icon;
            const active = stage === st.key;
            const stat = stageStats.find((x) => x._id === st.key);
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => setStage(st.key)}
                style={{
                  padding: '12px', borderRadius: 11, justifyContent: 'space-between',
                  background: active ? st.color : 'var(--bg-subtle)',
                  color: active ? '#ffffff' : 'var(--text-primary)',
                  border: active ? `1px solid ${st.color}` : '1px solid var(--border)',
                  boxShadow: active ? `0 8px 18px -4px ${st.color}66` : 'none',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <IconCmp size={17} />
                  <span>{st.label}</span>
                </span>
                <span className="tabular-nums" style={{ fontSize: 11, padding: '2px 7px', borderRadius: 999, background: active ? 'rgba(255,255,255,0.22)' : 'var(--bg-secondary)' }}>
                  {stat?.count || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage KPIs */}
      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="عدد السجلات" value={currStat.count || 0} accent="brand" icon={<Icons.Orders size={20} />} />
        <StatCard label="الإجمالي القائم (كجم)" value={Math.round(currStat.total_gross || 0)} accent="info" icon={<Icons.Scale size={20} />} />
        <StatCard label="الصافي السليم (كجم)" value={Math.round(currStat.total_good || 0)} accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard label="إجمالي الهالك (كجم)" value={Math.round(currStat.total_waste || 0)} accent="danger" icon={<Icons.Recycle size={20} />} />
      </div>

      {/* Search */}
      <div className="card mb-4">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="input-with-icon" style={{ flex: '1 1 220px' }}>
            <span className="input-icon"><Icons.Search size={16} /></span>
            <input
              placeholder="ابحث برقم الأمر، المشغل، الماكينة، رقم البكرة (Lot) أو رقم الإذن..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll(stage, search)}
            />
          </div>
          <button className="btn" onClick={() => loadAll(stage, search)}>
            <Icons.Search size={15} /><span>بحث</span>
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <Loading />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<activeStageMeta.icon size={28} />}
          title={`لا توجد سجلات في ${activeStageMeta.label}`}
          description="سجّل أول وردية أو استلام لهذا القسم لتظهر الأوزان والهالك والتسليمات."
          action={<button className="btn" onClick={openNewModal}><Icons.Plus size={16} /><span>تسجيل وردية</span></button>}
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>الأمر</th>
                <th>الماكينة / المشغل</th>
                <th>الرصيد / البكر</th>
                <th>القائم (كجم)</th>
                <th>الكور (كجم)</th>
                <th>الصافي (كجم)</th>
                <th>الهالك (كجم)</th>
                <th>Lot / تفاصيل</th>
                <th style={{ width: 60 }}></th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="tabular-nums">{new Date(l.shift_date).toLocaleDateString('ar-EG')}</td>
                  <td className="tabular-nums">
                    <strong style={{ color: 'var(--brand-700)' }}>
                      {l.order_id?.order_code || l.order_code_ref || '—'}
                    </strong>
                    {l.order_id?.product_name && (
                      <div className="text-muted" style={{ fontSize: 11 }}>{l.order_id.product_name}</div>
                    )}
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{l.machine_code || '—'}</div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>{l.operator_name || l.shift_name || '—'}</div>
                  </td>
                  <td className="tabular-nums">
                    {l.received_balance_kg ? `${l.received_balance_kg} ك` : ''}
                    {l.rolls_count ? ` (${l.rolls_count} بكر)` : ''}
                    {!l.received_balance_kg && !l.rolls_count ? '—' : ''}
                  </td>
                  <td className="tabular-nums">{l.gross_weight_kg}</td>
                  <td className="tabular-nums text-muted">{l.core_weight_kg}</td>
                  <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{l.net_good_weight_kg}</td>
                  <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{l.waste_weight_kg}</td>
                  <td style={{ fontSize: 12 }}>
                    {l.roll_or_lot_number || l.inks_used || l.permit_number || l.handover?.target_dept || '—'}
                  </td>
                  <td>
                    <button className="btn-ghost btn-icon" onClick={() => deleteLog(l.id)} title="حذف">
                      <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Full Departmental Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}
          onClick={() => setShowModal(false)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 880, maxHeight: '92vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-4" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <activeStageMeta.icon size={20} style={{ color: activeStageMeta.color }} />
                <h2 style={{ margin: 0 }}>تسجيل بيانات {activeStageMeta.label}</h2>
              </div>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setShowModal(false)}><Icons.X size={18} /></button>
            </div>

            <form onSubmit={handleSave}>
              <div className="grid-3 mb-3">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>رقم أمر الشغل (أستاك أو سنتر)</label>
                  <input value={form.order_code_ref} onChange={(e) => setForm({ ...form, order_code_ref: e.target.value })} placeholder="مثال: 957 أو A616" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>التاريخ <span className="required">*</span></label>
                  <input type="date" value={form.shift_date} onChange={(e) => setForm({ ...form, shift_date: e.target.value })} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الوردية</label>
                  <select value={form.shift_name} onChange={(e) => setForm({ ...form, shift_name: e.target.value })}>
                    <option>الأولى</option><option>الثانية</option><option>الثالثة</option>
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>اسم / كود الماكينة</label>
                  <input value={form.machine_code} onChange={(e) => setForm({ ...form, machine_code: e.target.value })} placeholder="ماكينة 1" />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>اسم المشغل</label>
                  <input value={form.operator_name} onChange={(e) => setForm({ ...form, operator_name: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Lot No. / الخامات المستخدمة</label>
                  <input value={form.roll_or_lot_number} onChange={(e) => setForm({ ...form, roll_or_lot_number: e.target.value })} />
                </div>
              </div>

              {/* Received Balance for Print/Lam/Slitter/Cutting */}
              {['PRINT', 'LAMINATION', 'SLITTER', 'CUTTING'].includes(stage) && (
                <div className="grid-3 mb-3">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>{stage === 'LAMINATION' ? 'الرصيد المستلم للتبطين (كجم)' : 'الرصيد المستلم (كجم)'}</label>
                    <input type="number" step="0.01" value={form.received_balance_kg} onChange={(e) => setForm({ ...form, received_balance_kg: e.target.value })} />
                  </div>
                  {stage === 'LAMINATION' && (
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>الرصيد المستلم من بكر مطبوع (كجم)</label>
                      <input type="number" step="0.01" value={form.received_printed_balance_kg} onChange={(e) => setForm({ ...form, received_printed_balance_kg: e.target.value })} />
                    </div>
                  )}
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>عدد البكر</label>
                    <input type="number" value={form.rolls_count} onChange={(e) => setForm({ ...form, rolls_count: e.target.value })} />
                  </div>
                </div>
              )}

              {/* Multi-roll weights (matches Film / Print / Lam / Slitter sheets) */}
              {stage !== 'CUTTING' && stage !== 'WAREHOUSE' && (
                <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
                  <div className="flex-between mb-2">
                    <strong style={{ fontSize: 13 }}>أوزان البكر التفصيلية (قائم / كور) — تُجمع تلقائياً</strong>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => setForm({ ...form, rolls: [...form.rolls, { gross_kg: '', core_kg: '' }] })}
                    >
                      <Icons.Plus size={13} /><span>إضافة بكرة</span>
                    </button>
                  </div>
                  <div className="grid-4">
                    {form.rolls.map((r, idx) => (
                      <div key={idx} style={{ padding: 8, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-card)' }}>
                        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>بكرة #{idx + 1}</div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <input
                            type="number" step="0.01" placeholder="قائم"
                            value={r.gross_kg}
                            onChange={(e) => {
                              const next = [...form.rolls];
                              next[idx] = { ...next[idx], gross_kg: e.target.value };
                              setForm({ ...form, rolls: next });
                            }}
                          />
                          <input
                            type="number" step="0.01" placeholder="كور"
                            value={r.core_kg}
                            onChange={(e) => {
                              const next = [...form.rolls];
                              next[idx] = { ...next[idx], core_kg: e.target.value };
                              setForm({ ...form, rolls: next });
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Totals Row */}
              <div className="grid-4 mb-3">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>إجمالي الوزن القائم (كجم)</label>
                  <input type="number" step="0.01" value={form.gross_weight_kg} onChange={(e) => setForm({ ...form, gross_weight_kg: e.target.value })} placeholder={rollsGross.toFixed(2)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>إجمالي وزن الكور (كجم)</label>
                  <input type="number" step="0.01" value={form.core_weight_kg} onChange={(e) => setForm({ ...form, core_weight_kg: e.target.value })} placeholder={rollsCore.toFixed(2)} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الصافي المحسوب</label>
                  <div className="tabular-nums" style={{ padding: '10px 12px', borderRadius: 'var(--radius)', background: 'var(--success-soft)', color: 'var(--success)', fontWeight: 800 }}>
                    {computedNet.toFixed(2)} كجم
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>إجمالي الهالك (كجم)</label>
                  <input type="number" step="0.01" value={form.waste_weight_kg} onChange={(e) => setForm({ ...form, waste_weight_kg: e.target.value })} placeholder={breakdownSum.toFixed(2)} />
                </div>
              </div>

              {/* Waste Breakdown by Dept */}
              <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
                <strong style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>تفصيل الهالك حسب القسم المسبب (كجم)</strong>
                <div className="grid-4">
                  <input type="number" step="0.01" placeholder="هالك الفيلم" value={wb.film_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, film_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك الطباعة" value={wb.print_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, print_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك التبطين" value={wb.lamination_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, lamination_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك السليتر" value={wb.slitter_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, slitter_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك التعريش" value={wb.trim_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, trim_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك التقطيع" value={wb.cutting_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, cutting_kg: e.target.value } })} />
                  <input type="number" step="0.01" placeholder="هالك الغلافة" value={wb.wrapper_kg} onChange={(e) => setForm({ ...form, waste_breakdown: { ...wb, wrapper_kg: e.target.value } })} />
                </div>
              </div>

              {/* Department-Specific Extra Fields */}
              {stage === 'FILM' && (
                <div className="grid-2 mb-3">
                  <input placeholder="الخلطة التي تم تعديلها" value={form.recipe_modified} onChange={(e) => setForm({ ...form, recipe_modified: e.target.value })} />
                  <input placeholder="القائم بالتعديل" value={form.modified_by} onChange={(e) => setForm({ ...form, modified_by: e.target.value })} />
                </div>
              )}
              {stage === 'PRINT' && (
                <div className="grid-2 mb-3">
                  <input placeholder="الأحبار المستخدمة" value={form.inks_used} onChange={(e) => setForm({ ...form, inks_used: e.target.value })} />
                  <input placeholder="كور من الطباعة" value={form.cores_from_print} onChange={(e) => setForm({ ...form, cores_from_print: e.target.value })} />
                </div>
              )}
              {stage === 'CUTTING' && (
                <div className="grid-3 mb-3">
                  <input type="number" step="0.01" placeholder="وزن الشيكارة" value={form.sack_weight_kg} onChange={(e) => setForm({ ...form, sack_weight_kg: e.target.value })} />
                  <input type="number" placeholder="العدد" value={form.sacks_count} onChange={(e) => setForm({ ...form, sacks_count: e.target.value })} />
                  <input type="number" step="0.01" placeholder="وزن الغلافة" value={form.wrapper_weight_kg} onChange={(e) => setForm({ ...form, wrapper_weight_kg: e.target.value })} />
                </div>
              )}
              {stage === 'WAREHOUSE' && (
                <div className="grid-4 mb-3">
                  <select value={form.warehouse_entry_type} onChange={(e) => setForm({ ...form, warehouse_entry_type: e.target.value })}>
                    <option value="RECEIVING">استلام منتج نهائي</option>
                    <option value="DISPATCH">تحميل / تسليم عميل</option>
                  </select>
                  <input type="number" step="0.01" placeholder="وزن الوحدة قائم" value={form.unit_gross_weight_kg} onChange={(e) => setForm({ ...form, unit_gross_weight_kg: e.target.value })} />
                  <input type="number" step="0.01" placeholder="وزن الوحدة صافي" value={form.unit_net_weight_kg} onChange={(e) => setForm({ ...form, unit_net_weight_kg: e.target.value })} />
                  <input placeholder="رقم الإذن" value={form.permit_number} onChange={(e) => setForm({ ...form, permit_number: e.target.value })} />
                </div>
              )}

              {/* Handover */}
              <div className="grid-4 mb-3">
                <input placeholder="تسليم إلى قسم..." value={form.handover.target_dept} onChange={(e) => setForm({ ...form, handover: { ...form.handover, target_dept: e.target.value } })} />
                <input type="number" step="0.01" placeholder="وزن البسكول" value={form.handover.scale_weight_kg} onChange={(e) => setForm({ ...form, handover: { ...form.handover, scale_weight_kg: e.target.value } })} />
                <input placeholder="المستلم" value={form.handover.receiver_name} onChange={(e) => setForm({ ...form, handover: { ...form.handover, receiver_name: e.target.value } })} />
                <input placeholder="رئيس الوردية / القسم" value={form.handover.shift_supervisor} onChange={(e) => setForm({ ...form, handover: { ...form.handover, shift_supervisor: e.target.value } })} />
              </div>

              <div className="flex-between pt-2">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
                <button type="submit" className="btn" disabled={saving}>
                  <Icons.Save size={16} /><span>{saving ? 'جاري الحفظ...' : 'حفظ السجل'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
