import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import {
  ATT_STATUS_META,
  EMP_STATUS_META,
  HR_DEPARTMENTS,
  LEAVE_TYPES,
  SHIFTS,
} from './HrConstants.js';
import HrBiometricTab from './HrBiometricTab.jsx';
import HrPayrollTab from './HrPayrollTab.jsx';

const EMPTY_EMP = {
  employee_code: '',
  biometric_user_id: '',
  full_name: '',
  national_id: '',
  phone: '',
  address: '',
  department: 'الفيلم',
  job_title: 'فني تشغيل',
  shift_type: 'الأولى',
  shift_start: '08:00',
  shift_end: '16:00',
  grace_minutes: 15,
  hire_date: new Date().toISOString().slice(0, 10),
  employment_status: 'ACTIVE',
  base_salary: '',
  housing_allowance: '',
  transport_allowance: '',
  meal_allowance: '',
  overtime_hour_rate: '',
  annual_leave_balance: 21,
  emergency_contact_name: '',
  emergency_contact_phone: '',
  notes: '',
};

const TABS = [
  { key: 'overview', label: 'نظرة عامة', icon: Icons.Dashboard },
  { key: 'employees', label: 'ملفات الموظفين', icon: Icons.Users },
  { key: 'attendance', label: 'الحضور والانصراف', icon: Icons.Clock },
  { key: 'biometric', label: 'أجهزة البصمة والربط', icon: Icons.Fingerprint },
  { key: 'leaves', label: 'الإجازات والأذونات', icon: Icons.Calendar },
  { key: 'payroll', label: 'الرواتب والسلف', icon: Icons.Dollar },
];

function fmtTime(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
}

