import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import StatCard from '../../components/StatCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

const ASSET_CATS = [
  { value: 'PC', label: 'كمبيوتر مكتبي' },
  { value: 'LAPTOP', label: 'لابتوب' },
  { value: 'PRINTER', label: 'طابعة / سكانر' },
  { value: 'NETWORK', label: 'راوتر / سويتش / شبكة' },
  { value: 'CCTV', label: 'كاميرات / DVR / NVR' },
  { value: 'BIOMETRIC', label: 'جهاز بصمة' },
  { value: 'SERVER', label: 'سيرفر' },
  { value: 'UPS', label: 'UPS / مزود طاقة' },
  { value: 'SCANNER', label: 'قارئ باركود' },
  { value: 'SOFTWARE', label: 'رخصة برمجيات' },
  { value: 'OTHER', label: 'أخرى' },
];

const PRIORITY_META = {
  LOW: { label: 'منخفضة', bg: 'var(--bg-subtle)', color: 'var(--text-muted)' },
  MEDIUM: { label: 'متوسطة', bg: 'var(--brand-50)', color: 'var(--brand-700)' },
  HIGH: { label: 'عالية', bg: 'var(--warning-soft)', color: 'var(--warning)' },
  CRITICAL: { label: 'حرجة / عاجلة', bg: 'var(--danger-soft)', color: 'var(--danger)' },
};

const FREQ_LABELS = {
  DAILY: 'يومياً',
  WEEKLY: 'أسبوعياً',
  MONTHLY: 'شهرياً',
  QUARTERLY: 'ربع سنوي',
  YEARLY: 'سنوياً',
};

