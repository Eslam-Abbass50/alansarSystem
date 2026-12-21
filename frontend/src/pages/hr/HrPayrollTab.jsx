import { useState } from 'react';
import { api } from '../../api/client.js';
import { useToast } from '../../components/Motion.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function HrPayrollTab({
  month,
  setMonth,
  employees,
  financials,
  payroll,
  onReload,
}) {
  const { showToast } = useToast();
  const [finForm, setFinForm] = useState({
    employee_id: '',
    type: 'ADVANCE',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [savingFin, setSavingFin] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [workingDays, setWorkingDays] = useState(26);

  async function addFinancial(e) {
    e.preventDefault();
    if (!finForm.employee_id || !finForm.amount) return;
    setSavingFin(true);
    try {
      await api.post('/hr/financials', {
        ...finForm,
        amount: Number(finForm.amount),
        month,
      });
      showToast('تم تسجيل الحركة المالية بنجاح');
      setFinForm({ ...finForm, amount: '', reason: '' });
      onReload();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر الحفظ', 'error');
    } finally {
      setSavingFin(false);
    }
  }

  async function deleteFinancial(id) {
    await api.delete(`/hr/financials/${id}`);
    showToast('تم حذف البند');
    onReload();
  }

  async function generatePayroll() {
    setGenerating(true);
    try {
      await api.post('/hr/payroll/generate', { month, working_days: Number(workingDays) || 26 });
      showToast(`تم احتساب وتجهيز مسير رواتب شهر ${month}`);
      onReload();
    } catch (err) {
      showToast(err.response?.data?.error || 'فشل احتساب الرواتب', 'error');
    } finally {
      setGenerating(false);
    }
  }

  async function updatePayrollStatus(id, status) {
    await api.patch(`/hr/payroll/${id}`, { status });
    showToast(status === 'PAID' ? 'تم تسجيل صرف الراتب' : 'تم اعتماد الراتب');
    onReload();
  }

  const totalNet = payroll.reduce((s, r) => s + (Number(r.net_salary) || 0), 0);
  const totalOvertime = payroll.reduce((s, r) => s + (Number(r.overtime_pay) || 0), 0);
  const totalDeductions = payroll.reduce(
    (s, r) =>
      s +
      (Number(r.late_deduction) || 0) +
      (Number(r.absence_deduction) || 0) +
      (Number(r.advances_deduction) || 0) +
      (Number(r.penalties_deduction) || 0),
    0
  );

  return (
    <div>
      {/* Month Controls + Payroll Generator */}
      <div className="card mb-4">
        <div className="flex-between" style={{ gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>شهر المسير</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                style={{ width: 170 }}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>أيام العمل الشهرية</label>
              <input
                type="number"
                value={workingDays}
                onChange={(e) => setWorkingDays(e.target.value)}
                style={{ width: 110 }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={generatePayroll} disabled={generating}>
              <Icons.Calculator size={16} />
              <span>{generating ? 'جاري الحساب...' : 'احتساب مسير الرواتب من البصمة'}</span>
            </button>
            {payroll.length > 0 && (
              <button type="button" className="btn-secondary" onClick={() => window.print()}>
                <Icons.Printer size={16} />
                <span>طباعة المسير</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Advances / Bonuses / Penalties Form */}
      <div className="card mb-4 no-print">
        <h3 className="mb-3">تسجيل سلفة / مكافأة / خصم</h3>
        <form onSubmit={addFinancial} className="grid-5" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الموظف *</label>
            <select
              value={finForm.employee_id}
              onChange={(e) => setFinForm({ ...finForm, employee_id: e.target.value })}
              required
            >
              <option value="">— اختر الموظف —</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>النوع</label>
            <select value={finForm.type} onChange={(e) => setFinForm({ ...finForm, type: e.target.value })}>
              <option value="ADVANCE">سلفة نقدية</option>
              <option value="BONUS">مكافأة / حافز</option>
              <option value="DEDUCTION">خصم / جزاء</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>المبلغ (جنيه) *</label>
            <input
              type="number"
              step="0.01"
              value={finForm.amount}
              onChange={(e) => setFinForm({ ...finForm, amount: e.target.value })}
              required
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>السبب / البيان</label>
            <input
              placeholder="مثال: سلفة منتصف الشهر..."
              value={finForm.reason}
              onChange={(e) => setFinForm({ ...finForm, reason: e.target.value })}
            />
          </div>
          <button type="submit" className="btn" disabled={savingFin}>
            <Icons.Plus size={15} />
            <span>{savingFin ? 'جاري الحفظ...' : 'تسجيل'}</span>
          </button>
        </form>

        {financials.length > 0 && (
          <div className="table-container mt-4">
            <table>
              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>النوع</th>
                  <th>المبلغ</th>
                  <th>التاريخ</th>
                  <th>السبب</th>
                  <th style={{ width: 55 }}></th>
                </tr>
              </thead>
              <tbody>
                {financials.map((f) => (
                  <tr key={f.id}>
                    <td style={{ fontWeight: 600 }}>{f.employee_id?.full_name || '—'}</td>
                    <td>
                      <span
                        className={`badge ${
                          f.type === 'BONUS'
                            ? 'badge-COMPLETED'
                            : f.type === 'ADVANCE'
                              ? 'badge-PENDING'
                              : 'badge-HOLD'
                        }`}
                      >
                        {f.type === 'BONUS' ? 'مكافأة' : f.type === 'ADVANCE' ? 'سلفة' : 'خصم'}
                      </span>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 700 }}>{Number(f.amount).toLocaleString('ar-EG')} ج</td>
                    <td className="tabular-nums">{f.date}</td>
                    <td>{f.reason || '—'}</td>
                    <td>
                      <button type="button" className="btn-ghost btn-icon" onClick={() => deleteFinancial(f.id)}>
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

      {/* Payroll Summary Banner */}
      {payroll.length > 0 && (
        <div className="grid-3 mb-4">
          <div className="card" style={{ borderRight: '4px solid var(--brand-600)' }}>
            <div className="text-muted" style={{ fontSize: 12 }}>إجمالي صافي الرواتب ({month})</div>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--brand-700)' }}>
              {totalNet.toLocaleString('ar-EG')} ج
            </div>
          </div>
          <div className="card" style={{ borderRight: '4px solid var(--success)' }}>
            <div className="text-muted" style={{ fontSize: 12 }}>إجمالي الإضافي المحتسب</div>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--success)' }}>
              {totalOvertime.toLocaleString('ar-EG')} ج
            </div>
          </div>
          <div className="card" style={{ borderRight: '4px solid var(--danger)' }}>
            <div className="text-muted" style={{ fontSize: 12 }}>إجمالي الخصومات والسلف</div>
            <div className="tabular-nums" style={{ fontSize: 24, fontWeight: 800, color: 'var(--danger)' }}>
              {totalDeductions.toLocaleString('ar-EG')} ج
            </div>
          </div>
        </div>
      )}

      {/* Payroll Table */}
      {payroll.length === 0 ? (
        <EmptyState
          icon={<Icons.Dollar size={28} />}
          title={`لا يوجد مسير رواتب لشهر ${month}`}
          description="اضغط على (احتساب مسير الرواتب من البصمة) لحساب الرواتب والبدلات والإضافي والتأخيرات والسلف تلقائياً."
        />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>الموظف</th>
                <th>القسم</th>
                <th>الأساسي</th>
                <th>البدلات</th>
                <th>حضور / غياب</th>
                <th>تأخير (د)</th>
                <th>إضافي</th>
                <th>مكافآت</th>
                <th>سلف وخصومات</th>
                <th>الصافي المستحق</th>
                <th>الحالة</th>
                <th className="no-print" style={{ width: 150 }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {payroll.map((r) => {
                const totalDed =
                  (r.late_deduction || 0) +
                  (r.absence_deduction || 0) +
                  (r.advances_deduction || 0) +
                  (r.penalties_deduction || 0);
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.full_name}</strong>
                      <div className="text-muted tabular-nums" style={{ fontSize: 11 }}>{r.employee_code}</div>
                    </td>
                    <td>{r.department}</td>
                    <td className="tabular-nums">{Number(r.base_salary).toLocaleString('ar-EG')}</td>
                    <td className="tabular-nums">{Number(r.allowances).toLocaleString('ar-EG')}</td>
                    <td className="tabular-nums">
                      <span style={{ color: 'var(--success)', fontWeight: 700 }}>{r.present_days}</span>
                      {' / '}
                      <span style={{ color: 'var(--danger)' }}>{r.absent_days}</span>
                    </td>
                    <td className="tabular-nums">{r.late_minutes}</td>
                    <td className="tabular-nums" style={{ color: 'var(--success)' }}>
                      +{Number(r.overtime_pay).toLocaleString('ar-EG')} <span className="text-muted" style={{ fontSize: 11 }}>({r.overtime_hours}س)</span>
                    </td>
                    <td className="tabular-nums" style={{ color: 'var(--success)' }}>+{Number(r.bonuses).toLocaleString('ar-EG')}</td>
                    <td className="tabular-nums" style={{ color: 'var(--danger)' }}>-{totalDed.toLocaleString('ar-EG')}</td>
                    <td className="tabular-nums" style={{ fontWeight: 800, color: 'var(--brand-700)', fontSize: 14.5 }}>
                      {Number(r.net_salary).toLocaleString('ar-EG')} ج
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          r.status === 'PAID'
                            ? 'badge-COMPLETED'
                            : r.status === 'APPROVED'
                              ? 'badge-IN_PROGRESS'
                              : 'badge-PENDING'
                        }`}
                      >
                        {r.status === 'PAID' ? 'تم الصرف' : r.status === 'APPROVED' ? 'معتمد' : 'مسودة'}
                      </span>
                    </td>
                    <td className="no-print">
                      <div style={{ display: 'flex', gap: 6 }}>
                        {r.status === 'DRAFT' && (
                          <button type="button" className="btn-secondary btn-sm" onClick={() => updatePayrollStatus(r.id, 'APPROVED')}>
                            اعتماد
                          </button>
                        )}
                        {r.status !== 'PAID' && (
                          <button type="button" className="btn-success btn-sm" onClick={() => updatePayrollStatus(r.id, 'PAID')}>
                            صرف
                          </button>
                        )}
                      </div>
                    </td>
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
