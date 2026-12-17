import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import PageHeader from '../../components/PageHeader.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function PricingPage() {
  const [line, setLine] = useState('STACK');
  const [year, setYear] = useState('');
  const [search, setSearch] = useState('');
  const [invoiceType, setInvoiceType] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load(activeLine = line, activeYear = year, activeSearch = search, activeInv = invoiceType) {
    setLoading(true);
    try {
      const { data } = await api.get('/pricing', {
        params: {
          line: activeLine,
          year: activeYear || undefined,
          search: activeSearch.trim() || undefined,
          invoice_type: activeInv || undefined,
          limit: 120,
        },
      });
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(line, year, search, invoiceType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line]);

  return (
    <div>
      <PageHeader
        title="معرفة الأسعار (أستاك & سنتر)"
        subtitle="مطابق لشيتي (معرفة الأسعار أستاك) و(معرفة الأسعار سنتر): مقارنة أسعار الأوامر، عدد الألوان، ونوع الإذن"
        icon={<Icons.Dollar size={20} />}
      />

      {/* Line Tabs */}
      <div className="card mb-4" style={{ padding: '12px' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={() => setLine('STACK')}
            className={line === 'STACK' ? 'btn' : 'btn-secondary'}
          >
            <Icons.Orders size={16} />
            <span>معرفة الأسعار — أستاك (STACK)</span>
          </button>
          <button
            type="button"
            onClick={() => setLine('CENTER')}
            className={line === 'CENTER' ? 'btn' : 'btn-secondary'}
          >
            <Icons.Layers size={16} />
            <span>معرفة الأسعار — سنتر (CENTER)</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="grid-4" style={{ alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0, gridColumn: 'span 2' }}>
            <label>بحث برقم الأمر / العميل / الطلبية</label>
            <div className="input-with-icon">
              <span className="input-icon"><Icons.Search size={16} /></span>
              <input
                placeholder="مثال: 930 أو A121 أو أمريكانا..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load(line, year, search, invoiceType)}
              />
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>السنة</label>
            <input type="number" placeholder="الكل (مثال: 2026)" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>نوع الإذن</label>
            <select value={invoiceType} onChange={(e) => setInvoiceType(e.target.value)}>
              <option value="">— الكل —</option>
              <option value="فاتور">فاتورة</option>
              <option value="عاد">عادي</option>
              <option value="منطق">منطقة حرة</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button className="btn" onClick={() => load(line, year, search, invoiceType)}>
            <Icons.Filter size={15} /><span>تطبيق</span>
          </button>
          {(search || year || invoiceType) && (
            <button
              className="btn-secondary"
              onClick={() => {
                setSearch(''); setYear(''); setInvoiceType('');
                load(line, '', '', '');
              }}
            >
              <Icons.RotateCcw size={15} /><span>إعادة تعيين</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState icon={<Icons.Dollar size={28} />} title="لا توجد بيانات أسعار مطابقة" description="جرب تغيير الفلتر أو استورد شيتات السنة من مركز الاستيراد." />
      ) : (
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>م</th>
                <th>رقم أمر الشغل</th>
                <th>تاريخ الطلبية</th>
                <th>اسم العميل</th>
                <th>اسم الطلبية</th>
                <th>الكمية</th>
                <th>{line === 'CENTER' ? 'المقاس / الشكل' : 'نوع المنتج'}</th>
                <th>عدد الألوان</th>
                <th>نوع الإذن</th>
                <th>الأسعار</th>
                {line === 'CENTER' && <th>ثمن السريل</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={item.id + idx}>
                  <td className="tabular-nums text-muted">{idx + 1}</td>
                  <td className="tabular-nums">
                    {item.source === 'ORDER' ? (
                      <Link to={line === 'CENTER' ? `/center/${item.id}` : `/orders/${item.id}`}>
                        <strong style={{ color: 'var(--brand-700)' }}>#{item.order_code}</strong>
                      </Link>
                    ) : (
                      <Link to={`/archive/${item.fiscal_year}/${item.order_code}`}>
                        <strong style={{ color: 'var(--brand-700)' }}>#{item.order_code}</strong>
                      </Link>
                    )}
                    <div className="text-muted" style={{ fontSize: 11 }}>{item.fiscal_year}</div>
                  </td>
                  <td className="tabular-nums text-muted" style={{ fontSize: 12 }}>
                    {item.order_date ? new Date(item.order_date).toLocaleDateString('ar-EG') : '—'}
                  </td>
                  <td style={{ fontWeight: 600 }}>{item.customer_name}</td>
                  <td>{item.product_name}</td>
                  <td className="tabular-nums">
                    {item.ordered_qty_kg ? `${Number(item.ordered_qty_kg).toLocaleString('ar-EG')} كجم` : item.raw_qty_text || '—'}
                  </td>
                  <td><span className="badge badge-BRAND">{item.cut_or_material}</span></td>
                  <td className="tabular-nums">{item.colors_count}</td>
                  <td>{item.invoice_type}</td>
                  <td className="tabular-nums">
                    <span
                      style={{
                        display: 'inline-block', padding: '4px 10px', borderRadius: 8,
                        background: 'var(--success-soft)', color: 'var(--success)',
                        fontWeight: 800, fontSize: 13,
                      }}
                    >
                      {item.price}
                    </span>
                  </td>
                  {line === 'CENTER' && <td className="tabular-nums">{item.plate_cost}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
