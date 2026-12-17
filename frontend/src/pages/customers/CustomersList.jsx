import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function CustomersList() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [tab, setTab] = useState('verified'); // 'verified' | 'archive' | 'ledgers'

  // Archive customers state
  const [customers, setCustomers] = useState([]);
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCustomer, setActiveCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Verified customers (أسم العميل الصحيح)
  const [verifiedList, setVerifiedList] = useState([]);
  const [verifiedForm, setVerifiedForm] = useState({
    reference_code: '', trade_name: '', legal_invoice_name: '', address: '', sales_rep_name: '', technical_notes: '', deducts_core_by_default: false,
  });

  // Customer Ledgers (Sheet2 — سجل طلبيات وسحب العملاء)
  const [ledgers, setLedgers] = useState([]);
  const [activeLedger, setActiveLedger] = useState(null);
  const [newLedgerTitle, setNewLedgerTitle] = useState({ customer_name: '', branch_location: '', title: '' });
  const [newEntry, setNewEntry] = useState({
    material_type: '', width: '', length: '', withdrawn_qty_kg: '', shift_number: '', entry_date: new Date().toISOString().slice(0, 10), recipe: '',
  });

  useEffect(() => {
    api.get('/archive/years').then((r) => setYears(r.data || [])).catch(() => {});
    loadVerified();
    loadLedgers();
  }, []);

  async function loadVerified() {
    try {
      const { data } = await api.get('/customers');
      setVerifiedList(data || []);
    } catch { /* ignore */ }
  }

  async function loadLedgers() {
    try {
      const { data } = await api.get('/customers/ledgers/list');
      setLedgers(data || []);
      if (data?.length && !activeLedger) setActiveLedger(data[0]);
    } catch { /* ignore */ }
  }

  useEffect(() => {
    setLoading(true);
    const url = selectedYear ? `/archive/customers-list?year=${selectedYear}` : '/archive/customers-list';
    api.get(url).then((r) => setCustomers(r.data || [])).catch(() => setCustomers([])).finally(() => setLoading(false));
  }, [selectedYear]);

  async function openCustomerOrders(name) {
    setActiveCustomer(name);
    setLoadingOrders(true);
    try {
      const { data } = await api.get(`/archive/by-customer/${encodeURIComponent(name)}`);
      setCustomerOrders(data || []);
    } catch {
      setCustomerOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  }

  async function addVerifiedCustomer(e) {
    e.preventDefault();
    await api.post('/customers', {
      ...verifiedForm,
      legal_invoice_name: verifiedForm.legal_invoice_name || verifiedForm.trade_name,
    });
    showToast('تمت إضافة العميل إلى دليل الأسماء الصحيحة');
    setVerifiedForm({ reference_code: '', trade_name: '', legal_invoice_name: '', address: '', sales_rep_name: '', technical_notes: '', deducts_core_by_default: false });
    loadVerified();
  }

  async function deleteVerified(id) {
    await api.delete(`/customers/${id}`);
    showToast('تم حذف العميل');
    loadVerified();
  }

  async function createLedger(e) {
    e.preventDefault();
    const { data } = await api.post('/customers/ledgers', newLedgerTitle);
    showToast('تم إنشاء سجل السحب');
    setNewLedgerTitle({ customer_name: '', branch_location: '', title: '' });
    await loadLedgers();
    setActiveLedger(data);
  }

  async function addLedgerEntry(e) {
    e.preventDefault();
    if (!activeLedger) return;
    const { data } = await api.post(`/customers/ledgers/${activeLedger.id}/entries`, {
      ...newEntry,
      withdrawn_qty_kg: Number(newEntry.withdrawn_qty_kg) || 0,
    });
    setActiveLedger(data);
    setLedgers((prev) => prev.map((l) => (l.id === data.id ? data : l)));
    setNewEntry({ material_type: '', width: '', length: '', withdrawn_qty_kg: '', shift_number: '', entry_date: new Date().toISOString().slice(0, 10), recipe: '' });
    showToast('تم تسجيل السحب في سجل العميل');
  }

  async function deleteLedgerEntry(entryId) {
    if (!activeLedger) return;
    const { data } = await api.delete(`/customers/ledgers/${activeLedger.id}/entries/${entryId}`);
    setActiveLedger(data);
    setLedgers((prev) => prev.map((l) => (l.id === data.id ? data : l)));
  }

  const filteredArchive = customers.filter((c) => !search.trim() || c.name?.toLowerCase().includes(search.toLowerCase()));
  const filteredVerified = verifiedList.filter((c) => !search.trim() || c.trade_name?.toLowerCase().includes(search.toLowerCase()) || c.reference_code?.includes(search));

  return (
    <div>
      <PageHeader
        title="العملاء وسجلات السحب والملاحظات الفنية"
        subtitle="دليل أسم العميل الصحيح، عملاء الأرشيف السنوي، وسجل طلبيات وسحب العملاء (مثل دهيدرو فودز)"
        icon={<Icons.Users size={20} />}
        actions={
          <Link to="/archive/new">
            <button className="btn"><Icons.Plus size={16} /><span>أمر أرشيف جديد</span></button>
          </Link>
        }
      />

      {/* Tabs */}
      <div className="card mb-4" style={{ padding: 12 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setTab('verified')} className={tab === 'verified' ? 'btn' : 'btn-secondary'}>
            <Icons.CheckCircle size={16} /><span>أسم العميل الصحيح ({verifiedList.length})</span>
          </button>
          <button type="button" onClick={() => setTab('archive')} className={tab === 'archive' ? 'btn' : 'btn-secondary'}>
            <Icons.Archive size={16} /><span>عملاء الأرشيف ({customers.length})</span>
          </button>
          <button type="button" onClick={() => setTab('ledgers')} className={tab === 'ledgers' ? 'btn' : 'btn-secondary'}>
            <Icons.Orders size={16} /><span>سجل طلبيات وسحب العملاء ({ledgers.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: Verified Customers */}
      {tab === 'verified' && (
        <>
          <div className="card mb-4">
            <h3 className="mb-3">إضافة عميل معتمد (أسم العميل الصحيح)</h3>
            <form onSubmit={addVerifiedCustomer}>
              <div className="grid-3 mb-3">
                <input placeholder="كود العميل (مثال: 3326)" value={verifiedForm.reference_code} onChange={(e) => setVerifiedForm({ ...verifiedForm, reference_code: e.target.value })} />
                <input placeholder="اسم العميل الصحيح *" value={verifiedForm.trade_name} onChange={(e) => setVerifiedForm({ ...verifiedForm, trade_name: e.target.value })} required />
                <input placeholder="الاسم القانوني للفاتورة" value={verifiedForm.legal_invoice_name} onChange={(e) => setVerifiedForm({ ...verifiedForm, legal_invoice_name: e.target.value })} />
                <input placeholder="العنوان" value={verifiedForm.address} onChange={(e) => setVerifiedForm({ ...verifiedForm, address: e.target.value })} />
                <input placeholder="المندوب" value={verifiedForm.sales_rep_name} onChange={(e) => setVerifiedForm({ ...verifiedForm, sales_rep_name: e.target.value })} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" style={{ width: 'auto' }} checked={verifiedForm.deducts_core_by_default} onChange={(e) => setVerifiedForm({ ...verifiedForm, deducts_core_by_default: e.target.checked })} />
                  <span>يخصم كور افتراضياً</span>
                </label>
                <input style={{ gridColumn: '1 / -1' }} placeholder="ملاحظات فنية / تبطين / نسب خلطات ثابتة للعميل..." value={verifiedForm.technical_notes} onChange={(e) => setVerifiedForm({ ...verifiedForm, technical_notes: e.target.value })} />
              </div>
              <button type="submit" className="btn"><Icons.Plus size={15} /><span>حفظ العميل المعتمد</span></button>
            </form>
          </div>

          <div className="card mb-4">
            <div className="input-with-icon">
              <span className="input-icon"><Icons.Search size={16} /></span>
              <input placeholder="ابحث بالاسم أو الكود..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>الكود</th><th>اسم العميل الصحيح</th><th>المندوب / العنوان</th><th>ملاحظات فنية ثابتة</th><th style={{ width: 60 }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredVerified.map((c) => (
                  <tr key={c.id}>
                    <td className="tabular-nums"><strong>{c.reference_code || '—'}</strong></td>
                    <td style={{ fontWeight: 700 }}>{c.trade_name}</td>
                    <td className="text-muted">{c.sales_rep_name || c.address || '—'}</td>
                    <td style={{ fontSize: 12.5, maxWidth: 380 }}>{c.technical_notes || '—'}</td>
                    <td>
                      <button className="btn-ghost btn-icon" onClick={() => deleteVerified(c.id)} title="حذف">
                        <Icons.Trash size={14} style={{ color: 'var(--danger)' }} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TAB 2: Archive Customers */}
      {tab === 'archive' && (
        <>
          <div className="card mb-4">
            {years.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                <span style={{ fontWeight: 700, fontSize: 13 }}>السنة:</span>
                <button type="button" onClick={() => setSelectedYear('')} style={{ background: selectedYear === '' ? 'var(--brand-700)' : 'var(--bg-subtle)', color: selectedYear === '' ? '#fff' : 'var(--text-primary)', border: '1px solid var(--border)', padding: '5px 13px', borderRadius: 999, fontSize: 12.5 }}>الكل</button>
                {years.map((y) => (
                  <button
                    key={y.year}
                    type="button"
                    onClick={() => setSelectedYear(String(y.year))}
                    style={{ background: String(selectedYear) === String(y.year) ? 'var(--brand-700)' : 'var(--bg-subtle)', color: String(selectedYear) === String(y.year) ? '#fff' : 'var(--text-primary)', border: '1px solid var(--border)', padding: '5px 13px', borderRadius: 999, fontSize: 12.5 }}
                  >
                    {y.year}
                  </button>
                ))}
              </div>
            )}
            <div className="input-with-icon">
              <span className="input-icon"><Icons.Search size={16} /></span>
              <input placeholder="ابحث باسم العميل في الأرشيف..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {loading ? (
            <Loading />
          ) : filteredArchive.length === 0 ? (
            <EmptyState icon={<Icons.Users size={28} />} title="لا يوجد عملاء" />
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr><th style={{ width: 70 }}>#</th><th>اسم العميل</th><th style={{ width: 150 }}>عدد الأوامر</th><th style={{ width: 220 }}>إجراءات</th></tr>
                </thead>
                <tbody>
                  {filteredArchive.map((c, idx) => (
                    <tr key={c.name}>
                      <td className="text-muted tabular-nums">{idx + 1}</td>
                      <td><strong>{c.name}</strong></td>
                      <td><span className="badge badge-BRAND tabular-nums">{c.order_count} أمر</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn-secondary btn-sm" onClick={() => openCustomerOrders(c.name)}><Icons.Eye size={14} /><span>الأوامر</span></button>
                          <button className="btn btn-sm" onClick={() => navigate(`/archive/new/form?customer=${encodeURIComponent(c.name)}`)}><Icons.Plus size={14} /><span>أمر جديد</span></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* TAB 3: Customer Ledgers (Sheet2) */}
      {tab === 'ledgers' && (
        <div className="grid-3">
          <div className="card">
            <h3 className="mb-3">سجلات السحب والطلبيات</h3>
            <form onSubmit={createLedger} className="mb-3" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input placeholder="اسم العميل (مثال: شركة دهيدرو فودز) *" value={newLedgerTitle.customer_name} onChange={(e) => setNewLedgerTitle({ ...newLedgerTitle, customer_name: e.target.value })} required />
              <input placeholder="الفرع / الموقع (مثال: بني سويف - 6 أكتوبر)" value={newLedgerTitle.branch_location} onChange={(e) => setNewLedgerTitle({ ...newLedgerTitle, branch_location: e.target.value })} />
              <button type="submit" className="btn btn-sm"><Icons.Plus size={14} /><span>إنشاء سجل عميل</span></button>
            </form>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ledgers.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setActiveLedger(l)}
                  style={{
                    justifyContent: 'space-between', padding: '10px 12px',
                    background: activeLedger?.id === l.id ? 'var(--brand-700)' : 'var(--bg-subtle)',
                    color: activeLedger?.id === l.id ? '#fff' : 'var(--text-primary)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span>{l.customer_name}</span>
                  <span style={{ fontSize: 11 }}>{l.entries?.length || 0} سحب</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ gridColumn: 'span 2' }}>
            {!activeLedger ? (
              <EmptyState title="اختر أو أنشئ سجل عميل" description="متابعة الكميات المسحوبة وتاريخ كل وردية والخلطة (مثل شيت سجل طلبيات دهيدرو فودز)." />
            ) : (
              <div>
                <h3 className="mb-1">{activeLedger.customer_name}</h3>
                <p className="text-muted mb-3" style={{ fontSize: 12.5 }}>{activeLedger.branch_location || 'سجل السحب والورديات'}</p>

                <form onSubmit={addLedgerEntry} className="grid-4 mb-3">
                  <input placeholder="النوع" value={newEntry.material_type} onChange={(e) => setNewEntry({ ...newEntry, material_type: e.target.value })} />
                  <input placeholder="العرض" value={newEntry.width} onChange={(e) => setNewEntry({ ...newEntry, width: e.target.value })} />
                  <input placeholder="الطول" value={newEntry.length} onChange={(e) => setNewEntry({ ...newEntry, length: e.target.value })} />
                  <input type="number" step="0.01" placeholder="الكمية المسحوبة *" value={newEntry.withdrawn_qty_kg} onChange={(e) => setNewEntry({ ...newEntry, withdrawn_qty_kg: e.target.value })} required />
                  <input placeholder="رقم الوردية" value={newEntry.shift_number} onChange={(e) => setNewEntry({ ...newEntry, shift_number: e.target.value })} />
                  <input type="date" value={newEntry.entry_date} onChange={(e) => setNewEntry({ ...newEntry, entry_date: e.target.value })} />
                  <input placeholder="الخلطة" value={newEntry.recipe} onChange={(e) => setNewEntry({ ...newEntry, recipe: e.target.value })} />
                  <button type="submit" className="btn btn-sm"><Icons.Plus size={14} /><span>إضافة سحب</span></button>
                </form>

                <div className="table-container">
                  <table>
                    <thead>
                      <tr><th>م</th><th>النوع</th><th>العرض</th><th>الطول</th><th>الكمية المسحوبة</th><th>رقم الوردية</th><th>التاريخ</th><th>الخلطة</th><th></th></tr>
                    </thead>
                    <tbody>
                      {(activeLedger.entries || []).map((en, i) => (
                        <tr key={en._id || i}>
                          <td>{en.seq || i + 1}</td>
                          <td>{en.material_type || '—'}</td>
                          <td>{en.width || '—'}</td>
                          <td>{en.length || '—'}</td>
                          <td className="tabular-nums" style={{ fontWeight: 700 }}>{en.withdrawn_qty_kg} كجم</td>
                          <td>{en.shift_number || '—'}</td>
                          <td className="tabular-nums">{en.entry_date ? new Date(en.entry_date).toLocaleDateString('ar-EG') : '—'}</td>
                          <td>{en.recipe || '—'}</td>
                          <td>
                            <button className="btn-ghost btn-icon" onClick={() => deleteLedgerEntry(en._id)}><Icons.Trash size={14} style={{ color: 'var(--danger)' }} /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Archive Customer Orders Modal */}
      {activeCustomer && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20 }} onClick={() => setActiveCustomer(null)}>
          <div className="card modal-pop" style={{ width: '100%', maxWidth: 820, maxHeight: '85vh', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ padding: '16px 22px', borderBottom: '1px solid var(--border)' }}>
              <div><h3 style={{ margin: 0 }}>{activeCustomer}</h3><p className="text-muted" style={{ fontSize: 12.5 }}>{customerOrders.length} أمر</p></div>
              <button type="button" className="btn-ghost btn-icon" onClick={() => setActiveCustomer(null)}><Icons.X size={18} /></button>
            </div>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {loadingOrders ? <Loading /> : (
                <table style={{ minWidth: 560 }}>
                  <thead><tr><th>رقم الأمر</th><th>الطلبية</th><th>الخامة</th><th>الكمية</th><th>التاريخ</th><th></th></tr></thead>
                  <tbody>
                    {customerOrders.map((o) => (
                      <tr key={o.id}>
                        <td className="tabular-nums"><strong>#{o.order_number}</strong> <span className="text-muted">({o.fiscal_year})</span></td>
                        <td>{o.order_name}</td>
                        <td><span className="badge badge-BRAND">{o.film?.material_type || '—'}</span></td>
                        <td className="tabular-nums">{o.film?.quantity_kg || o.film?.raw_quantity || '—'}</td>
                        <td className="tabular-nums">{o.order_date ? new Date(o.order_date).toLocaleDateString('ar-EG') : '—'}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <Link to={`/archive/${o.fiscal_year}/${o.order_number}`}><button className="btn-secondary btn-icon"><Icons.Eye size={14} /></button></Link>
                            <button className="btn btn-sm" onClick={() => navigate(`/archive/new/form?source=${o.order_number}&sourceYear=${o.fiscal_year}`)}><Icons.Copy size={13} /><span>نسخ</span></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
