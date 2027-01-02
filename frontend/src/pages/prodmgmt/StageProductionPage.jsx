import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders, normalizeRole } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { fmtKg, getStageLabel, JobTypeBadge, ProdStatusBadge, SHIFTS, STAGE_MAP } from './prodConstants.jsx';
import ShiftEntryModal from './ShiftEntryModal.jsx';
import HandoverModal from './HandoverModal.jsx';
import EnrollOrderModal from './EnrollOrderModal.jsx';
import RouteDecisionModal from './RouteDecisionModal.jsx';

export default function StageProductionPage({ stageKey }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const role = normalizeRole(user?.role);
  const canAdmin = canManageOrders(user);
  const canRecord = ['FACTORY_GM', 'PRODUCTION_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR'].includes(role);
  const stageMeta = STAGE_MAP[stageKey] || STAGE_MAP.FILM;
  const StageIcon = stageMeta.icon;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [jobTypeFilter, setJobTypeFilter] = useState('');

  // Modals
  const [entryModal, setEntryModal] = useState({ open: false, orderRow: null, editingEntry: null });
  const [handoverModal, setHandoverModal] = useState({ open: false, mode: 'SEND', orderRow: null, handover: null });
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [routeTarget, setRouteTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [auditEntry, setAuditEntry] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const { data: res } = await api.get(`/prod-mgmt/stage/${stageKey}`, {
        params: {
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          job_type: jobTypeFilter || undefined,
        },
      });
      setData(res);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل بيانات المرحلة', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageKey, statusFilter, jobTypeFilter]);

  async function toggleManualComplete(row) {
    try {
      await api.put(`/prod-mgmt/orders/${row.state_id}/routing`, {
        toggle_stage_complete: stageKey,
        is_manually_completed: !row.is_manually_completed,
      });
      showToast(row.is_manually_completed ? 'تم إعادة فتح المرحلة للتشغيل' : 'تم اعتماد انتهاء المرحلة');
      load();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحديث حالة المرحلة', 'error');
    }
  }

  async function toggleApproveEntry(entry) {
    try {
      await api.patch(`/prod-mgmt/entries/${entry.id}/approve`, { is_approved: !entry.is_approved });
      showToast(entry.is_approved ? 'تم إلغاء اعتماد السجل' : 'تم اعتماد السجل وقفله ضد التعديل');
      load();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تغيير الاعتماد', 'error');
    }
  }

  async function rejectHandover(h) {
    try {
      await api.patch(`/prod-mgmt/handovers/${h.id}/reject`);
      showToast('تم رفض حركة الاستلام');
      load();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر رفض الحركة', 'error');
    }
  }

  const k = data?.kpis || {};
  const todayShifts = k.today_shifts || [];

  return (
    <div>
      <PageHeader
        title={stageMeta.label}
        subtitle={stageMeta.desc}
        icon={<StageIcon size={20} style={{ color: stageMeta.color }} />}
        actions={
          <>
            <Link to="/prod-mgmt/tracking">
              <button type="button" className="btn-secondary">
                <Icons.Activity size={15} /><span>متابعة الأوردرات</span>
              </button>
            </Link>
            {canAdmin && (
              <button type="button" className="btn" onClick={() => setEnrollOpen(true)}>
                <Icons.Plus size={16} /><span>إدراج أوردر</span>
              </button>
            )}
          </>
        }
      />

      {/* Stage KPIs */}
      <div className="grid-5 mb-4 stagger-grid">
        <StatCard label="إنتاج اليوم" value={Math.round(k.today_produced_kg || 0)} suffix=" كجم" accent="brand" icon={<StageIcon size={20} />} hint={`هالك اليوم: ${fmtKg(k.today_waste_kg)} كجم`} />
        <StatCard label="إنتاج الأسبوع" value={Math.round(k.week_produced_kg || 0)} suffix=" كجم" accent="info" icon={<Icons.Activity size={20} />} hint={`هالك الأسبوع: ${fmtKg(k.week_waste_kg)} كجم`} />
        <StatCard label="إجمالي المتبقي بالمرحلة" value={Math.round(k.total_remaining_kg || 0)} suffix=" كجم" accent="warning" icon={<Icons.Clock size={20} />} hint={`تحت التشغيل: ${k.in_progress_count || 0}`} />
        <StatCard label="أوردرات مكتملة بالمرحلة" value={k.completed_count || 0} accent="success" icon={<Icons.CheckCircle size={20} />} hint={`بانتظار تسليم: ${k.awaiting_handover_count || 0}`} />
        <StatCard label="إجمالي الهالك بالمرحلة" value={Number(k.total_waste_kg || 0)} decimals={1} suffix=" كجم" accent="danger" icon={<Icons.Recycle size={20} />} hint={`لم يبدأ: ${k.not_started_count || 0}`} />
      </div>

      {/* Daily Waste Summary at the TOP of EVERY Department */}
      <div className="card mb-4" style={{ borderRight: '4px solid #dc2626', padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icons.Recycle size={17} style={{ color: '#dc2626' }} />
            <strong style={{ fontSize: 14 }}>إجمالي الهالك لكل يوم — {stageMeta.label}</strong>
          </div>
          <span className="badge badge-HOLD tabular-nums">
            هالك اليوم: {fmtKg(k.today_waste_kg)} كجم • هالك الأسبوع: {fmtKg(k.week_waste_kg)} كجم
          </span>
        </div>
        <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
          <table style={{ minWidth: 520 }}>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>عدد الأوردرات</th>
                <th>إنتاج سليم (كجم)</th>
                <th>هالك وردية 1</th>
                <th>هالك وردية 2</th>
                <th>هالك وردية 3</th>
                <th>إجمالي هالك اليوم</th>
                <th>نسبة الهالك</th>
              </tr>
            </thead>
            <tbody>
              {(data?.daily_waste || []).slice().reverse().map((dw) => (
                <tr key={dw.date} style={{ background: dw.date === data?.date ? 'rgba(239, 68, 68, 0.05)' : undefined }}>
                  <td className="tabular-nums" style={{ fontWeight: dw.date === data?.date ? 800 : 600 }}>
                    {dw.date} {dw.date === data?.date ? <span className="badge badge-BRAND" style={{ fontSize: 10, padding: '1px 6px' }}>اليوم</span> : null}
                  </td>
                  <td className="tabular-nums">{dw.orders_count || 0}</td>
                  <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(dw.produced_kg)} كجم</td>
                  <td className="tabular-nums">{fmtKg(dw.shift1_waste)}</td>
                  <td className="tabular-nums">{fmtKg(dw.shift2_waste)}</td>
                  <td className="tabular-nums">{fmtKg(dw.shift3_waste)}</td>
                  <td className="tabular-nums" style={{ color: dw.waste_kg > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 800 }}>
                    {fmtKg(dw.waste_kg)} كجم
                  </td>
                  <td className="tabular-nums">{dw.waste_pct || 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Shift 1 / 2 / 3 Today Summary Bar */}
      <div className="grid-3 mb-4">
        {SHIFTS.map((sh) => {
          const sData = todayShifts.find((x) => x.shift === sh.number) || { produced_kg: 0, waste_kg: 0, count: 0 };
          return (
            <div key={sh.number} className="card" style={{ borderRight: `4px solid ${sh.color}`, padding: '12px 16px' }}>
              <div className="flex-between">
                <strong style={{ fontSize: 13, color: sh.color }}>{sh.label} (اليوم)</strong>
                <span className="text-muted" style={{ fontSize: 11.5 }}>{sData.count || 0} حركة</span>
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 6, fontSize: 13.5 }} className="tabular-nums">
                <span>صافي: <strong style={{ color: 'var(--success)' }}>{fmtKg(sData.produced_kg)} كجم</strong></span>
                <span>هالك: <strong style={{ color: 'var(--danger)' }}>{fmtKg(sData.waste_kg)} كجم</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending Incoming Handovers (Quantity is ONLY added to stage input AFTER accepting!) */}
      {(data?.pending_incoming || []).length > 0 && (
        <div className="card mb-4" style={{ borderRight: '4px solid #3b82f6', background: 'var(--brand-50)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: '#1d4ed8', fontWeight: 800 }}>
            <Icons.Inbox size={18} />
            <span>كميات واردة بانتظار اعتماد الاستلام في {stageMeta.label} ({data.pending_incoming.length})</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.pending_incoming.map((h) => (
              <div
                key={h.id}
                className="flex-between"
                style={{
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 13 }}>
                  <strong className="tabular-nums">#{h.order_code}</strong> — {h.product_name}
                  <span className="text-muted"> • من {getStageLabel(h.from_stage)} • مرسل: <strong className="tabular-nums">{fmtKg(h.sent_qty_kg)} كجم</strong></span>
                  {h.sent_by_name && <span className="text-muted"> ({h.sent_by_name})</span>}
                </div>
                {canRecord && (
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn-success btn-sm" onClick={() => setHandoverModal({ open: true, mode: 'ACCEPT', handover: h, orderRow: null })}>
                      <Icons.CheckCircle size={14} /><span>استلام واعتماد</span>
                    </button>
                    {canAdmin && (
                      <button type="button" className="btn-danger btn-sm" onClick={() => rejectHandover(h)}>رفض</button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="card mb-4">
        <div className="grid-4" style={{ alignItems: 'end' }}>
          <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
            <label>بحث برقم الأوردر أو العميل أو الصنف</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                placeholder="ابحث..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
              />
              <button type="button" className="btn" onClick={load}><Icons.Search size={15} /><span>بحث</span></button>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>حالة المرحلة</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">— الكل —</option>
              <option value="NOT_STARTED">لم يبدأ التشغيل</option>
              <option value="IN_PROGRESS">تحت التشغيل</option>
              <option value="AWAITING_HANDOVER">بانتظار الانتقال للمرحلة التالية</option>
              <option value="COMPLETED">مكتمل</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>نوع الشغل</label>
            <select value={jobTypeFilter} onChange={(e) => setJobTypeFilter(e.target.value)}>
              <option value="">— الكل —</option>
              <option value="INTERNAL">إنتاج داخلي</option>
              <option value="EXTERNAL_INBOUND">وارد من الخارج</option>
              <option value="EXTERNAL_OUTBOUND">صادر للخارج</option>
            </select>
          </div>
        </div>
      </div>

      {/* Orders Table for This Stage */}
      {loading && !data ? (
        <Loading />
      ) : (data?.orders || []).length === 0 ? (
        <EmptyState
          icon={<StageIcon size={28} />}
          title={`لا توجد أوردرات مطلوبة في ${stageMeta.label}`}
          description="أدرج أوردرات من النظام أو سجل شغل خارجي يمر بهذه المرحلة لتظهر هنا."
        />
      ) : (
        <div className="table-container mb-4">
          <table>
            <thead>
              <tr>
                <th>رقم الأوردر</th>
                <th>العميل</th>
                <th>التاريخ</th>
                <th>الخامة / المواصفات</th>
                <th>الأصلية</th>
                <th>الداخلة للمرحلة</th>
                <th>المنتج الصالح</th>
                <th>الهالك</th>
                <th>المتبقية</th>
                <th>جاهز للتسليم</th>
                <th>الحالة</th>
                <th style={{ width: 230 }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((row) => (
                <tr key={row.state_id}>
                  <td className="tabular-nums">
                    <strong style={{ color: stageMeta.color }}>#{row.order_code}</strong>
                    <div style={{ marginTop: 3 }}><JobTypeBadge jobType={row.job_type} /></div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 700 }}>{row.product_name}</div>
                    <div className="text-muted" style={{ fontSize: 11.5 }}>{row.customer_name || row.external_source || '—'}</div>
                  </td>
                  <td className="tabular-nums text-muted" style={{ fontSize: 12 }}>
                    {row.order_date ? new Date(row.order_date).toLocaleDateString('ar-EG') : '—'}
                  </td>
                  <td style={{ fontSize: 12 }}>
                    <div style={{ fontWeight: 600 }}>{row.material_type || '—'}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>{row.specs_summary}</div>
                  </td>
                  <td className="tabular-nums">{fmtKg(row.ordered_qty_kg)}</td>
                  <td className="tabular-nums" style={{ fontWeight: 700 }}>{fmtKg(row.input_qty_kg)}</td>
                  <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 800 }}>{fmtKg(row.produced_qty_kg)}</td>
                  <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{fmtKg(row.waste_qty_kg)}</td>
                  <td className="tabular-nums" style={{ color: row.remaining_qty_kg > 0 ? 'var(--warning)' : 'var(--text-muted)', fontWeight: 800 }}>
                    {fmtKg(row.remaining_qty_kg)}
                  </td>
                  <td className="tabular-nums" style={{ color: row.awaiting_transfer_qty_kg > 0 ? '#1d4ed8' : 'var(--text-muted)', fontWeight: 700 }}>
                    {fmtKg(row.awaiting_transfer_qty_kg)}
                  </td>
                  <td><ProdStatusBadge status={row.stage_status} compact /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {canRecord && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => setEntryModal({ open: true, orderRow: row, editingEntry: null })}
                            title="تسجيل إنتاج وهالك الوردية"
                          >
                            <Icons.Plus size={13} /><span>إنتاج</span>
                          </button>
                          {row.awaiting_transfer_qty_kg > 0 && (
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => setHandoverModal({ open: true, mode: 'SEND', orderRow: row, handover: null })}
                              title={`تسليم إلى ${getStageLabel(row.next_stage)}`}
                            >
                              <Icons.Truck size={13} /><span>تسليم</span>
                            </button>
                          )}
                        </>
                      )}
                      {canAdmin && (
                        <>
                          <button
                            type="button"
                            className="btn-secondary btn-icon"
                            onClick={() => setRouteTarget(row)}
                            title="تعديل مسار التشغيل"
                          >
                            <Icons.Sliders size={14} />
                          </button>
                          <button
                            type="button"
                            className={row.is_manually_completed ? 'btn-secondary btn-icon' : 'btn-success btn-icon'}
                            onClick={() => toggleManualComplete(row)}
                            title={row.is_manually_completed ? 'إعادة فتح المرحلة' : 'اعتماد انتهاء المرحلة'}
                          >
                            <Icons.CheckCircle size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Stage Shift Entries Log */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ margin: 0 }}>سجل حركات الورديات في {stageMeta.label} (آخر 7 أيام)</h3>
          <span className="text-muted" style={{ fontSize: 12 }}>{(data?.recent_entries || []).length} سجل</span>
        </div>

        {(data?.recent_entries || []).length === 0 ? (
          <div className="text-center text-muted" style={{ padding: 24, fontSize: 13 }}>
            لا توجد حركات إنتاج مسجلة في هذه المرحلة خلال آخر 7 أيام.
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>الأوردر</th>
                  <th>الوردية</th>
                  <th>الإنتاج السليم</th>
                  <th>الهالك</th>
                  <th>المسؤول</th>
                  <th>الحالة</th>
                  <th style={{ width: 170 }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_entries.map((e) => (
                  <tr key={e.id}>
                    <td className="tabular-nums">{e.production_date}</td>
                    <td className="tabular-nums"><strong>#{e.order_code}</strong> <span className="text-muted" style={{ fontSize: 11 }}>{e.product_name}</span></td>
                    <td>{SHIFTS.find((s) => s.number === e.shift_number)?.label || e.shift_number}</td>
                    <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(e.produced_qty_kg)} كجم</td>
                    <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{fmtKg(e.waste_qty_kg)} كجم</td>
                    <td style={{ fontSize: 12.5 }}>{e.recorded_by_name}</td>
                    <td>
                      <span className={`badge ${e.is_approved ? 'badge-COMPLETED' : 'badge-PENDING'}`}>
                        {e.is_approved ? 'معتمد 🔒' : 'مسودة'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button type="button" className="btn-secondary btn-icon" onClick={() => setAuditEntry(e)} title="سجل التعديلات">
                          <Icons.Eye size={14} />
                        </button>
                        {canRecord && (!e.is_approved || canAdmin) && (
                          <button type="button" className="btn-secondary btn-icon" onClick={() => setEntryModal({ open: true, orderRow: null, editingEntry: e })} title="تعديل">
                            <Icons.Edit size={14} />
                          </button>
                        )}
                        {canAdmin && (
                          <button type="button" className={e.is_approved ? 'btn-secondary btn-icon' : 'btn-success btn-icon'} onClick={() => toggleApproveEntry(e)} title={e.is_approved ? 'إلغاء الاعتماد' : 'اعتماد وقفل السجل'}>
                            <Icons.Lock size={14} />
                          </button>
                        )}
                        {canRecord && (!e.is_approved || role === 'FACTORY_GM') && (
                          <button type="button" className="btn-danger btn-icon" onClick={() => setDeleteTarget(e)} title="حذف">
                            <Icons.Trash size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <ShiftEntryModal
        isOpen={entryModal.open}
        onClose={() => setEntryModal({ open: false, orderRow: null, editingEntry: null })}
        onSuccess={load}
        stage={stageKey}
        orderRow={entryModal.orderRow}
        editingEntry={entryModal.editingEntry}
      />

      <HandoverModal
        isOpen={handoverModal.open}
        onClose={() => setHandoverModal({ open: false, mode: 'SEND', orderRow: null, handover: null })}
        onSuccess={load}
        mode={handoverModal.mode}
        orderRow={handoverModal.orderRow}
        fromStage={stageKey}
        toStage={handoverModal.orderRow?.next_stage}
        handover={handoverModal.handover}
      />

      <EnrollOrderModal isOpen={enrollOpen} onClose={() => setEnrollOpen(false)} onSuccess={load} />

      <RouteDecisionModal
        isOpen={Boolean(routeTarget)}
        onClose={() => setRouteTarget(null)}
        onSuccess={load}
        orderState={routeTarget}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف حركة إنتاج الوردية"
        itemLabel={deleteTarget ? `#${deleteTarget.order_code} — ${fmtKg(deleteTarget.produced_qty_kg)} كجم` : ''}
        description="سيتم حذف هذا السجل وإعادة احتساب الكميات المتبقية للمرحلة والأوردر تلقائياً."
        deleting={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await api.delete(`/prod-mgmt/entries/${deleteTarget.id}`);
            showToast('تم حذف السجل وإعادة حساب الكميات');
            setDeleteTarget(null);
            load();
          } catch (err) {
            showToast(err.response?.data?.error || 'تعذر حذف السجل', 'error');
          } finally {
            setDeleting(false);
          }
        }}
      />

      {/* Audit History Modal */}
      {auditEntry && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 14 }}
          onClick={() => setAuditEntry(null)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 620, maxHeight: '85vh', overflowY: 'auto', padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-3" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ margin: 0 }}>سجل التعديلات التاريخي — #{auditEntry.order_code}</h3>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setAuditEntry(null)}><Icons.X size={18} /></button>
            </div>
            {(auditEntry.audit_history || []).length === 0 ? (
              <div className="text-muted">لا توجد تعديلات مسجلة.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {auditEntry.audit_history.map((a, i) => (
                  <div key={i} style={{ padding: 10, borderRadius: 9, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12.5 }}>
                    <div className="flex-between">
                      <strong>{a.action} — {a.edited_by_name}</strong>
                      <span className="text-muted tabular-nums" style={{ fontSize: 11 }}>{new Date(a.edited_at).toLocaleString('ar-EG')}</span>
                    </div>
                    <div className="text-secondary mt-2" style={{ fontSize: 12 }}>
                      الصافي: {a.prev_produced_kg} ← <strong>{a.new_produced_kg} كجم</strong> | الهالك: {a.prev_waste_kg} ← <strong>{a.new_waste_kg} كجم</strong>
                    </div>
                    {a.reason && <div className="text-muted" style={{ fontSize: 11.5 }}>{a.reason}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