export default function ItModulePage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('tickets'); // 'tickets' | 'assets' | 'maintenance' | 'backups'
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState({});
  const [health, setHealth] = useState(null);
  const [assets, setAssets] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [backups, setBackups] = useState([]);

  // Forms
  const [assetForm, setAssetForm] = useState({
    name: '', asset_tag: '', category: 'PC', brand_model: '', serial_number: '',
    ip_address: '', location: '', assigned_to: '', warranty_expiry: '', status: 'ACTIVE', notes: '',
  });
  const [ticketForm, setTicketForm] = useState({
    title: '', category: 'HARDWARE', priority: 'MEDIUM', department: '', description: '', assigned_to_name: '',
  });
  const [maintForm, setMaintForm] = useState({
    title: '', category: 'PREVENTIVE', frequency: 'MONTHLY', asset_name: '', location: '',
    next_due_date: new Date().toISOString().slice(0, 10), checklist_notes: '',
  });
  const [backupForm, setBackupForm] = useState({
    target_name: 'قاعدة بيانات نظام الأنصار ERP', backup_type: 'DATABASE', storage_location: 'Google Drive / External HDD',
    size_mb: '', status: 'SUCCESS', verified: true, notes: '',
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [ovRes, aRes, tRes, mRes, bRes, hRes] = await Promise.all([
        api.get('/it/overview'),
        api.get('/it/assets'),
        api.get('/it/tickets'),
        api.get('/it/maintenance'),
        api.get('/it/backups'),
        api.get('/health').catch(() => ({ data: null })),
      ]);
      setOverview(ovRes.data || {});
      setAssets(aRes.data || []);
      setTickets(tRes.data || []);
      setMaintenance(mRes.data || []);
      setBackups(bRes.data || []);
      setHealth(hRes.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر تحميل بيانات قسم IT', 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addAsset(e) {
    e.preventDefault();
    try {
      await api.post('/it/assets', assetForm);
      showToast('تم إضافة الأصل التقني بنجاح');
      setAssetForm({ name: '', asset_tag: '', category: 'PC', brand_model: '', serial_number: '', ip_address: '', location: '', assigned_to: '', warranty_expiry: '', status: 'ACTIVE', notes: '' });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ الأصل', 'error');
    }
  }

  async function addTicket(e) {
    e.preventDefault();
    try {
      await api.post('/it/tickets', ticketForm);
      showToast('تم فتح تذكرة الدعم الفني بنجاح');
      setTicketForm({ title: '', category: 'HARDWARE', priority: 'MEDIUM', department: '', description: '', assigned_to_name: '' });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر فتح التذكرة', 'error');
    }
  }

  async function addMaintenance(e) {
    e.preventDefault();
    try {
      await api.post('/it/maintenance', maintForm);
      showToast('تم جدولة مهمة الصيانة الدورية');
      setMaintForm({ title: '', category: 'PREVENTIVE', frequency: 'MONTHLY', asset_name: '', location: '', next_due_date: new Date().toISOString().slice(0, 10), checklist_notes: '' });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر حفظ المهمة', 'error');
    }
  }

  async function addBackup(e) {
    e.preventDefault();
    try {
      await api.post('/it/backups', { ...backupForm, size_mb: Number(backupForm.size_mb) || 0 });
      showToast('تم تسجيل النسخة الاحتياطية بنجاح');
      setBackupForm({ ...backupForm, size_mb: '', notes: '' });
      loadAll();
    } catch (err) {
      showToast(err.response?.data?.error || 'تعذر الحفظ', 'error');
    }
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader
        title="مديول تكنولوجيا المعلومات والصيانة — IT & Maintenance"
        subtitle="إدارة أجهزة وأصول الشبكة، تذاكر الدعم الفني والأعطال، الصيانة الدورية، النسخ الاحتياطي، ومراقبة حالة النظام"
        icon={<Icons.Monitor size={20} style={{ color: '#4f46e5' }} />}
        actions={
          <div
            className="badge"
            style={{
              background: health?.ok ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
              color: health?.ok ? '#059669' : '#dc2626',
              padding: '8px 14px',
              fontSize: 12.5,
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: health?.ok ? '#10b981' : '#ef4444' }} />
            <span>حالة السيرفر وقاعدة البيانات: {health?.ok ? 'متصل ويعمل بكفاءة' : 'جاري الفحص'}</span>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid-4 mb-4 stagger-grid">
        <StatCard label="إجمالي الأصول والأجهزة" value={overview.total_assets || 0} accent="brand" icon={<Icons.Server size={20} />} hint={`تحت الصيانة: ${overview.assets_in_maintenance || 0}`} />
        <StatCard label="تذاكر الأعطال المفتوحة" value={overview.open_tickets || 0} accent="danger" icon={<Icons.Wrench size={20} />} hint={`حرجة: ${overview.critical_tickets || 0} • محلولة: ${overview.resolved_tickets || 0}`} />
        <StatCard label="صيانة دورية مستحقة" value={overview.due_maintenance || 0} accent="warning" icon={<Icons.Clock size={20} />} />
        <StatCard label="النسخ الاحتياطية المسجلة" value={overview.backups_count || 0} accent="success" icon={<Icons.Database size={20} />} hint={overview.last_backup ? `آخر نسخة: ${overview.last_backup.backup_date}` : 'لم يُسجل بعد'} />
      </div>

      {/* Tabs */}
      <div className="card mb-4" style={{ padding: 10 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { key: 'tickets', label: `الدعم الفني والأعطال (${tickets.length})`, icon: Icons.Wrench },
            { key: 'assets', label: `أصول وأجهزة IT (${assets.length})`, icon: Icons.Monitor },
            { key: 'maintenance', label: `الصيانة الدورية (${maintenance.length})`, icon: Icons.Clock },
            { key: 'backups', label: `النسخ الاحتياطي والأمان (${backups.length})`, icon: Icons.Database },
          ].map((t) => {
            const IconCmp = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                className={tab === t.key ? 'btn btn-sm' : 'btn-secondary btn-sm'}
                onClick={() => setTab(t.key)}
                style={{ padding: '8px 14px' }}
              >
                <IconCmp size={15} /><span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading && assets.length === 0 && tickets.length === 0 ? (
        <Loading />
      ) : (
        <>
          {/* TAB 1: SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">فتح تذكرة دعم فني / بلاغ عطل صيانة</h3>
                <form onSubmit={addTicket} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>عنوان المشكلة / العطل *</label>
                    <input value={ticketForm.title} onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })} placeholder="مثال: تعطل طابعة قسم الطباعة أو انقطاع الشبكة" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>التصنيف</label>
                    <select value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}>
                      <option value="HARDWARE">هاردوير وأجهزة</option>
                      <option value="NETWORK">شبكة وإنترنت</option>
                      <option value="PRINTER">طابعات</option>
                      <option value="CCTV">كاميرات مراقبة</option>
                      <option value="BIOMETRIC">أجهزة البصمة</option>
                      <option value="SOFTWARE">برمجيات</option>
                      <option value="ERP_SYSTEM">نظام ERP</option>
                      <option value="ACCESS">صلاحيات وحسابات</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الأولوية</label>
                    <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
                      <option value="LOW">منخفضة</option>
                      <option value="MEDIUM">متوسطة</option>
                      <option value="HIGH">عالية</option>
                      <option value="CRITICAL">حرجة / عاجلة</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>القسم / الموقع</label>
                    <input value={ticketForm.department} onChange={(e) => setTicketForm({ ...ticketForm, department: e.target.value })} placeholder="مثال: مكتب الإدارة / الإنتاج" />
                  </div>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>وصف العطل</label>
                    <input value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} />
                  </div>
                  <button type="submit" className="btn"><Icons.Plus size={15} /><span>فتح البلاغ</span></button>
                </form>
              </div>

              {tickets.length === 0 ? (
                <EmptyState icon={<Icons.Wrench size={28} />} title="لا توجد بلاغات أعطال مفتوحة" description="جميع الأنظمة والأجهزة تعمل بشكل سليم." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr><th>رقم التذكرة</th><th>العنوان والقسم</th><th>الأولوية</th><th>المبلغ</th><th>الحالة</th><th style={{ width: 60 }}></th></tr>
                    </thead>
                    <tbody>
                      {tickets.map((tk) => {
                        const p = PRIORITY_META[tk.priority] || PRIORITY_META.MEDIUM;
                        return (
                          <tr key={tk.id}>
                            <td className="tabular-nums"><strong>#{tk.ticket_no}</strong></td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{tk.title}</div>
                              <div className="text-muted" style={{ fontSize: 11.5 }}>{tk.department || 'عام'} {tk.description ? `• ${tk.description}` : ''}</div>
                            </td>
                            <td><span className="badge" style={{ background: p.bg, color: p.color }}>{p.label}</span></td>
                            <td>{tk.reported_by_name || '—'}</td>
                            <td>
                              <select
                                value={tk.status}
                                onChange={async (e) => { await api.put(`/it/tickets/${tk.id}`, { status: e.target.value }); showToast('تم تحديث حالة البلاغ'); loadAll(); }}
                                style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                              >
                                <option value="OPEN">مفتوح</option>
                                <option value="IN_PROGRESS">جاري الإصلاح</option>
                                <option value="WAITING_PARTS">بانتظار قطع غيار</option>
                                <option value="RESOLVED">تم الحل</option>
                                <option value="CLOSED">مغلق</option>
                              </select>
                            </td>
                            <td>
                              <button type="button" className="btn-ghost btn-icon" onClick={async () => { await api.delete(`/it/tickets/${tk.id}`); showToast('تم الحذف'); loadAll(); }}>
                                <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                              </button>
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

          {/* TAB 2: IT ASSETS */}
          {tab === 'assets' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">تسجيل أصل / جهاز جديد (كمبيوتر، طابعة، كاميرا، راوتر، بصمة...)</h3>
                <form onSubmit={addAsset} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>اسم الجهاز *</label>
                    <input value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} placeholder="مثال: جهاز مدير الإنتاج" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>كود الأصل (تلقائي)</label>
                    <input value={assetForm.asset_tag} onChange={(e) => setAssetForm({ ...assetForm, asset_tag: e.target.value })} placeholder="IT-001" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>النوع</label>
                    <select value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}>
                      {ASSET_CATS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الموديل / الماركة</label>
                    <input value={assetForm.brand_model} onChange={(e) => setAssetForm({ ...assetForm, brand_model: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>عنوان الشبكة (IP)</label>
                    <input value={assetForm.ip_address} onChange={(e) => setAssetForm({ ...assetForm, ip_address: e.target.value })} placeholder="192.168.1.50" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الموقع / القسم</label>
                    <input value={assetForm.location} onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>المستخدم المسؤول</label>
                    <input value={assetForm.assigned_to} onChange={(e) => setAssetForm({ ...assetForm, assigned_to: e.target.value })} />
                  </div>
                  <button type="submit" className="btn"><Icons.Plus size={15} /><span>إضافة الجهاز</span></button>
                </form>
              </div>

              {assets.length === 0 ? (
                <EmptyState icon={<Icons.Monitor size={28} />} title="لا توجد أجهزة مسجلة في جرد IT" description="ابدأ بتسجيل أجهزة الكمبيوتر والطابعات والكاميرات وأجهزة الشبكة والبصمة." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr><th>الكود</th><th>الجهاز</th><th>النوع</th><th>IP</th><th>الموقع / المسؤول</th><th>الحالة</th><th style={{ width: 60 }}></th></tr>
                    </thead>
                    <tbody>
                      {assets.map((a) => (
                        <tr key={a.id}>
                          <td className="tabular-nums"><strong>{a.asset_tag}</strong></td>
                          <td><strong>{a.name}</strong><div className="text-muted" style={{ fontSize: 11.5 }}>{a.brand_model}</div></td>
                          <td>{ASSET_CATS.find((c) => c.value === a.category)?.label || a.category}</td>
                          <td className="tabular-nums" style={{ direction: 'ltr', textAlign: 'right' }}>{a.ip_address || '—'}</td>
                          <td>{a.location || '—'} {a.assigned_to ? `• ${a.assigned_to}` : ''}</td>
                          <td>
                            <select
                              value={a.status}
                              onChange={async (e) => { await api.put(`/it/assets/${a.id}`, { status: e.target.value }); showToast('تم تحديث الحالة'); loadAll(); }}
                              style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                            >
                              <option value="ACTIVE">يعمل بكفاءة</option>
                              <option value="IN_MAINTENANCE">تحت الصيانة</option>
                              <option value="SPARE">احتياطي</option>
                              <option value="RETIRED">خارج الخدمة</option>
                            </select>
                          </td>
                          <td>
                            <button type="button" className="btn-ghost btn-icon" onClick={async () => { await api.delete(`/it/assets/${a.id}`); showToast('تم الحذف'); loadAll(); }}>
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
          )}

          {/* TAB 3: PREVENTIVE MAINTENANCE */}
          {tab === 'maintenance' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">جدولة صيانة دورية / وقائية</h3>
                <form onSubmit={addMaintenance} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>اسم مهمة الصيانة *</label>
                    <input value={maintForm.title} onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })} placeholder="مثال: فحص كاميرات المراقبة ونسخ تسجيلات DVR" required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>التكرار</label>
                    <select value={maintForm.frequency} onChange={(e) => setMaintForm({ ...maintForm, frequency: e.target.value })}>
                      <option value="DAILY">يومياً</option>
                      <option value="WEEKLY">أسبوعياً</option>
                      <option value="MONTHLY">شهرياً</option>
                      <option value="QUARTERLY">ربع سنوي</option>
                      <option value="YEARLY">سنوياً</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>تاريخ الاستحقاق القادم</label>
                    <input type="date" value={maintForm.next_due_date} onChange={(e) => setMaintForm({ ...maintForm, next_due_date: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الجهاز / النظام</label>
                    <input value={maintForm.asset_name} onChange={(e) => setMaintForm({ ...maintForm, asset_name: e.target.value })} />
                  </div>
                  <div className="form-group col-span-2" style={{ marginBottom: 0 }}>
                    <label>خطوات الفحص / الملاحظات</label>
                    <input value={maintForm.checklist_notes} onChange={(e) => setMaintForm({ ...maintForm, checklist_notes: e.target.value })} />
                  </div>
                  <button type="submit" className="btn"><Icons.Plus size={15} /><span>جدولة المهمة</span></button>
                </form>
              </div>

              {maintenance.length === 0 ? (
                <EmptyState icon={<Icons.Clock size={28} />} title="لا توجد مهام صيانة دورية مجدولة" description="أضف خطط الصيانة الدورية للنسخ الاحتياطي، الكاميرات، الطابعات، البصمة والشبكة." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr><th>المهمة</th><th>التكرار</th><th>الموعد القادم</th><th>آخر تنفيذ</th><th style={{ width: 170 }}>إجراء</th></tr>
                    </thead>
                    <tbody>
                      {maintenance.map((m) => {
                        const isDue = m.next_due_date <= todayStr;
                        return (
                          <tr key={m.id}>
                            <td><strong>{m.title}</strong><div className="text-muted" style={{ fontSize: 11.5 }}>{m.asset_name} {m.checklist_notes ? `• ${m.checklist_notes}` : ''}</div></td>
                            <td>{FREQ_LABELS[m.frequency] || m.frequency}</td>
                            <td className="tabular-nums">
                              <span className={`badge ${isDue ? 'badge-HOLD' : 'badge-BRAND'}`}>{m.next_due_date}{isDue ? ' (مستحقة)' : ''}</span>
                            </td>
                            <td className="tabular-nums text-muted" style={{ fontSize: 12 }}>
                              {m.last_done_date ? `${m.last_done_date} (${m.last_done_by || ''})` : 'لم تنفذ بعد'}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn-success btn-sm"
                                  onClick={async () => { await api.patch(`/it/maintenance/${m.id}/complete`, {}); showToast('تم تسجيل التنفيذ وجدولة الموعد القادم'); loadAll(); }}
                                >
                                  <Icons.CheckCircle size={14} /><span>تم التنفيذ</span>
                                </button>
                                <button type="button" className="btn-ghost btn-icon" onClick={async () => { await api.delete(`/it/maintenance/${m.id}`); loadAll(); }}>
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

          {/* TAB 4: BACKUPS & SECURITY */}
          {tab === 'backups' && (
            <div>
              <div className="card mb-4">
                <h3 className="mb-3">تسجيل نسخة احتياطية (Backup Log)</h3>
                <form onSubmit={addBackup} className="grid-4" style={{ alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>النظام / البيانات *</label>
                    <input value={backupForm.target_name} onChange={(e) => setBackupForm({ ...backupForm, target_name: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>مكان التخزين</label>
                    <input value={backupForm.storage_location} onChange={(e) => setBackupForm({ ...backupForm, storage_location: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label>الحجم (MB)</label>
                    <input type="number" value={backupForm.size_mb} onChange={(e) => setBackupForm({ ...backupForm, size_mb: e.target.value })} />
                  </div>
                  <button type="submit" className="btn"><Icons.Save size={15} /><span>تسجيل النسخة</span></button>
                </form>
              </div>

              {backups.length === 0 ? (
                <EmptyState icon={<Icons.Database size={28} />} title="لا توجد سجلات نسخ احتياطي" description="وثّق كل نسخة احتياطية لقاعدة بيانات المصنع وملفات الأجهزة." />
              ) : (
                <div className="table-container">
                  <table>
                    <thead>
                      <tr><th>التاريخ</th><th>الهدف</th><th>مكان الحفظ</th><th>الحجم</th><th>المسؤول</th><th>الحالة</th><th style={{ width: 60 }}></th></tr>
                    </thead>
                    <tbody>
                      {backups.map((b) => (
                        <tr key={b.id}>
                          <td className="tabular-nums">{b.backup_date}</td>
                          <td style={{ fontWeight: 700 }}>{b.target_name}</td>
                          <td>{b.storage_location || '—'}</td>
                          <td className="tabular-nums">{b.size_mb || 0} MB</td>
                          <td>{b.performed_by_name || '—'}</td>
                          <td><span className={`badge ${b.status === 'SUCCESS' ? 'badge-COMPLETED' : 'badge-HOLD'}`}>{b.status === 'SUCCESS' ? 'ناجحة' : b.status}</span></td>
                          <td>
                            <button type="button" className="btn-ghost btn-icon" onClick={async () => { await api.delete(`/it/backups/${b.id}`); loadAll(); }}>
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
          )}
        </>
      )}
    </div>
  );
}
