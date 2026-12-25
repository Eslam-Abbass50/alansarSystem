import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { fmtKg, getStageLabel, PROD_STAGES, SHIFTS } from './prodConstants.jsx';
import { HorizontalBarChart, ShiftComparisonChart } from './ProdCharts.jsx';

export default function ProductionWastePage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ date_from: '', date_to: '', stage: '', shift_number: '', search: '' });
  const [orderModal, setOrderModal] = useState(null);

  async function load(active = filters) {
    setLoading(true);
    try {
      const { data: res } = await api.get('/prod-mgmt/waste', {
        params: {
          date_from: active.date_from || undefined,
          date_to: active.date_to || undefined,
          stage: active.stage || undefined,
          shift_number: active.shift_number || undefined,
          search: active.search.trim() || undefined,
        },
      });
      setData(res);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل بيانات الهالك', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !data) return <Loading />;

  const k = data?.kpis || {};
  const stageWasteItems = (data?.by_stage || []).map((s) => ({
    ...s,
    color: '#dc2626',
  }));

  const selectedOrderEntries = orderModal
    ? (data?.entries || []).filter((e) => e.state_id === orderModal.state_id)
    : [];

  return (
    <div>
      <PageHeader
        title="إدارة الهالك والورديات — Waste Management"
        subtitle="تتبع دقيق للهالك لكل أوردر ومرحلة ووردية (منفصل تماماً عن الإنتاج الصالح)"
        icon={<Icons.Recycle size={20} />}
      />

      {/* Waste KPIs */}
      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي هالك اليوم" value={Number(k.today_waste_kg || 0)} decimals={1} suffix=" كجم" accent="danger" icon={<Icons.Recycle size={20} />} />
        <StatCard label="إجمالي هالك الأسبوع" value={Number(k.week_waste_kg || 0)} decimals={1} suffix=" كجم" accent="warning" icon={<Icons.Activity size={20} />} />
        <StatCard label="إجمالي الإنتاج السليم (للمقارنة)" value={Math.round(k.filtered_produced_kg || 0)} suffix=" كجم" accent="success" icon={<Icons.CheckCircle size={20} />} />
        <StatCard label="نسبة الهالك للإنتاج" value={Number(k.filtered_waste_pct || 0)} decimals={2} suffix="%" accent="info" icon={<Icons.AlertTriangle size={20} />} hint={`مجموع الهالك المصفى: ${fmtKg(k.filtered_waste_kg)} كجم`} />
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="grid-5" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>بحث برقم الأوردر / العميل</label>
            <input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="رقم الأوردر أو العميل..." />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>المرحلة</label>
            <select value={filters.stage} onChange={(e) => setFilters({ ...filters, stage: e.target.value })}>
              <option value="">— كل المراحل —</option>
              {PROD_STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الوردية</label>
            <select value={filters.shift_number} onChange={(e) => setFilters({ ...filters, shift_number: e.target.value })}>
              <option value="">— كل الورديات —</option>
              {SHIFTS.map((s) => <option key={s.number} value={s.number}>{s.label}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>من تاريخ</label>
            <input type="date" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>إلى تاريخ</label>
            <input type="date" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" className="btn" onClick={() => load(filters)}>
            <Icons.Filter size={15} /><span>تطبيق الفلتر</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              const reset = { date_from: '', date_to: '', stage: '', shift_number: '', search: '' };
              setFilters(reset);
              load(reset);
            }}
          >
            <Icons.RotateCcw size={15} /><span>إعادة تعيين</span>
          </button>
        </div>
      </div>

      {/* Charts */}
      <div className="grid-2 mb-4">
        <div className="card">
          <h3 className="mb-3">الهالك حسب المرحلة الإنتاجية</h3>
          <HorizontalBarChart items={stageWasteItems} valueKey="waste_kg" />
        </div>
        <div className="card">
          <h3 className="mb-3">هالك وإنتاج الورديات (الأولى / الثانية / الثالثة)</h3>
          <ShiftComparisonChart shifts={data?.by_shift || []} />
        </div>
      </div>

      {/* Waste Per Order Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="flex-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ margin: 0 }}>الهالك التفصيلي لكل أوردر</h3>
          <span className="text-muted" style={{ fontSize: 12 }}>{(data?.by_order || []).length} أوردر</span>
        </div>

        {(data?.by_order || []).length === 0 ? (
          <div style={{ padding: 20 }}>
            <EmptyState icon={<Icons.Recycle size={28} />} title="لا توجد سجلات هالك مطابقة" description="سجّل حركات الإنتاج والهالك من صفحات المراحل الإنتاجية لتظهر التحليلات هنا." />
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>الأوردر</th>
                  <th>العميل / الصنف</th>
                  <th>هالك وردية 1</th>
                  <th>هالك وردية 2</th>
                  <th>هالك وردية 3</th>
                  <th>إجمالي الهالك</th>
                  <th>الإنتاج الصالح (منفصل)</th>
                  <th style={{ width: 95 }}>تفاصيل</th>
                </tr>
              </thead>
              <tbody>
                {data.by_order.map((o) => (
                  <tr key={o.state_id}>
                    <td className="tabular-nums"><strong style={{ color: 'var(--brand-700)' }}>#{o.order_code}</strong></td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{o.product_name}</div>
                      <div className="text-muted" style={{ fontSize: 11.5 }}>{o.customer_name || '—'}</div>
                    </td>
                    <td className="tabular-nums">{fmtKg(o.shift1_waste)} كجم</td>
                    <td className="tabular-nums">{fmtKg(o.shift2_waste)} كجم</td>
                    <td className="tabular-nums">{fmtKg(o.shift3_waste)} كجم</td>
                    <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 800 }}>{fmtKg(o.total_waste_kg)} كجم</td>
                    <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(o.total_produced_kg)} كجم</td>
                    <td>
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setOrderModal(o)}>
                        <Icons.Eye size={14} /><span>عرض</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Waste Drilldown Modal */}
      {orderModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 14 }}
          onClick={() => setOrderModal(null)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 740, maxHeight: '88vh', overflowY: 'auto', padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-3" style={{ paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
              <div>
                <h3 style={{ margin: 0 }}>تفاصيل هالك الأوردر #{orderModal.order_code}</h3>
                <div className="text-muted" style={{ fontSize: 12.5 }}>{orderModal.product_name} • {orderModal.customer_name}</div>
              </div>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setOrderModal(null)}><Icons.X size={18} /></button>
            </div>
            <div className="table-container">
              <table style={{ minWidth: 0 }}>
                <thead>
                  <tr>
                    <th>التاريخ</th><th>المرحلة</th><th>الوردية</th><th>الإنتاج السليم</th><th>الهالك</th><th>السبب</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrderEntries.map((e) => (
                    <tr key={e.id}>
                      <td className="tabular-nums">{e.production_date}</td>
                      <td>{getStageLabel(e.stage)}</td>
                      <td>{SHIFTS.find((s) => s.number === e.shift_number)?.label}</td>
                      <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(e.produced_qty_kg)} كجم</td>
                      <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{fmtKg(e.waste_qty_kg)} كجم</td>
                      <td style={{ fontSize: 12 }}>{e.waste_reason || e.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
