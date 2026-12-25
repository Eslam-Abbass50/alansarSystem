import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';
import PageHeader from '../../components/PageHeader.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import {
  fmtKg,
  getStageLabel,
  JobTypeBadge,
  PROD_STAGES,
  ProdStatusBadge,
  TRACKING_STATUS_META,
} from './prodConstants.jsx';
import EnrollOrderModal from './EnrollOrderModal.jsx';

export default function ProductionTrackingPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const canEnroll = canManageOrders(user);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [filters, setFilters] = useState({
    days: '7',
    search: '',
    status: searchParams.get('status') || '',
    stage: '',
    job_type: '',
  });

  // Timeline Drawer State
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  async function load(active = filters) {
    setLoading(true);
    try {
      const { data } = await api.get('/prod-mgmt/orders', {
        params: {
          days: active.days !== 'all' ? active.days : undefined,
          search: active.search.trim() || undefined,
          status: active.status || undefined,
          stage: active.stage || undefined,
          job_type: active.job_type || undefined,
        },
      });
      setOrders(data || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل الأوردرات', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.days, filters.status, filters.stage, filters.job_type]);

  async function openTimeline(stateId) {
    setLoadingDetail(true);
    setDetail({ loading: true });
    try {
      const { data } = await api.get(`/prod-mgmt/orders/${stateId}`);
      setDetail(data);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل رحلة الأوردر', 'error');
      setDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="متابعة الأوردرات — Production Tracking"
        subtitle="أحدث الأوردرات (آخر 7 أيام افتراضياً) مع تتبع كامل لرحلة كل أوردر عبر المراحل والورديات"
        icon={<Icons.Activity size={20} />}
        actions={
          canEnroll ? (
            <button type="button" className="btn" onClick={() => setEnrollOpen(true)}>
              <Icons.Plus size={16} /><span>إدراج أوردر / شغل خارجي</span>
            </button>
          ) : null
        }
      />

      {/* Color Legend */}
      <div className="card mb-4" style={{ padding: '12px 16px' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: 12.5 }}>دليل الألوان:</strong>
          {['COMPLETED', 'IN_PROGRESS', 'NOT_STARTED', 'AWAITING_HANDOVER'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilters({ ...filters, status: filters.status === st ? '' : st })}
              style={{
                background: filters.status === st ? TRACKING_STATUS_META[st].bg : 'transparent',
                border: `1px solid ${filters.status === st ? TRACKING_STATUS_META[st].dot : 'transparent'}`,
                padding: '2px 4px',
                borderRadius: 999,
              }}
            >
              <ProdStatusBadge status={st} compact />
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="grid-5" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الفترة الزمنية</label>
            <select value={filters.days} onChange={(e) => setFilters({ ...filters, days: e.target.value })}>
              <option value="7">آخر 7 أيام</option>
              <option value="30">آخر 30 يوم</option>
              <option value="all">جميع الأوردرات</option>
            </select>
          </div>
          <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
            <label>بحث برقم الأوردر أو العميل أو الصنف</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && load(filters)}
                placeholder="ابحث..."
              />
              <button type="button" className="btn" onClick={() => load(filters)}>بحث</button>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>المرحلة</label>
            <select value={filters.stage} onChange={(e) => setFilters({ ...filters, stage: e.target.value })}>
              <option value="">— الكل —</option>
              {PROD_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>نوع الشغل</label>
            <select value={filters.job_type} onChange={(e) => setFilters({ ...filters, job_type: e.target.value })}>
              <option value="">— الكل —</option>
              <option value="INTERNAL">إنتاج داخلي</option>
              <option value="EXTERNAL_INBOUND">وارد من الخارج</option>
              <option value="EXTERNAL_OUTBOUND">صادر للخارج</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Icons.Activity size={28} />}
          title="لا توجد أوردرات مطابقة في متابعة الإنتاج"
          description="جرّب تغيير الفترة الزمنية إلى (جميع الأوردرات) أو أدرج أوردر جديد."
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>رقم الأوردر</th>
                <th>النوع</th>
                <th>العميل / الصنف</th>
                <th>المراحل المطلوبة</th>
                <th>المرحلة الحالية</th>
                <th>الكمية المطلوبة / النهائي</th>
                <th>الهالك</th>
                <th>الحالة</th>
                <th style={{ width: 110 }}>الرحلة</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const stMeta = TRACKING_STATUS_META[o.overall_status] || TRACKING_STATUS_META.NOT_STARTED;
                return (
                  <tr
                    key={o.id}
                    onClick={() => openTimeline(o.id)}
                    style={{ cursor: 'pointer', borderRight: `4px solid ${stMeta.dot}` }}
                  >
                    <td className="tabular-nums">
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        {o.created_at ? new Date(o.created_at).toLocaleDateString('ar-EG') : '—'}
                      </div>
                    </td>
                    <td><JobTypeBadge jobType={o.job_type} /></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{o.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{o.customer_name || o.external_source || '—'}</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(o.stages || []).filter((s) => s.is_required).map((s) => {
                          const sm = TRACKING_STATUS_META[s.status] || TRACKING_STATUS_META.NOT_STARTED;
                          return (
                            <span
                              key={s.stage}
                              title={`${getStageLabel(s.stage)}: ${sm.label} (${fmtKg(s.produced_qty_kg)} / ${fmtKg(s.input_qty_kg)} كجم)`}
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 6,
                                background: sm.bg,
                                color: sm.color,
                                border: `1px solid ${sm.border}`,
                              }}
                            >
                              {getStageLabel(s.stage).replace('إنتاج ', '')}
                            </span>
                          );
                        })}
                      </div>
                    </td>
                    <td style={{ fontWeight: 600, fontSize: 12.5 }}>{getStageLabel(o.current_stage)}</td>
                    <td className="tabular-nums">
                      <strong>{fmtKg(o.ordered_qty_kg)}</strong> / <span style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(o.total_final_good_kg)}</span> كجم
                    </td>
                    <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{fmtKg(o.total_waste_kg)} كجم</td>
                    <td><ProdStatusBadge status={o.overall_status} compact /></td>
                    <td>
                      <button type="button" className="btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); openTimeline(o.id); }}>
                        <Icons.Eye size={14} /><span>Timeline</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Chronological Timeline Modal */}
      {detail && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 14 }}
          onClick={() => setDetail(null)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 840, maxHeight: '92vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}>
            {loadingDetail ? (
              <Loading />
            ) : detail.state ? (
              <>
                <div className="flex-between mb-3" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                      <h2 style={{ margin: 0 }}>رحلة الأوردر #{detail.state.order_code}</h2>
                      <ProdStatusBadge status={detail.state.overall_status} />
                      <JobTypeBadge jobType={detail.state.job_type} />
                    </div>
                    <div className="text-muted" style={{ fontSize: 13 }}>
                      {detail.state.product_name} • {detail.state.customer_name || detail.state.external_source || '—'} • المطلوبة: <strong className="tabular-nums">{fmtKg(detail.state.ordered_qty_kg)} كجم</strong>
                    </div>
                  </div>
                  <button type="button" className="btn-ghost btn-icon" onClick={() => setDetail(null)}><Icons.X size={18} /></button>
                </div>

                {/* Stage-by-Stage Progress Cards */}
                <div className="grid-5 mb-4" style={{ gap: 8 }}>
                  {(detail.state.stages || []).filter((s) => s.is_required).map((s) => {
                    const sm = TRACKING_STATUS_META[s.status] || TRACKING_STATUS_META.NOT_STARTED;
                    return (
                      <div key={s.stage} style={{ padding: 10, borderRadius: 10, background: sm.bg, border: `1.5px solid ${sm.border}`, fontSize: 11.5 }}>
                        <div style={{ fontWeight: 800, color: sm.color, marginBottom: 4 }}>{getStageLabel(s.stage)}</div>
                        <div className="tabular-nums">داخل: <strong>{fmtKg(s.input_qty_kg)}</strong></div>
                        <div className="tabular-nums">منتج: <strong style={{ color: '#059669' }}>{fmtKg(s.produced_qty_kg)}</strong></div>
                        <div className="tabular-nums">هالك: <strong style={{ color: '#dc2626' }}>{fmtKg(s.waste_qty_kg)}</strong></div>
                        <div className="tabular-nums">متبقي: <strong>{fmtKg(s.remaining_qty_kg)}</strong></div>
                      </div>
                    );
                  })}
                </div>

                <h3 className="mb-3">الجدول الزمني الكامل لكل الحركات (Timeline)</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 14, borderRight: '3px solid var(--brand-200)' }}>
                  {(detail.timeline || []).map((ev, idx) => (
                    <div
                      key={idx}
                      style={{
                        position: 'relative',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          right: -21,
                          top: 14,
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: ev.type === 'SHIFT_ENTRY' ? '#10b981' : ev.type === 'HANDOVER' ? '#3b82f6' : '#1e3a8a',
                          border: '2px solid var(--bg-card)',
                        }}
                      />
                      <div className="flex-between">
                        <strong style={{ fontSize: 13.5 }}>{ev.title}</strong>
                        <span className="text-muted tabular-nums" style={{ fontSize: 11.5 }}>
                          {ev.timestamp ? new Date(ev.timestamp).toLocaleString('ar-EG') : '—'}
                        </span>
                      </div>
                      <div className="text-secondary" style={{ fontSize: 12.5, marginTop: 3 }}>{ev.subtitle}</div>
                      {ev.notes && <div className="text-muted" style={{ fontSize: 11.5, marginTop: 2 }}>ملاحظات: {ev.notes}</div>}
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      <EnrollOrderModal isOpen={enrollOpen} onClose={() => setEnrollOpen(false)} onSuccess={() => load(filters)} />
    </div>
  );
}
