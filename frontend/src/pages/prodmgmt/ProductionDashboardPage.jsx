import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { ProgressRing, useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import {
  fmtKg,
  getStageLabel,
  JobTypeBadge,
  PROD_STAGES,
  ProdStatusBadge,
  TRACKING_STATUS_META,
} from './prodConstants.jsx';
import { DailyTrendChart, HorizontalBarChart, ShiftComparisonChart } from './ProdCharts.jsx';
import EnrollOrderModal from './EnrollOrderModal.jsx';
import RouteDecisionModal from './RouteDecisionModal.jsx';

export default function ProductionDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEnroll = canManageOrders(user);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [routeTarget, setRouteTarget] = useState(null);
  const [boardTab, setBoardTab] = useState('ALL'); // ALL | PENDING_DECISION | IN_PROGRESS | AWAITING_HANDOVER | ROLLS | CUT_BAGS | COMPLETED

  async function load() {
    setLoading(true);
    try {
      const res = await api.get('/prod-mgmt/dashboard');
      setData(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل لوحة إدارة الإنتاج', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function syncRecent() {
    setSyncing(true);
    try {
      const { data: res } = await api.post('/prod-mgmt/sync-recent-orders', { limit: 40 });
      showToast(res.added > 0 ? `تم سحب ${res.added} أوردر جديد من السنتر والأستاك` : 'جميع الأوردرات الحديثة مضافة بالفعل');
      load();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر المزامنة', 'error');
    } finally {
      setSyncing(false);
    }
  }

  if (loading && !data) return <Loading />;

  const k = data?.kpis || {};
  const todayStages = (data?.today?.by_stage || []).map((st) => ({
    ...st,
    color: PROD_STAGES.find((x) => x.key === st.stage)?.color || '#2563eb',
  }));
  const weekStages = (data?.week?.by_stage || []).map((st) => ({
    ...st,
    color: PROD_STAGES.find((x) => x.key === st.stage)?.color || '#2563eb',
  }));
  const completionPct = k.total_orders ? Math.round((k.completed_orders / k.total_orders) * 100) : 0;

  const pendingDecision = data?.pending_decision_orders || [];
  const allOrders = data?.all_orders || data?.recent_orders || [];
  const filteredBoard = allOrders.filter((o) => {
    if (boardTab === 'PENDING_DECISION') return o.decision_status === 'PENDING_DECISION';
    if (boardTab === 'IN_PROGRESS') return o.overall_status === 'IN_PROGRESS';
    if (boardTab === 'AWAITING_HANDOVER') return o.overall_status === 'AWAITING_HANDOVER';
    if (boardTab === 'ROLLS') return o.output_type === 'ROLLS';
    if (boardTab === 'CUT_BAGS') return o.output_type === 'CUT_BAGS';
    if (boardTab === 'COMPLETED') return o.overall_status === 'COMPLETED';
    return true;
  });

  return (
    <div>
      <PageHeader
        title="مديول الإنتاج — الأوردرات الجديدة وقرارات التشغيل"
        subtitle={`كل أوردر جديد في السنتر أو الأستاك يظهر هنا تلقائياً لتحديد مسار تنفيذه ومتابعة وصوله (${data?.date || ''})`}
        icon={<Icons.Factory size={20} />}
        actions={
          <>
            {canEnroll && (
              <button type="button" className="btn-secondary" onClick={syncRecent} disabled={syncing}>
                <Icons.RotateCcw size={15} />
                <span>{syncing ? 'جاري السحب...' : 'مزامنة الأوردرات الحديثة'}</span>
              </button>
            )}
            <Link to="/prod-mgmt/reports">
              <button type="button" className="btn-secondary">
                <Icons.FileSpreadsheet size={16} />
                <span>التقارير</span>
              </button>
            </Link>
            {canEnroll && (
              <button type="button" className="btn" onClick={() => setEnrollOpen(true)}>
                <Icons.Plus size={16} />
                <span>إدراج أوردر / شغل خارجي</span>
              </button>
            )}
          </>
        }
      />

      {/* Alert Queue: New Orders Awaiting Production Decision */}
      {pendingDecision.length > 0 && (
        <div className="card mb-4" style={{ borderRight: '5px solid #dc2626', background: 'rgba(239, 68, 68, 0.05)' }}>
          <div className="flex-between mb-3">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(239,68,68,0.14)', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icons.Zap size={18} />
              </div>
              <div>
                <h3 style={{ margin: 0, color: '#dc2626' }}>
                  أوردرات جديدة بانتظار قرار التشغيل ({pendingDecision.length})
                </h3>
                <div className="text-muted" style={{ fontSize: 12 }}>
                  حدد بداية التنفيذ والمسار لكل أوردر: فيلم ← طباعة ← تبطين ← سليتر (رولات تامة) أو تقطيع
                </div>
              </div>
            </div>
          </div>

          <div className="table-container" style={{ boxShadow: 'none' }}>
            <table style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th>الأوردر</th>
                  <th>المصدر</th>
                  <th>العميل / الصنف</th>
                  <th>الكمية</th>
                  <th>المواصفات</th>
                  <th style={{ width: 170 }}>قرار التشغيل</th>
                </tr>
              </thead>
              <tbody>
                {pendingDecision.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <td className="tabular-nums"><strong style={{ color: '#dc2626' }}>#{o.order_code}</strong></td>
                    <td><span className="badge badge-BRAND">{o.line_type === 'CENTER' ? 'السنتر' : 'الأستاك'}</span></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{o.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{o.customer_name || '—'}</div>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{fmtKg(o.ordered_qty_kg)} كجم</td>
                    <td style={{ fontSize: 12 }}>{o.material_type || ''} {o.specs_summary ? `• ${o.specs_summary}` : ''}</td>
                    <td>
                      {canEnroll && (
                        <button type="button" className="btn btn-sm" onClick={() => setRouteTarget(o)}>
                          <Icons.Sliders size={14} /><span>قرار التشغيل / توجيه</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Primary KPIs Row 1 */}
      <div className="grid-5 mb-4 stagger-grid">
        <StatCard label="بانتظار قرار التشغيل" value={k.pending_decision_count || 0} accent="danger" icon={<Icons.Zap size={20} />} hint={`إجمالي الأوردرات: ${k.total_orders || 0}`} />
        <StatCard label="الإنتاج الفعلي اليوم" value={Math.round(k.produced_today_kg || 0)} suffix=" كجم" accent="success" icon={<Icons.CheckCircle size={20} />} hint={`هالك اليوم: ${fmtKg(k.waste_today_kg)} كجم`} />
        <StatCard label="إنتاج آخر 7 أيام" value={Math.round(k.produced_week_kg || 0)} suffix=" كجم" accent="info" icon={<Icons.Activity size={20} />} hint={`هالك الأسبوع: ${fmtKg(k.waste_week_kg)} كجم`} />
        <StatCard label="الكميات المتبقية" value={Math.round(k.remaining_qty_kg || 0)} suffix=" كجم" accent="warning" icon={<Icons.Clock size={20} />} hint={`المكتمل نهائياً: ${fmtKg(k.completed_qty_kg)} كجم`} />
        <StatCard label="رولات تامة / تقطيع" value={`${k.rolls_count || 0} / ${k.cut_bags_count || 0}`} accent="brand" icon={<Icons.Layers size={20} />} hint="رولات • مقطّع وأكياس" />
      </div>

      {/* 5 Production Stage Cards */}
      <div className="grid-5 mb-4 stagger-grid">
        {PROD_STAGES.map((st) => {
          const IconCmp = st.icon;
          const tData = todayStages.find((x) => x.stage === st.key) || { produced_kg: 0, waste_kg: 0 };
          return (
            <Link key={st.key} to={st.path} style={{ textDecoration: 'none' }}>
              <div className="card card-hover" style={{ borderTop: `4px solid ${st.color}`, padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 9, background: `${st.color}18`, color: st.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <IconCmp size={17} />
                  </div>
                  <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{st.label}</strong>
                </div>
                <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 800, color: st.color }}>
                  {fmtKg(tData.produced_kg)} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>كجم اليوم</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 2 }}>
                  هالك اليوم: {fmtKg(tData.waste_kg)} كجم
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Live Orders Board with Visual Pipeline Stepper */}
      <div className="card mb-4" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0 }}>تتبع الأوردرات الحي — الأوردر وصل لحد فين؟</h3>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { key: 'ALL', label: `الكل (${allOrders.length})` },
              { key: 'PENDING_DECISION', label: `بانتظار القرار (${k.pending_decision_count || 0})` },
              { key: 'IN_PROGRESS', label: `تحت التشغيل (${k.in_progress_orders || 0})` },
              { key: 'AWAITING_HANDOVER', label: `بانتظار التسليم (${k.awaiting_handover_orders || 0})` },
              { key: 'ROLLS', label: `رولات تامة (${k.rolls_count || 0})` },
              { key: 'CUT_BAGS', label: `تقطيع (${k.cut_bags_count || 0})` },
              { key: 'COMPLETED', label: `مكتملة (${k.completed_orders || 0})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                className={boardTab === t.key ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                onClick={() => setBoardTab(t.key)}
                style={{ fontSize: 11.5 }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filteredBoard.length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              icon={<Icons.Factory size={28} />}
              title="لا توجد أوردرات في هذا التبويب"
              description="اضغط على (مزامنة الأوردرات الحديثة) لسحب أحدث أوامر السنتر والأستاك أو أضف أوردر خارجي."
            />
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>الأوردر</th>
                  <th>العميل / الصنف</th>
                  <th>المخرج النهائي</th>
                  <th>المسار (وصل فين؟)</th>
                  <th>الموقع الحالي</th>
                  <th>المنتج / الهالك</th>
                  <th>الحالة</th>
                  <th style={{ width: 130 }}>تحكم</th>
                </tr>
              </thead>
              <tbody>
                {filteredBoard.map((o) => (
                  <tr key={o.id}>
                    <td className="tabular-nums">
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong>
                      <div style={{ marginTop: 2 }}><JobTypeBadge jobType={o.job_type} /></div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{o.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{o.customer_name || o.external_source || '—'} • {fmtKg(o.ordered_qty_kg)} كجم</div>
                    </td>
                    <td>
                      {o.output_type === 'ROLLS' ? (
                        <span className="badge" style={{ background: 'rgba(14,165,233,0.14)', color: '#0369a1' }}>رولات تامة</span>
                      ) : o.output_type === 'CUT_BAGS' ? (
                        <span className="badge" style={{ background: 'rgba(16,185,129,0.14)', color: '#059669' }}>تقطيع / أكياس</span>
                      ) : (
                        <span className="text-muted" style={{ fontSize: 11.5 }}>غير محدد</span>
                      )}
                    </td>
                    <td>
                      {o.decision_status === 'PENDING_DECISION' ? (
                        <span className="badge badge-HOLD" style={{ fontSize: 11 }}>لم يُحدد مسار بعد</span>
                      ) : (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                          {(o.stages || []).filter((s) => s.is_required).map((s, idx) => {
                            const sm = TRACKING_STATUS_META[s.status] || TRACKING_STATUS_META.NOT_STARTED;
                            return (
                              <span key={s.stage} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                {idx > 0 && <span className="text-muted" style={{ fontSize: 10 }}>←</span>}
                                <span
                                  title={`${getStageLabel(s.stage)}: ${sm.label} (${fmtKg(s.produced_qty_kg)} / ${fmtKg(s.input_qty_kg)} كجم)`}
                                  style={{
                                    fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 6,
                                    background: sm.bg, color: sm.color, border: `1px solid ${sm.border}`,
                                  }}
                                >
                                  {getStageLabel(s.stage).replace('إنتاج ', '')}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td style={{ fontWeight: 700, fontSize: 12.5 }}>{getStageLabel(o.current_stage)}</td>
                    <td className="tabular-nums">
                      <span style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(o.total_final_good_kg)}</span>
                      {' / '}
                      <span style={{ color: 'var(--danger)' }}>{fmtKg(o.total_waste_kg)}</span>
                    </td>
                    <td><ProdStatusBadge status={o.overall_status} compact /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 5 }}>
                        {canEnroll && (
                          <button type="button" className="btn-secondary btn-sm" onClick={() => setRouteTarget(o)} title="قرار التشغيل / تعديل المسار">
                            <Icons.Sliders size={13} /><span>{o.decision_status === 'PENDING_DECISION' ? 'قرار' : 'مسار'}</span>
                          </button>
                        )}
                        {PROD_STAGES.some((st) => st.key === o.current_stage) && (
                          <Link to={`/prod-mgmt/${o.current_stage.toLowerCase()}`}>
                            <button type="button" className="btn btn-sm" title="فتح القسم"><Icons.ArrowLeft size={13} /></button>
                          </Link>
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

      {/* Charts Row */}
      <div className="grid-2 mb-4">
        <div className="card">
          <div className="flex-between mb-3">
            <h3 style={{ margin: 0 }}>تطور الإنتاج والهالك (آخر 7 أيام)</h3>
            <span className="badge badge-BRAND tabular-nums">هالك الأسبوع: {k.waste_week_pct || 0}%</span>
          </div>
          <DailyTrendChart series={data?.week?.by_date || []} showWaste />
        </div>
        <div className="card">
          <div className="flex-between mb-3">
            <h3 style={{ margin: 0 }}>مقارنة الإنتاج بين الورديات (اليوم)</h3>
            <Link to="/prod-mgmt/waste" style={{ fontSize: 12, fontWeight: 700 }}>تفاصيل الهالك ←</Link>
          </div>
          <ShiftComparisonChart shifts={data?.today?.by_shift || []} />
        </div>
      </div>

      <div className="grid-3">
        <div className="card col-span-2">
          <div className="flex-between mb-3">
            <h3 style={{ margin: 0 }}>إنتاج المراحل الخمس (آخر 7 أيام)</h3>
            <Link to="/prod-mgmt/reports" style={{ fontSize: 12, fontWeight: 700 }}>التقرير الأسبوعي ←</Link>
          </div>
          <HorizontalBarChart items={weekStages} valueKey="produced_kg" secondaryKey="waste_kg" />
        </div>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <h3 style={{ margin: 0 }}>نسبة الإنجاز الكلي</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <ProgressRing percent={completionPct} size={82} stroke={8} color="#10b981" label="مكتمل" />
            <div style={{ fontSize: 13 }}>
              <div>المكتمل: <strong className="tabular-nums">{fmtKg(k.completed_qty_kg)} كجم</strong></div>
              <div className="text-muted">المتبقي: <strong className="tabular-nums">{fmtKg(k.remaining_qty_kg)} كجم</strong></div>
            </div>
          </div>
        </div>
      </div>

      <EnrollOrderModal isOpen={enrollOpen} onClose={() => setEnrollOpen(false)} onSuccess={load} />
      <RouteDecisionModal isOpen={Boolean(routeTarget)} onClose={() => setRouteTarget(null)} onSuccess={load} orderState={routeTarget} />
    </div>
  );
}
