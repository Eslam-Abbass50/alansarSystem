import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import Loading from '../../components/Loading.jsx';
import { getRoleLabel, ROLE_META } from '../../utils/roles.js';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const ASSIGNABLE_ROLES = [
  { value: 'FACTORY_GM', label: 'مدير عام المصنع (صلاحيات كاملة + وضع خلطات الفيلم)' },
  { value: 'PRODUCTION_MANAGER', label: 'مدير الإنتاج (خطة الفيلم + اختيار الخلطات + الأقسام)' },
  { value: 'QUALITY_MANAGER', label: 'مدير الجودة (الجودة + الهالك + حاسبة العينة)' },
  { value: 'WAREHOUSE_MANAGER', label: 'مدير المخزن (صرف الخامات + استلام المنتج النهائي)' },
  { value: 'HR_MANAGER', label: 'مسؤول الموارد البشرية (الموظفين + البصمة + الإجازات + الرواتب)' },
  { value: 'STAGE_SUPERVISOR', label: 'مسؤول المرحلة (تسجيل إنتاج وهالك وتسليم المرحلة)' },
  { value: 'SHIFT_SUPERVISOR', label: 'مسؤول الوردية (تسجيل إنتاج وهالك الوردية)' },
  { value: 'IT_MANAGER', label: 'مسؤول IT والصيانة (الأصول + الأعطال + الصيانة + النسخ الاحتياطي)' },
];

export default function UsersManagementPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ username: '', password: '', full_name: '', role: 'PRODUCTION_MANAGER' });
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const { data } = await api.get('/users');
      setUsers(data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createUser(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/users', form);
      showToast('تم إنشاء حساب المدير بنجاح');
      setForm({ username: '', password: '', full_name: '', role: 'PRODUCTION_MANAGER' });
      load();
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(id, role) {
    await api.patch(`/users/${id}`, { role });
    showToast('تم تحديث الصلاحية');
    load();
  }

  async function toggleActive(u) {
    await api.patch(`/users/${u.id}`, { is_active: !u.is_active });
    showToast(u.is_active ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب');
    load();
  }

  async function removeUser(id) {
    try {
      await api.delete(`/users/${id}`);
      showToast('تم حذف الحساب');
      load();
    } catch (err) {
      showToast(err.response?.data?.error || err.message, 'error');
    }
  }

  return (
    <div>
      <PageHeader
        title="إدارة حسابات المدراء والصلاحيات"
        subtitle="إنشاء وتخصيص حسابات: مدير عام المصنع، مدير الإنتاج، مدير الجودة، ومدير المخزن"
        icon={<Icons.Users size={20} />}
      />

      {/* Role Legend Cards */}
      <div className="grid-4 mb-4 stagger-grid">
        {['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER', 'HR_MANAGER', 'IT_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR'].map((rk) => {
          const meta = ROLE_META[rk];
          return (
            <div key={rk} className="card" style={{ borderTop: `4px solid ${meta.badgeColor}` }}>
              <div style={{ fontWeight: 800, fontSize: 14.5, color: meta.badgeColor, marginBottom: 4 }}>{meta.label}</div>
              <div className="text-muted" style={{ fontSize: 12 }}>{meta.description}</div>
            </div>
          );
        })}
      </div>

      {/* Create User Form */}
      <div className="card mb-4">
        <h3 className="mb-3">إضافة حساب مدير جديد</h3>
        <form onSubmit={createUser} className="grid-4" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الاسم الكامل *</label>
            <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="مثال: م. أحمد - مدير الإنتاج" required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>اسم المستخدم (إنجليزي) *</label>
            <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="prod_manager" dir="ltr" required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>كلمة المرور *</label>
            <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" required />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>الدور / الصلاحية *</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ASSIGNABLE_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={saving}><Icons.Plus size={16} /><span>{saving ? 'جاري الإنشاء...' : 'إنشاء الحساب'}</span></button>
          </div>
        </form>
      </div>

      {loading ? (
        <Loading />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>الاسم الكامل</th><th>اسم المستخدم</th><th>الدور الوظيفي</th><th>الحالة</th><th>تغيير الصلاحية</th><th style={{ width: 120 }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 700 }}>{u.full_name || '—'}</td>
                  <td className="tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>@{u.username}</td>
                  <td><span className="badge badge-BRAND">{getRoleLabel(u.role)}</span></td>
                  <td>
                    <span className={`badge ${u.is_active ? 'badge-COMPLETED' : 'badge-HOLD'}`}>
                      <span className="badge-dot" />
                      {u.is_active ? 'نشط' : 'موقوف'}
                    </span>
                  </td>
                  <td>
                    <select value={u.role === 'ADMIN' ? 'FACTORY_GM' : u.role} onChange={(e) => changeRole(u.id, e.target.value)} style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}>
                      {ASSIGNABLE_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label.split(' (')[0]}</option>)}
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn-secondary btn-sm" onClick={() => toggleActive(u)}>{u.is_active ? 'إيقاف' : 'تفعيل'}</button>
                      <button className="btn-ghost btn-icon" onClick={() => removeUser(u.id)} title="حذف"><Icons.Trash size={14} style={{ color: 'var(--danger)' }} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
