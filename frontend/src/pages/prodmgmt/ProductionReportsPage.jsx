import { useEffect, useState } from 'react';
import { api, API_BASE_URL } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { fmtKg, getStageLabel, PROD_STAGES, ProdStatusBadge, SHIFTS, todayIso } from './prodConstants.jsx';
import { DailyTrendChart, HorizontalBarChart, ShiftComparisonChart } from './ProdCharts.jsx';

export default function ProductionReportsPage() {
  const { showToast } = useToast();
  const [mode, setMode] = useState('daily'); // 'daily' | 'weekly' | 'custom'
  const [date, setDate] = useState(todayIso());
  const [dateFrom, setDateFrom] = useState(todayIso());
  const [dateTo, setDateTo] = useState(todayIso());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  async function load(m = mode) {
    setLoading(true);
    try {
      const { data } = await api.get('/prod-mgmt/reports', {
        params: {
          mode: m,
          date,
          date_from: m === 'custom' ? dateFrom : undefined,
          date_to: m === 'custom' ? dateTo : undefined,
        },
      });
      setReport(data);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل التقرير', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, date]);

  async function exportExcel() {
    setExporting(true);
    try {
      const token = localStorage.getItem('token');
      const qs = new URLSearchParams({
        mode,
        date,
        ...(mode === 'custom' ? { date_from: dateFrom, date_to: dateTo } : {}),
      });
      const res = await fetch(`${API_BASE_URL}/prod-mgmt/reports/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('فشل التصدير');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AlAnsar-Production-Report-${report?.start_date || date}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('تم تصدير تقرير Excel بنجاح');
    } catch {
      showToast('تعذر تصدير ملف Excel', 'error');
    } finally {
      setExporting(false);
    }
  }

  const s = report?.summary || {};
  const stageItems = (report?.by_stage || []).map((st) => ({
    ...st,
    color: PROD_STAGES.find((x) => x.key === st.stage)?.color || '#2563eb',
  }));

  return (
    <div>
      <PageHeader
        title="تقارير الإنتاج اليومية والأسبوعية"
        subtitle={report ? `الفترة: ${report.start_date} إلى ${report.end_date}` : 'تحليل شامل للإنتاج والورديات والهالك'}
        icon={<Icons.FileSpreadsheet size={20} />}
        actions={
          <>
            <button type="button" className="btn-success no-print" onClick={exportExcel} disabled={exporting}>
              <Icons.Download size={16} />
              <span>{exporting ? 'جاري التصدير...' : 'تصدير Excel (.xlsx)'}</span>
            </button>
            <button type="button" className="btn no-print" onClick={() => window.print()}>
              <Icons.Printer size={16} />
              <span>طباعة / PDF</span>
            </button>
          </>
        }
      />

      {/* Mode Selector */}
      <div className="card mb-4 no-print">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'end' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { key: 'daily', label: 'التقرير اليومي' },
              { key: 'weekly', label: 'التقرير الأسبوعي' },
              { key: 'custom', label: 'فترة مخصصة' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                className={mode === t.key ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                onClick={() => setMode(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {mode !== 'custom' ? (
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, display: 'block', marginBottom: 3 }}>التاريخ المرجعي</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 170 }} />
            </div>
          ) : (
            <>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700, display: 'block', marginBottom: 3 }}>من تاريخ</label>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} style={{ width: 165 }} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700, display: 'block', marginBottom: 3 }}>إلى تاريخ</label>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} style={{ width: 165 }} />
              </div>
              <button type="button" className="btn btn-sm" onClick={() => load('custom')}>عرض التقرير</button>
            </>
          )}
        </div>
      </div>

      {loading && !report ? (
        <Loading />
      ) : (
        <>
          <div className="grid-5 mb-4">
            <StatCard label="إجمالي الإنتاج السليم" value={Math.round(s.total_produced_kg || 0)} suffix=" كجم" accent="success" icon={<Icons.CheckCircle size={20} />} />
            <StatCard label="إجمالي الهالك" value={Number(s.total_waste_kg || 0)} decimals={1} suffix=" كجم" accent="danger" icon={<Icons.Recycle size={20} />} />
            <StatCard label="نسبة الهالك للإنتاج" value={Number(s.waste_percentage || 0)} decimals={2} suffix="%" accent="warning" icon={<Icons.AlertTriangle size={20} />} />
            <StatCard label="الأوردرات المكتملة" value={s.completed_orders_count || 0} accent="brand" icon={<Icons.Orders size={20} />} />
            <StatCard label="الأوردرات المتبقية" value={s.remaining_orders_count || 0} accent="info" icon={<Icons.Clock size={20} />} />
          </div>

          <div className="grid-2 mb-4">
            <div className="card">
              <h3 className="mb-3">مقارنة الإنتاج بين الورديات</h3>
              <ShiftComparisonChart shifts={report?.by_shift || []} />
            </div>
            <div className="card">
              <h3 className="mb-3">مقارنة الإنتاج بين مراحل المصنع</h3>
              <HorizontalBarChart items={stageItems} valueKey="produced_kg" secondaryKey="waste_kg" />
            </div>
          </div>

          {(report?.by_date || []).length > 1 && (
            <div className="card mb-4">
              <h3 className="mb-3">تطور الإنتاج والهالك اليومي</h3>
              <DailyTrendChart series={report.by_date} showWaste />
            </div>
          )}

          {/* Stage Breakdown Table */}
          <div className="card mb-4" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
              <h3 style={{ margin: 0 }}>ملخص الإنتاج والهالك حسب المرحلة والوردية</h3>
            </div>
            <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>المرحلة</th>
                    <th>الوردية الأولى</th>
                    <th>الوردية الثانية</th>
                    <th>الوردية الثالثة</th>
                    <th>إجمالي الإنتاج السليم</th>
                    <th>إجمالي الهالك</th>
                    <th>عدد الحركات</th>
                  </tr>
                </thead>
                <tbody>
                  {(report?.by_stage || []).map((st) => (
                    <tr key={st.stage}>
                      <td style={{ fontWeight: 700 }}>{st.label}</td>
                      <td className="tabular-nums">{fmtKg(st.shift1)} كجم</td>
                      <td className="tabular-nums">{fmtKg(st.shift2)} كجم</td>
                      <td className="tabular-nums">{fmtKg(st.shift3)} كجم</td>
                      <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 800 }}>{fmtKg(st.produced_kg)} كجم</td>
                      <td className="tabular-nums" style={{ color: 'var(--danger)', fontWeight: 700 }}>{fmtKg(st.waste_kg)} كجم</td>
                      <td className="tabular-nums">{st.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Remaining vs Completed Orders */}
          <div className="grid-2">
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ margin: 0, color: '#059669' }}>الأوردرات المكتملة ({(report?.completed_orders || []).length})</h3>
              </div>
              <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
                <table style={{ minWidth: 0 }}>
                  <thead><tr><th>الأوردر</th><th>العميل / الصنف</th><th>الإنتاج النهائي</th><th>الهالك</th></tr></thead>
                  <tbody>
                    {(report?.completed_orders || []).slice(0, 20).map((o) => (
                      <tr key={o.id}>
                        <td className="tabular-nums"><strong>#{o.order_code}</strong></td>
                        <td>{o.product_name}<div className="text-muted" style={{ fontSize: 11 }}>{o.customer_name}</div></td>
                        <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(o.total_final_good_kg)} كجم</td>
                        <td className="tabular-nums" style={{ color: 'var(--danger)' }}>{fmtKg(o.total_waste_kg)} كجم</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ margin: 0, color: '#b45309' }}>الأوردرات المتبقية / الجارية ({(report?.remaining_orders || []).length})</h3>
              </div>
              <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
                <table style={{ minWidth: 0 }}>
                  <thead><tr><th>الأوردر</th><th>المرحلة</th><th>المتبقي</th><th>الحالة</th></tr></thead>
                  <tbody>
                    {(report?.remaining_orders || []).slice(0, 20).map((o) => (
                      <tr key={o.id}>
                        <td className="tabular-nums"><strong>#{o.order_code}</strong><div className="text-muted" style={{ fontSize: 11 }}>{o.product_name}</div></td>
                        <td style={{ fontSize: 12 }}>{getStageLabel(o.current_stage)}</td>
                        <td className="tabular-nums" style={{ fontWeight: 700 }}>{fmtKg(o.remaining_final_kg)} كجم</td>
                        <td><ProdStatusBadge status={o.overall_status} compact /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Printable Detailed Log */}
          {(report?.entries || []).length > 0 && (
            <div className="card mt-4" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ margin: 0 }}>سجل حركات الإنتاج التفصيلي ({report.entries.length})</h3>
              </div>
              <div className="table-container" style={{ border: 'none', boxShadow: 'none', borderRadius: 0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>التاريخ</th><th>الأوردر</th><th>المرحلة</th><th>الوردية</th><th>الإنتاج السليم</th><th>الهالك</th><th>المسؤول</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.entries.slice(0, 100).map((e) => (
                      <tr key={e.id}>
                        <td className="tabular-nums">{e.production_date}</td>
                        <td className="tabular-nums"><strong>#{e.order_code}</strong></td>
                        <td>{getStageLabel(e.stage)}</td>
                        <td>{SHIFTS.find((sh) => sh.number === e.shift_number)?.label}</td>
                        <td className="tabular-nums" style={{ color: 'var(--success)', fontWeight: 700 }}>{fmtKg(e.produced_qty_kg)} كجم</td>
                        <td className="tabular-nums" style={{ color: 'var(--danger)' }}>{fmtKg(e.waste_qty_kg)} كجم</td>
                        <td>{e.recorded_by_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
