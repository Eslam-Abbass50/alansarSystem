import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function SelectSourceOrder() {
  const navigate = useNavigate();
  const [step, setStep] = useState('select-customer');
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [customerOrders, setCustomerOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');

  useEffect(() => {
    api
      .get('/archive/customers-list')
      .then((r) => setCustomers(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function selectCustomer(name) {
    setSelectedCustomer(name);
    setStep('select-order');
    setLoadingOrders(true);
    setOrderSearch('');
    try {
      const res = await api.get(`/archive/by-customer/${encodeURIComponent(name)}`);
      setCustomerOrders(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOrders(false);
    }
  }

  async function searchInCustomerOrders(query) {
    setOrderSearch(query);
    if (!query.trim()) {
      const res = await api.get(`/archive/by-customer/${encodeURIComponent(selectedCustomer)}`);
      setCustomerOrders(res.data);
      return;
    }
    const res = await api.get(
      `/archive/by-customer/${encodeURIComponent(selectedCustomer)}?search=${encodeURIComponent(query)}`
    );
    setCustomerOrders(res.data);
  }

  function copyOrder(orderNumber) {
    navigate(`/archive/new/form?source=${orderNumber}`);
  }

  if (loading) return <Loading />;

  const filteredCustomers = customers.filter((c) =>
    c.name.toLowerCase().includes(customerSearch.toLowerCase())
  );

  return (
    <div>
      <PageHeader
        title="أمر أستاك جديد"
        subtitle={
          step === 'select-customer'
            ? 'اختر العميل لاستعراض أوامره السابقة في خط الأستاك ونسخ مواصفاتها، أو ابدأ أمراً جديداً من الصفر'
            : `أوامر "${selectedCustomer}" السابقة — اختر أمراً لنسخه`
        }
        icon={<Icons.PlusCircle size={20} />}
        backTo="/archive"
        backLabel="العودة لخط الأستاك"
        actions={
          <>
            {step === 'select-order' && (
              <button className="btn-secondary" onClick={() => setStep('select-customer')}>
                <Icons.ArrowRight size={15} />
                <span>تغيير العميل</span>
              </button>
            )}
            <button className="btn-secondary" onClick={() => navigate('/archive')}>
              إلغاء
            </button>
          </>
        }
      />

      {/* Step 1: Select Customer */}
      {step === 'select-customer' && (
        <>
          <div className="card mb-4">
            <div className="flex-between" style={{ marginBottom: 14 }}>
              <label style={{ fontWeight: 700, fontSize: 13.5, margin: 0 }}>
                ابحث عن العميل
              </label>
              <button
                className="btn btn-sm"
                onClick={() => navigate('/archive/new/form')}
              >
                <Icons.Plus size={14} />
                <span>ابدأ من الصفر (بدون نسخ)</span>
              </button>
            </div>
            <div className="input-with-icon">
              <span className="input-icon">
                <Icons.Search size={16} />
              </span>
              <input
                placeholder="اكتب اسم العميل..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                autoFocus
              />
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              className="flex-between"
              style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.Users size={17} style={{ color: 'var(--brand-600)' }} />
                <strong>قائمة العملاء</strong>
              </div>
              <span className="badge badge-BRAND tabular-nums">{filteredCustomers.length}</span>
            </div>

            {filteredCustomers.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
                لا يوجد عملاء مطابقون للبحث
              </div>
            ) : (
              <div style={{ maxHeight: 500, overflowY: 'auto' }}>
                {filteredCustomers.map((c) => (
                  <div
                    key={c.name}
                    onClick={() => selectCustomer(c.name)}
                    style={{
                      padding: '13px 18px',
                      borderBottom: '1px solid var(--border)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'background-color 0.15s',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{c.name}</div>
                      <div className="text-muted tabular-nums" style={{ fontSize: 12 }}>
                        {c.order_count} أمر مسجل
                      </div>
                    </div>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: 'var(--brand-600)',
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      <span>اختيار</span>
                      <Icons.ChevronLeft size={16} />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Step 2: Select Order */}
      {step === 'select-order' && (
        <>
          <div
            className="card mb-4"
            style={{
              background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)',
              color: '#f1f5f9',
              border: '1px solid rgba(147, 197, 253, 0.2)',
            }}
          >
            <div style={{ fontSize: 12, color: '#bfdbfe', fontWeight: 600 }}>العميل المختار</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#ffffff', marginTop: 4 }}>
              {selectedCustomer}
            </div>
            <div className="tabular-nums" style={{ fontSize: 13, color: 'rgba(226, 232, 240, 0.85)', marginTop: 4 }}>
              {customerOrders.length} أمر سابق متاح للنسخ
            </div>
          </div>

          <div className="card mb-4">
            <label style={{ fontWeight: 700, marginBottom: 8, display: 'block' }}>
              ابحث في أوامر العميل
            </label>
            <div className="input-with-icon">
              <span className="input-icon">
                <Icons.Search size={16} />
              </span>
              <input
                placeholder="اسم الطلبية / المقاس / نوع الخامة..."
                value={orderSearch}
                onChange={(e) => searchInCustomerOrders(e.target.value)}
              />
            </div>
          </div>

          {loadingOrders ? (
            <Loading />
          ) : customerOrders.length === 0 ? (
            <EmptyState
              title="لا توجد أوامر مطابقة"
              description="جرب كلمات بحث أخرى أو ابدأ أمراً جديداً من الصفر."
            />
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>رقم الأمر</th>
                    <th>الطلبية</th>
                    <th>المقاس</th>
                    <th>النوع</th>
                    <th>الكمية</th>
                    <th>التاريخ</th>
                    <th style={{ width: 110 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {customerOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="tabular-nums">
                        <strong style={{ color: 'var(--brand-700)' }}>#{o.order_number}</strong>
                      </td>
                      <td style={{ fontWeight: 600 }}>{o.order_name}</td>
                      <td className="text-muted tabular-nums" style={{ fontSize: 12.5 }}>
                        {o.cutting?.cut_dimensions || o.cutting?.product_shape || '—'}
                      </td>
                      <td>
                        <span className="badge badge-BRAND">{o.film?.material_type || '—'}</span>
                      </td>
                      <td className="tabular-nums">
                        {o.film?.quantity_kg
                          ? `${o.film.quantity_kg} كجم`
                          : o.film?.raw_quantity || '—'}
                      </td>
                      <td className="text-muted tabular-nums" style={{ fontSize: 12.5 }}>
                        {o.order_date ? new Date(o.order_date).toLocaleDateString('ar-EG') : '—'}
                      </td>
                      <td style={{ textAlign: 'left' }}>
                        <button className="btn btn-sm" onClick={() => copyOrder(o.order_number)}>
                          <Icons.Copy size={14} />
                          <span>نسخ</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