export default function HrPage() {
  const { showToast } = useToast();
  const todayStr = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [devices, setDevices] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [financials, setFinancials] = useState([]);
  const [payroll, setPayroll] = useState([]);

  // Filters
  const [empSearch, setEmpSearch] = useState('');
  const [empDept, setEmpDept] = useState('');
  const [attDate, setAttDate] = useState(todayStr);
  const [attMode, setAttMode] = useState('day'); // 'day' | 'month' | 'unmatched'
  const [month, setMonth] = useState(todayStr.slice(0, 7));

  // Employee Modal
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP);
  const [savingEmp, setSavingEmp] = useState(false);
  const [deleteEmpTarget, setDeleteEmpTarget] = useState(null);
  const [deletingEmp, setDeletingEmp] = useState(false);

  // Manual Attendance Modal
  const [manualAtt, setManualAtt] = useState({
    employee_id: '',
    date: todayStr,
    check_in_time: '08:00',
    check_out_time: '16:00',
    status: 'PRESENT',
    notes: '',
  });
  const [savingAtt, setSavingAtt] = useState(false);
  const [pinLinkMap, setPinLinkMap] = useState({});

  // Leave Form
  const [leaveForm, setLeaveForm] = useState({
    employee_id: '',
    leave_type: 'ANNUAL',
    start_date: todayStr,
    end_date: todayStr,
    days_count: 1,
    hours_count: 0,
    reason: '',
  });
  const [savingLeave, setSavingLeave] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const attParams =
        attMode === 'unmatched'
          ? { unmatched_only: 'true' }
          : attMode === 'month'
            ? { month }
            : { date: attDate };

      const [ovRes, empRes, devRes, attRes, lvRes, finRes, payRes] = await Promise.all([
        api.get('/hr/overview', { params: { date: attDate } }),
        api.get('/hr/employees', { params: { search: empSearch || undefined, department: empDept || undefined } }),
        api.get('/hr/devices'),
        api.get('/hr/attendance', { params: attParams }),
        api.get('/hr/leaves'),
        api.get('/hr/financials', { params: { month } }),
        api.get('/hr/payroll', { params: { month } }),
      ]);
      setOverview(ovRes.data);
      setEmployees(empRes.data || []);
      setDevices(devRes.data || []);
      setAttendance(attRes.data || []);
      setLeaves(lvRes.data || []);
      setFinancials(finRes.data || []);
      setPayroll(payRes.data || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل بيانات الموارد البشرية', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attDate, attMode, month, empDept]);

  function openNewEmp() {
    setEditingEmpId(null);
    setEmpForm(EMPTY_EMP);
    setEmpModalOpen(true);
  }

  function openEditEmp(emp) {
    setEditingEmpId(emp.id);
    setEmpForm({
      ...EMPTY_EMP,
      ...emp,
      hire_date: emp.hire_date ? String(emp.hire_date).slice(0, 10) : todayStr,
      base_salary: emp.base_salary ?? '',
      housing_allowance: emp.housing_allowance ?? '',
      transport_allowance: emp.transport_allowance ?? '',
      meal_allowance: emp.meal_allowance ?? '',
      overtime_hour_rate: emp.overtime_hour_rate ?? '',
    });
    setEmpModalOpen(true);
  }

  async function saveEmployee(e) {
    e.preventDefault();
    setSavingEmp(true);
    try {
      const payload = {
        ...empForm,
        base_salary: Number(empForm.base_salary) || 0,
        housing_allowance: Number(empForm.housing_allowance) || 0,
        transport_allowance: Number(empForm.transport_allowance) || 0,
        meal_allowance: Number(empForm.meal_allowance) || 0,
        overtime_hour_rate: Number(empForm.overtime_hour_rate) || 0,
        grace_minutes: Number(empForm.grace_minutes) || 0,
        annual_leave_balance: Number(empForm.annual_leave_balance) || 0,
      };
      if (editingEmpId) {
        await api.put(`/hr/employees/${editingEmpId}`, payload);
        showToast('تم تحديث ملف الموظف');
      } else {
        await api.post('/hr/employees', payload);
        showToast('تم إضافة الموظف بنجاح');
      }
      setEmpModalOpen(false);
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ بيانات الموظف', 'error');
    } finally {
      setSavingEmp(false);
    }
  }

  async function saveManualAttendance(e) {
    e.preventDefault();
    setSavingAtt(true);
    try {
      await api.post('/hr/attendance/manual', manualAtt);
      showToast('تم حفظ حركة الحضور والانصراف');
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ الحضور', 'error');
    } finally {
      setSavingAtt(false);
    }
  }

  async function linkUnmatchedPin(pin) {
    const empId = pinLinkMap[pin];
    if (!empId) return;
    try {
      const { data } = await api.post('/hr/attendance/link-pin', {
        biometric_user_id: pin,
        employee_id: empId,
      });
      showToast(`تم ربط البصمة #${pin} بـ ${data.employee.full_name} (${data.linked_logs} سجل)`);
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر ربط رقم البصمة', 'error');
    }
  }

  async function submitLeave(e) {
    e.preventDefault();
    setSavingLeave(true);
    try {
      await api.post('/hr/leaves', {
        ...leaveForm,
        days_count: Number(leaveForm.days_count) || 0,
        hours_count: Number(leaveForm.hours_count) || 0,
      });
      showToast('تم تسجيل طلب الإجازة / الإذن');
      setLeaveForm({ ...leaveForm, reason: '' });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تسجيل الطلب', 'error');
    } finally {
      setSavingLeave(false);
    }
  }

  async function updateLeaveStatus(id, status) {
    await api.patch(`/hr/leaves/${id}/status`, { status });
    showToast(status === 'APPROVED' ? 'تم اعتماد الإجازة وتحديث الرصيد' : 'تم رفض الطلب');
    loadAll();
  }

  const k = overview?.kpis || {};

  return (
    <div>
      <PageHeader
        title="الموارد البشرية وشؤون الموظفين والبصمة"
        subtitle="إدارة ملفات العاملين، الربط مع أجهزة البصمة، الحضور والتأخير والإضافي، الإجازات، السلف، ومسيرات الرواتب"
        icon={<Icons.Fingerprint size={20} />}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => setTab('biometric')}>
              <Icons.Fingerprint size={16} />
              <span>مزامنة البصمة</span>
            </button>
            <button type="button" className="btn" onClick={openNewEmp}>
              <Icons.Plus size={16} />
              <span>إضافة موظف</span>
            </button>
          </>
        }
      />

      {/* Tabs Strip */}
      <div className="card mb-4 no-print" style={{ padding: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {TABS.map((t) => {
            const IconCmp = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={active ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                style={{ padding: '8px 14px' }}
              >
                <IconCmp size={15} />
                <span>{t.label}</span>
                {t.key === 'leaves' && k.pending_leaves > 0 && (
                  <span className="badge badge-HOLD tabular-nums" style={{ padding: '1px 7px', fontSize: 11 }}>
                    {k.pending_leaves}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !overview ? (
        <Loading />
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div>
              <div className="grid-4 mb-4 stagger-grid">
                <StatCard
                  label="إجمالي الموظفين النشطين"
                  value={k.total_active || 0}
                  accent="brand"
                  icon={<Icons.Users size={20} />}
                  hint={`في إجازة: ${k.on_leave || 0}`}
                />
                <StatCard
                  label="الحضور اليوم"
                  value={k.present_today || 0}
                  accent="success"
                  icon={<Icons.CheckCircle size={20} />}
                  hint={`متأخرين: ${k.late_today || 0} • غياب متوقع: ${k.absent_today || 0}`}
                />
                <StatCard
                  label="أجهزة البصمة المربوطة"
                  value={k.devices_count || 0}
                  accent="info"
                  icon={<Icons.Fingerprint size={20} />}
                  hint={`مفعل: ${k.active_devices || 0} • بصمات غير مربوطة: ${k.unmatched_today || 0}`}
                />
                <StatCard
                  label={`مسير رواتب (${month})`}
                  value={Math.round(k.month_payroll_total || 0)}
                  suffix=" ج"
                  accent="warning"
                  icon={<Icons.Dollar size={20} />}
                  hint={`طلبات إجازة معلقة: ${k.pending_leaves || 0}`}
                />
              </div>

              <div className="grid-2">
                <div className="card">
                  <div className="flex-between mb-3">
                    <h3 style={{ margin: 0 }}>توزيع القوى العاملة بالأقسام</h3>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => setTab('employees')}>
                      عرض الموظفين ←
                    </button>
                  </div>
                  {(overview?.by_department || []).length === 0 ? (
                    <EmptyState
                      title="لا يوجد موظفين مسجلين بعد"
                      description="ابدأ بإضافة موظفي المصنع وأرقام البصمة الخاصة بهم."
                      action={<button className="btn" onClick={openNewEmp}><Icons.Plus size={15} /><span>إضافة أول موظف</span></button>}
                    />
                  ) : (
                    <div className="table-container">
                      <table style={{ minWidth: 0 }}>
                        <thead>
                          <tr>
                            <th>القسم</th>
                            <th>عدد الموظفين</th>
                            <th>إجمالي الرواتب الأساسية</th>
                          </tr>
                        </thead>
                        <tbody>
                          {overview.by_department.map((d) => (
                            <tr key={d._id}>
                              <td style={{ fontWeight: 700 }}>{d._id || 'غير محدد'}</td>
                              <td className="tabular-nums">{d.count}</td>
                              <td className="tabular-nums">{Number(d.salaries || 0).toLocaleString('ar-EG')} ج</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="card">
                  <div className="flex-between mb-3">
                    <h3 style={{ margin: 0 }}>آخر حركات البصمة ({attDate})</h3>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => setTab('attendance')}>
                      سجل الحضور الكامل ←
                    </button>
                  </div>
                  {attendance.length === 0 ? (
                    <EmptyState
                      title="لا توجد حركات بصمة لهذا اليوم"
                      description="قم بمزامنة جهاز البصمة أو رفع ملف الحضور أو تسجيل الحضور يدوياً."
                      action={<button className="btn" onClick={() => setTab('biometric')}><Icons.Fingerprint size={15} /><span>إدارة البصمة</span></button>}
                    />
                  ) : (
                    <div className="table-container">
                      <table style={{ minWidth: 0 }}>
                        <thead>
                          <tr>
                            <th>الموظف</th>
                            <th>دخول</th>
                            <th>خروج</th>
                            <th>تأخير</th>
                            <th>الحالة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {attendance.slice(0, 8).map((a) => {
                            const st = ATT_STATUS_META[a.status] || ATT_STATUS_META.PRESENT;
                            return (
                              <tr key={a.id}>
                                <td>
                                  <strong>{a.employee_id?.full_name || a.employee_name_snapshot}</strong>
                                  <div className="text-muted" style={{ fontSize: 11 }}>{a.employee_id?.department || a.department_snapshot}</div>
                                </td>
                                <td className="tabular-nums">{fmtTime(a.check_in)}</td>
                                <td className="tabular-nums">{fmtTime(a.check_out)}</td>
                                <td className="tabular-nums">{a.late_minutes ? `${a.late_minutes} د` : '—'}</td>
                                <td>
                                  <span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EMPLOYEES */}
          {tab === 'employees' && (
            <div>
              <div className="card mb-4">
                <div className="grid-3" style={{ alignItems: 'end' }}>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>بحث بالاسم / الكود / رقم البصمة / الهاتف / الرقم القومي</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        placeholder="ابحث عن موظف..."
                        value={empSearch}
                        onChange={(e) => setEmpSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && loadAll()}
                      />
                      <button type="button" className="btn" onClick={loadAll}><Icons.Search size={15} /><span>بحث</span></button>
                    </div>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>تصفية بالقسم</label>
                    <select value={empDept} onChange={(e) => setEmpDept(e.target.value)}>
                      <option value="">— كل الأقسام —</option>
                      {HR_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {employees.length === 0 ? (
                <EmptyState
                  icon={<Icons.Users size={28} />}
                  title="لا يوجد موظفين مطابقين"
                  description="أضف موظفي المصنع مع رقم البصمة (PIN) لربط الحضور والرواتب تلقائياً."
                  action={<button className="btn" onClick={openNewEmp}><Icons.Plus size={15} /><span>إضافة موظف جديد</span></button>}
                />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>الكود</th>
                        <th>الاسم الكامل</th>
                        <th>رقم البصمة (PIN)</th>
                        <th>القسم / الوظيفة</th>
                        <th>الوردية</th>
                        <th>الأساسي + البدلات</th>
                        <th>رصيد الإجازات</th>
                        <th>الحالة</th>
                        <th style={{ width: 120 }}>إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {employees.map((emp) => {
                        const st = EMP_STATUS_META[emp.employment_status] || EMP_STATUS_META.ACTIVE;
                        const totalPkg =
                          (emp.base_salary || 0) +
                          (emp.housing_allowance || 0) +
                          (emp.transport_allowance || 0) +
                          (emp.meal_allowance || 0);
                        return (
                          <tr key={emp.id}>
                            <td className="tabular-nums"><strong style={{ color: 'var(--brand-700)' }}>{emp.employee_code}</strong></td>
                            <td>
                              <strong>{emp.full_name}</strong>
                              {emp.phone && <div className="text-muted tabular-nums" style={{ fontSize: 11.5 }}>{emp.phone}</div>}
                            </td>
                            <td className="tabular-nums">
                              {emp.biometric_user_id ? (
                                <span className="badge badge-BRAND">#{emp.biometric_user_id}</span>
                              ) : (
                                <span className="text-muted">غير مربوط</span>
                              )}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{emp.department}</div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>{emp.job_title}</div>
                            </td>
                            <td className="tabular-nums" style={{ fontSize: 12 }}>
                              {emp.shift_type} ({emp.shift_start}–{emp.shift_end})
                            </td>
                            <td className="tabular-nums" style={{ fontWeight: 700 }}>{totalPkg.toLocaleString('ar-EG')} ج</td>
                            <td className="tabular-nums">{emp.annual_leave_balance} يوم</td>
                            <td><span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span></td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button type="button" className="btn-secondary btn-icon" onClick={() => openEditEmp(emp)} title="تعديل">
                                  <Icons.Edit size={14} />
                                </button>
                                <button type="button" className="btn-danger btn-icon" onClick={() => setDeleteEmpTarget(emp)} title="حذف">
                                  <Icons.Trash size={14} />
                                </button>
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
          )}

          {/* TAB 3: ATTENDANCE */}
          {tab === 'attendance' && (
            <div>
              {/* Filter & Manual Entry */}
              <div className="grid-2 mb-4">
                <div className="card">
                  <h3 className="mb-3">عرض وسجل الحضور والانصراف</h3>
                  <div className="grid-2">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>نطاق العرض</label>
                      <select value={attMode} onChange={(e) => setAttMode(e.target.value)}>
                        <option value="day">عرض يوم محدد</option>
                        <option value="month">عرض الشهر بالكامل</option>
                        <option value="unmatched">بصمات غير مربوطة بموظفين</option>
                      </select>
                    </div>
                    {attMode === 'day' && (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>التاريخ</label>
                        <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
                      </div>
                    )}
                    {attMode === 'month' && (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label>الشهر</label>
                        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
                      </div>
                    )}
                  </div>
                </div>

                <div className="card">
                  <h3 className="mb-3">تسجيل / تعديل حضور يدوي</h3>
                  <form onSubmit={saveManualAttendance} className="grid-3" style={{ alignItems: 'end' }}>
                    <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                      <label>الموظف *</label>
                      <select
                        value={manualAtt.employee_id}
                        onChange={(e) => setManualAtt({ ...manualAtt, employee_id: e.target.value })}
                        required
                      >
                        <option value="">— اختر الموظف —</option>
                        {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
                      </select>
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>التاريخ</label>
                      <input type="date" value={manualAtt.date} onChange={(e) => setManualAtt({ ...manualAtt, date: e.target.value })} required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>وقت الدخول</label>
                      <input type="time" value={manualAtt.check_in_time} onChange={(e) => setManualAtt({ ...manualAtt, check_in_time: e.target.value })} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>وقت الخروج</label>
                      <input type="time" value={manualAtt.check_out_time} onChange={(e) => setManualAtt({ ...manualAtt, check_out_time: e.target.value })} />
                    </div>
                    <button type="submit" className="btn" disabled={savingAtt}>
                      <Icons.Save size={15} /><span>{savingAtt ? 'حفظ...' : 'حفظ الحركة'}</span>
                    </button>
                  </form>
                </div>
              </div>

              {attendance.length === 0 ? (
                <EmptyState
                  icon={<Icons.Clock size={28} />}
                  title="لا توجد سجلات حضور مطابقة"
                  description="جرب تغيير التاريخ أو استيراد حركات جهاز البصمة."
                />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>التاريخ</th>
                        <th>الموظف</th>
                        <th>رقم البصمة</th>
                        <th>دخول</th>
                        <th>خروج</th>
                        <th>ساعات العمل</th>
                        <th>التأخير</th>
                        <th>الإضافي</th>
                        <th>المصدر</th>
                        <th>الحالة / الربط</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attendance.map((a) => {
                        const st = ATT_STATUS_META[a.status] || ATT_STATUS_META.PRESENT;
                        return (
                          <tr key={a.id}>
                            <td className="tabular-nums">{a.date}</td>
                            <td>
                              <strong>{a.employee_id?.full_name || a.employee_name_snapshot}</strong>
                              <div className="text-muted" style={{ fontSize: 11 }}>{a.employee_id?.department || a.department_snapshot}</div>
                            </td>
                            <td className="tabular-nums">#{a.biometric_user_id || '—'}</td>
                            <td className="tabular-nums" style={{ fontWeight: 600 }}>{fmtTime(a.check_in)}</td>
                            <td className="tabular-nums" style={{ fontWeight: 600 }}>{fmtTime(a.check_out)}</td>
                            <td className="tabular-nums">{a.work_hours ? `${a.work_hours} س` : '—'}</td>
                            <td className="tabular-nums" style={{ color: a.late_minutes ? 'var(--warning)' : 'var(--text-muted)' }}>
                              {a.late_minutes ? `${a.late_minutes} د` : '—'}
                            </td>
                            <td className="tabular-nums" style={{ color: a.overtime_hours ? 'var(--success)' : 'var(--text-muted)' }}>
                              {a.overtime_hours ? `+${a.overtime_hours} س` : '—'}
                            </td>
                            <td style={{ fontSize: 11.5 }}>{a.source === 'DEVICE_PUSH' ? 'بصمة مباشرة' : a.source === 'DEVICE_FILE' ? 'ملف البصمة' : a.source === 'LEAVE_AUTO' ? 'إجازة' : 'يدوي'}</td>
                            <td>
                              {!a.employee_id ? (
                                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                  <select
                                    value={pinLinkMap[a.biometric_user_id] || ''}
                                    onChange={(e) => setPinLinkMap({ ...pinLinkMap, [a.biometric_user_id]: e.target.value })}
                                    style={{ minWidth: 130, padding: '4px 6px', fontSize: 11.5 }}
                                  >
                                    <option value="">اختر موظف للربط...</option>
                                    {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name}</option>)}
                                  </select>
                                  <button type="button" className="btn btn-sm" onClick={() => linkUnmatchedPin(a.biometric_user_id)}>ربط</button>
                                </div>
                              ) : (
                                <span className="badge" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: BIOMETRIC DEVICES & SYNC */}
          {tab === 'biometric' && <HrBiometricTab devices={devices} onReload={loadAll} />}

          {/* TAB 5: LEAVES & PERMISSIONS */}
          {tab === 'leaves' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">تقديم طلب إجازة أو إذن</h3>
                <form onSubmit={submitLeave} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الموظف *</label>
                    <select
                      value={leaveForm.employee_id}
                      onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })}
                      required
                    >
                      <option value="">— اختر الموظف —</option>
                      {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name} (رصيد: {e.annual_leave_balance} يوم)</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>نوع الإجازة</label>
                    <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}>
                      {LEAVE_TYPES.map((lt) => <option key={lt.value} value={lt.value}>{lt.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>من تاريخ</label>
                    <input type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>إلى تاريخ</label>
                    <input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>عدد الأيام</label>
                    <input type="number" step="0.5" value={leaveForm.days_count} onChange={(e) => setLeaveForm({ ...leaveForm, days_count: e.target.value })} />
                  </div>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>السبب</label>
                    <input placeholder="سبب الإجازة أو الإذن..." value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
                  </div>
                  <button type="submit" className="btn" disabled={savingLeave}>
                    <Icons.Plus size={15} /><span>{savingLeave ? 'جاري التسجيل...' : 'تقديم الطلب'}</span>
                  </button>
                </form>
              </div>

              {leaves.length === 0 ? (
                <EmptyState icon={<Icons.Calendar size={28} />} title="لا توجد طلبات إجازة" description="عند تسجيل أو اعتماد إجازة، يتم خصم الرصيد وتحديث سجل الحضور تلقائياً." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>الموظف</th>
                        <th>النوع</th>
                        <th>الفترة</th>
                        <th>المدة</th>
                        <th>السبب</th>
                        <th>الحالة</th>
                        <th style={{ width: 170 }}>إجراء</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.map((l) => {
                        const typeMeta = LEAVE_TYPES.find((t) => t.value === l.leave_type);
                        return (
                          <tr key={l.id}>
                            <td>
                              <strong>{l.employee_id?.full_name || '—'}</strong>
                              <div className="text-muted" style={{ fontSize: 11 }}>{l.employee_id?.department || ''}</div>
                            </td>
                            <td>{typeMeta?.label || l.leave_type}</td>
                            <td className="tabular-nums">{l.start_date} ← {l.end_date}</td>
                            <td className="tabular-nums">{l.days_count} يوم</td>
                            <td>{l.reason || '—'}</td>
                            <td>
                              <span className={`badge ${l.status === 'APPROVED' ? 'badge-COMPLETED' : l.status === 'REJECTED' ? 'badge-HOLD' : 'badge-PENDING'}`}>
                                {l.status === 'APPROVED' ? 'معتمد' : l.status === 'REJECTED' ? 'مرفوض' : 'قيد المراجعة'}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                {l.status === 'PENDING' && (
                                  <>
                                    <button type="button" className="btn-success btn-sm" onClick={() => updateLeaveStatus(l.id, 'APPROVED')}>اعتماد</button>
                                    <button type="button" className="btn-danger btn-sm" onClick={() => updateLeaveStatus(l.id, 'REJECTED')}>رفض</button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  className="btn-ghost btn-icon"
                                  onClick={async () => { await api.delete(`/hr/leaves/${l.id}`); showToast('تم حذف الطلب'); loadAll(); }}
                                  title="حذف"
                                >
                                  <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                                </button>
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
          )}

          {/* TAB 6: PAYROLL & ADVANCES */}
          {tab === 'payroll' && (
            <HrPayrollTab
              month={month}
              setMonth={setMonth}
              employees={employees}
              financials={financials}
              payroll={payroll}
              onReload={loadAll}
            />
          )}
        </>
      )}

      {/* Employee Add/Edit Modal */}
      {empModalOpen && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.65)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 14 }}
          onClick={() => !savingEmp && setEmpModalOpen(false)}
        >
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 860, maxHeight: '92vh', overflowY: 'auto', padding: 22 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-4" style={{ paddingBottom: 12, borderBottom: '1px solid var(--border)' }}>
              <h2 style={{ margin: 0 }}>{editingEmpId ? 'تعديل ملف موظف' : 'إضافة موظف جديد'}</h2>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setEmpModalOpen(false)}><Icons.X size={18} /></button>
            </div>

            <form onSubmit={saveEmployee}>
              <div className="grid-3 mb-3">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الاسم الكامل <span className="required">*</span></label>
                  <input value={empForm.full_name} onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>كود الموظف (تلقائي إذا تُرك فارغاً)</label>
                  <input placeholder="EMP-101" value={empForm.employee_code} onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>رقم الموظف على جهاز البصمة (PIN)</label>
                  <input placeholder="مثال: 101" value={empForm.biometric_user_id} onChange={(e) => setEmpForm({ ...empForm, biometric_user_id: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>القسم</label>
                  <select value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}>
                    {HR_DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>المسمى الوظيفي</label>
                  <input value={empForm.job_title} onChange={(e) => setEmpForm({ ...empForm, job_title: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>رقم الهاتف</label>
                  <input value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الرقم القومي</label>
                  <input value={empForm.national_id} onChange={(e) => setEmpForm({ ...empForm, national_id: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>تاريخ التعيين</label>
                  <input type="date" value={empForm.hire_date} onChange={(e) => setEmpForm({ ...empForm, hire_date: e.target.value })} />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>الحالة الوظيفية</label>
                  <select value={empForm.employment_status} onChange={(e) => setEmpForm({ ...empForm, employment_status: e.target.value })}>
                    <option value="ACTIVE">على رأس العمل</option>
                    <option value="ON_LEAVE">في إجازة</option>
                    <option value="SUSPENDED">موقوف</option>
                    <option value="TERMINATED">منتهي الخدمة</option>
                  </select>
                </div>
              </div>

              <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
                <strong style={{ display: 'block', marginBottom: 10 }}>الوردية ومواعيد الحضور والانصراف</strong>
                <div className="grid-4">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الوردية</label>
                    <select
                      value={empForm.shift_type}
                      onChange={(e) => {
                        const preset = SHIFTS.find((s) => s.value === e.target.value);
                        setEmpForm({
                          ...empForm,
                          shift_type: e.target.value,
                          shift_start: preset?.start || empForm.shift_start,
                          shift_end: preset?.end || empForm.shift_end,
                        });
                      }}
                    >
                      {SHIFTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>بداية الوردية</label>
                    <input type="time" value={empForm.shift_start} onChange={(e) => setEmpForm({ ...empForm, shift_start: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>نهاية الوردية</label>
                    <input type="time" value={empForm.shift_end} onChange={(e) => setEmpForm({ ...empForm, shift_end: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>فترة السماح (دقيقة)</label>
                    <input type="number" value={empForm.grace_minutes} onChange={(e) => setEmpForm({ ...empForm, grace_minutes: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="card mb-3" style={{ background: 'var(--bg-subtle)', padding: 14 }}>
                <strong style={{ display: 'block', marginBottom: 10 }}>الراتب والبدلات ورصيد الإجازات</strong>
                <div className="grid-3">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الراتب الأساسي (ج)</label>
                    <input type="number" value={empForm.base_salary} onChange={(e) => setEmpForm({ ...empForm, base_salary: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>بدل سكن / انتقالات</label>
                    <input type="number" value={empForm.transport_allowance} onChange={(e) => setEmpForm({ ...empForm, transport_allowance: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>بدل وجبة / طبيعة عمل</label>
                    <input type="number" value={empForm.meal_allowance} onChange={(e) => setEmpForm({ ...empForm, meal_allowance: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>أجر ساعة الإضافي (0 = تلقائي 1.5×)</label>
                    <input type="number" value={empForm.overtime_hour_rate} onChange={(e) => setEmpForm({ ...empForm, overtime_hour_rate: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>رصيد الإجازات السنوية (يوم)</label>
                    <input type="number" value={empForm.annual_leave_balance} onChange={(e) => setEmpForm({ ...empForm, annual_leave_balance: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>هاتف الطوارئ</label>
                    <input value={empForm.emergency_contact_phone} onChange={(e) => setEmpForm({ ...empForm, emergency_contact_phone: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="flex-between">
                <button type="button" className="btn-secondary" onClick={() => setEmpModalOpen(false)}>إلغاء</button>
                <button type="submit" className="btn" disabled={savingEmp}>
                  <Icons.Save size={16} /><span>{savingEmp ? 'جاري الحفظ...' : editingEmpId ? 'حفظ التعديلات' : 'حفظ الموظف'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteEmpTarget)}
        title="حذف ملف موظف"
        itemLabel={deleteEmpTarget ? `${deleteEmpTarget.full_name} (${deleteEmpTarget.employee_code})` : ''}
        description="سيتم حذف ملف الموظف وسجلات حضوره وإجازاته ومسيرات رواتبه نهائياً."
        deleting={deletingEmp}
        onCancel={() => !deletingEmp && setDeleteEmpTarget(null)}
        onConfirm={async () => {
          if (!deleteEmpTarget) return;
          setDeletingEmp(true);
          try {
            await api.delete(`/hr/employees/${deleteEmpTarget.id}`);
            showToast(`تم حذف الموظف ${deleteEmpTarget.full_name}`);
            setDeleteEmpTarget(null);
            loadAll();
          } catch (err) {
            showToast(err.response?.data?.error || 'تعذر حذف الموظف', 'error');
          } finally {
            setDeletingEmp(false);
          }
        }}
      />
    </div>
  );
}
