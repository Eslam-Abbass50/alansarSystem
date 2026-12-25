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
import { fmtKg, getStageLabel, JobTypeBadge, PROD_STAGES, ProdStatusBadge } from './prodConstants.jsx';
import { DailyTrendChart, HorizontalBarChart, ShiftComparisonChart } from './ProdCharts.jsx';
import EnrollOrderModal from './EnrollOrderModal.jsx';

export default function ProductionDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canEnroll = canManageOrders(user);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [enrollOpen, setEnrollOpen] = useState(false);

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

  return (
    <div>
      <PageHeader
        title="إدارة الإنتاج — Production Management"
        subtitle={`نظرة لحظية شاملة على الإنتاج والورديات والهالك وحالة الأوردرات (${data?.date || ''})`}
        icon={<Icons.Factory size={20} />}
        actions={
          <>
            <Link to="/prod-mgmt/reports">
              <button type="button" className="btn-secondary">
                <Icons.FileSpreadsheet size={16} />
                <span>التقارير والتصدير</span>
              </button>
            </Link>
            <Link to="/prod-mgmt/tracking">
              <button type="button" className="btn-secondary">
                <Icons.Activity size={16} />
                <span>متابعة الأوردرات</span>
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

      {/* Primary KPIs Row 1 (Quantities) */}
      <div className="grid-5 mb-4 stagger-grid">
        <StatCard
          label="إجمالي المطلوب إنتاجه"
          value={Math.round(k.total_ordered_kg || 0)}
          suffix=" كجم"
          accent="brand"
          icon={<Icons.Orders size={20} />}
          hint={`${k.total_orders || 0} أوردر مدرج`}
        />
        <StatCard
          label="الإنتاج الفعلي اليوم"
          value={Math.round(k.produced_today_kg || 0)}
          suffix=" كجم"
          accent="success"
          icon={<Icons.CheckCircle size={20} />}
          hint={`هالك اليوم: ${fmtKg(k.waste_today_kg)} كجم`}
        />
        <StatCard
          label="إنتاج آخر 7 أيام"
          value={Math.round(k.produced_week_kg || 0)}
          suffix=" كجم"
          accent="info"
          icon={<Icons.Activity size={20} />}
          hint={`هالك الأسبوع: ${fmtKg(k.waste_week_kg)} كجم`}
        />
        <StatCard
          label="الكميات المتبقية"
          value={Math.round(k.remaining_qty_kg || 0)}
          suffix=" كجم"
          accent="warning"
          icon={<Icons.Clock size={20} />}
          hint={`المكتمل نهائياً: ${fmtKg(k.completed_qty_kg)} كجم`}
        />
        <StatCard
          label="إجمالي الهالك اليوم"
          value={Number(k.waste_today_kg || 0)}
          decimals={1}
          suffix=" كجم"
          accent="danger"
          icon={<Icons.Recycle size={20} />}
          hint={`النسبة: ${k.waste_today_pct || 0}%`}
        />
      </div>

      {/* Order Status KPIs Row 2 (Color-Coded) */}
      <div className="grid-4 mb-4 stagger-grid">
        <Link to="/prod-mgmt/tracking?status=COMPLETED" style={{ textDecoration: 'none' }}>
          <div className="card card-hover" style={{ borderRight: '4px solid #10b981', padding: '14px 18px' }}>
            <div className="flex-between">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#059669' }}>أوردرات مكتملة</span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981' }} />
            </div>
            <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, color: '#059669', marginTop: 4 }}>
              {k.completed_orders || 0}
            </div>
          </div>
        </Link>

        <Link to="/prod-mgmt/tracking?status=IN_PROGRESS" style={{ textDecoration: 'none' }}>
          <div className="card card-hover" style={{ borderRight: '4px solid #f59e0b', padding: '14px 18px' }}>
            <div className="flex-between">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#b45309' }}>تحت التشغيل</span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b' }} />
            </div>
            <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, color: '#b45309', marginTop: 4 }}>
              {k.in_progress_orders || 0}
            </div>
          </div>
        </Link>

        <Link to="/prod-mgmt/tracking?status=AWAITING_HANDOVER" style={{ textDecoration: 'none' }}>
          <div className="card card-hover" style={{ borderRight: '4px solid #3b82f6', padding: '14px 18px' }}>
            <div className="flex-between">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#1d4ed8' }}>بانتظار الانتقال للمرحلة التالية</span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#3b82f6' }} />
            </div>
            <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, color: '#1d4ed8', marginTop: 4 }}>
              {k.awaiting_handover_orders || 0}
            </div>
            {k.pending_handovers > 0 && (
              <div className="text-muted" style={{ fontSize: 11.5 }}>{k.pending_handovers} تسليم بانتظار الاستلام</div>
            )}
          </div>
        </Link>

        <Link to="/prod-mgmt/tracking?status=NOT_STARTED" style={{ textDecoration: 'none' }}>
          <div className="card card-hover" style={{ borderRight: '4px solid #ef4444', padding: '14px 18px' }}>
            <div className="flex-between">
              <span style={{ fontSize: 13, fontWeight: 700, color: '#dc2626' }}>لم يبدأ تشغيلها</span>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#ef4444' }} />
            </div>
            <div className="tabular-nums" style={{ fontSize: 26, fontWeight: 800, color: '#dc2626', marginTop: 4 }}>
              {k.not_started_orders || 0}
            </div>
          </div>
        </Link>
      </div>

      {/* 5 Production Stage Cards Strip */}
      <div className="grid-5 mb-4 stagger-grid">
        {PROD_STAGES.map((st) => {
          const IconCmp = st.icon;
          const tData = todayStages.find((x) => x.stage === st.key) || { produced_kg: 0, waste_kg: 0 };
          return (
            <Link key={st.key} to={st.path} style={{ textDecoration: 'none' }}>
              <div className="card card-hover" style={{ borderTop: `4px solid ${st.color}`, padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      background: `${st.color}18`,
                      color: st.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconCmp size={17} />
                  </div>
                  <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{st.label}</strong>
                </div>
                <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 800, color: st.color }}>
                  {fmtKg(tData.produced_kg)} <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>كجم اليوم</span>
                </div>
                <div className="tabular-nums" style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 2 }}>
                  هالك: {fmtKg(tData.waste_kg)} كجم
                </div>
              </div>
            </Link>
          );
        })}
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

      <div className="grid-3 mb-4">
        <div className="card col-span-2">
          <div className="flex-between mb-3">
            <h3 style={{ margin: 0 }}>إنتاج المراحل الخمس (آخر 7 أيام)</h3>
            <Link to="/prod-mgmt/reports" style={{ fontSize: 12, fontWeight: 700 }}>التقرير الأسبوعي ←</Link>
          </div>
          <HorizontalBarChart items={weekStages} valueKey="produced_kg" secondaryKey="waste_kg" />
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <h3 style={{ margin: '0 0 10px' }}>نسبة الإنجاز ودورة الشغل</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
              <ProgressRing percent={completionPct} size={80} stroke={8} color="#10b981" label="مكتمل" />
              <div style={{ fontSize: 12.5 }}>
                <div>المكتمل نهائياً: <strong className="tabular-nums">{fmtKg(k.completed_qty_kg)} كجم</strong></div>
                <div className="text-muted">المتبقي: <strong className="tabular-nums">{fmtKg(k.remaining_qty_kg)} كجم</strong></div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(data?.job_types || []).map((jt) => (
                <div
                  key={jt.job_type}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 9,
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    fontSize: 12.5,
                  }}
                >
                  <JobTypeBadge jobType={jt.job_type} />
                  <span className="tabular-nums"><strong>{jt.count}</strong> أوردر ({fmtKg(jt.ordered_kg)} كجم)</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Tracked Orders */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ margin: 0 }}>أحدث الأوردرات في متابعة الإنتاج</h3>
          <Link to="/prod-mgmt/tracking" style={{ fontSize: 13, fontWeight: 700 }}>عرض كل الأوردرات والـ Timeline ←</Link>
        </div>

        {(data?.recent_orders || []).length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState
              icon={<Icons.Factory size={28} />}
              title="لا توجد أوردرات مدرجة في إدارة الإنتاج بعد"
              description="اضغط على (إدراج أوردر / شغل خارجي) لربط أي أمر حقيقي موجود في النظام أو إضافة شغل وارد من الخارج."
              action={
                canEnroll ? (
                  <button className="btn" onClick={() => setEnrollOpen(true)}>
                    <Icons.Plus size={16} /><span>إدراج أول أوردر</span>
                  </button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>رقم الأوردر</th>
                  <th>النوع</th>
                  <th>العميل والصنف</th>
                  <th>الكمية المطلوبة</th>
                  <th>المرحلة الحالية</th>
                  <th>الإنتاج النهائي / الهالك</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {data.recent_orders.map((o) => (
                  <tr key={o.id || o._id}>
                    <td className="tabular-nums"><strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong></td>
                    <td><JobTypeBadge jobType={o.job_type} /></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{o.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{o.customer_name || o.external_source || '—'}</div>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{fmtKg(o.ordered_qty_kg)} كجم</td>
                    <td style={{ fontWeight: 600 }}>{getStageLabel(o.current_stage)}</td>
                    <td className="tabular-nums">
                      <span style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(o.total_final_good_kg)}</span>
                      {' / '}
                      <span style={{ color: 'var(--danger)' }}>{fmtKg(o.total_waste_kg)}</span>
                    </td>
                    <td><ProdStatusBadge status={o.overall_status} compact /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EnrollOrderModal isOpen={enrollOpen} onClose={() => setEnrollOpen(false)} onSuccess={load} />
    </div>
  );
}
