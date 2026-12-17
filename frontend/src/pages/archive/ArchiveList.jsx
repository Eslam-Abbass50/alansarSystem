import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ConfirmDeleteModal from '../../components/ConfirmDeleteModal.jsx';
import { useToast } from '../../components/Motion.jsx';
import { Icons } from '../../components/Icons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { canManageOrders } from '../../utils/roles.js';

const MATERIALS = ['لو', 'هاي', 'هاي محبب', 'هيفي', 'شرنك', 'PET', 'BOPP', 'CPP'];

export default function ArchiveList() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const canManage = canManageOrders(user);
  const currentYear = new Date().getFullYear();

  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [years, setYears] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    customer: '',
    material: '',
    year: currentYear,
    sort: 'newest',
  });
  const [page, setPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const limit = 30;

  useEffect(() => {
    api
      .get('/archive/years')
      .then((r) => setYears(r.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!filters.year) return;
    api
      .get(`/archive/customers-list?year=${filters.year}`)
      .then((r) => setCustomers(r.data))
      .catch(() => {});
  }, [filters.year]);

  async function load(activeFilters = filters, activePage = page) {
    setLoading(true);
    try {
      const params = { page: activePage, limit, sort: activeFilters.sort };
      if (activeFilters.search) params.search = activeFilters.search;
      if (activeFilters.customer) params.customer = activeFilters.customer;
      if (activeFilters.material) params.material = activeFilters.material;
      if (activeFilters.year) params.year = activeFilters.year;
      const { data: res } = await api.get('/archive', { params });
      setData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filters.sort, filters.year]);

  function applyFilters() {
    setPage(1);
    load(filters, 1);
  }

  function resetFilters() {
    const next = {
      search: '',
      customer: '',
      material: '',
      year: filters.year,
      sort: 'newest',
    };
    setFilters(next);
    setPage(1);
    load(next, 1);
  }

  function copyOrder(orderNumber, fiscalYear) {
    navigate(`/archive/new/form?source=${orderNumber}&sourceYear=${fiscalYear || filters.year}`);
  }

  const totalPages = Math.ceil(data.total / limit);

  return (
    <div>
      <PageHeader
        title={`خط الأستاك (الأرشيف) — ${filters.year}`}
        subtitle={`${data.total.toLocaleString('ar-EG')} أمر في خط الأستاك لسنة ${filters.year}`}
        icon={<Icons.Archive size={20} />}
        actions={
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link to="/orders">
              <button className="btn-secondary">
                <Icons.Activity size={16} />
                <span>أوامر التشغيل النشطة</span>
              </button>
            </Link>
            {canManage && (
              <Link to="/archive/new">
                <button className="btn btn-lg">
                  <Icons.Plus size={17} />
                  <span>أمر أستاك جديد</span>
                </button>
              </Link>
            )}
          </div>
        }
      />

      {/* Fiscal Year Selector */}
      <div className="card mb-4" style={{ padding: '14px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            <Icons.Calendar size={16} style={{ color: 'var(--brand-600)' }} />
            <span>السنة المالية:</span>
          </span>
          {years.length === 0 ? (
            <span className="text-muted" style={{ fontSize: 13 }}>لا توجد سنوات مسجلة</span>
          ) : (
            years.map((y) => {
              const active = filters.year === y.year;
              return (
                <button
                  key={y.year}
                  onClick={() => {
                    setFilters({ ...filters, year: y.year, customer: '' });
                    setPage(1);
                  }}
                  className="tabular-nums"
                  style={{
                    background: active ? 'var(--brand-700)' : 'var(--bg-subtle)',
                    color: active ? '#ffffff' : 'var(--text-primary)',
                    border: active ? '1px solid var(--brand-700)' : '1px solid var(--border)',
                    padding: '6px 14px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 700,
                  }}
                >
                  {y.year}
                  <span style={{ opacity: 0.72, fontSize: 11.5 }}>({y.count})</span>
                </button>
              );
            })
          )}
          <span className="text-muted" style={{ fontSize: 12, marginRight: 'auto' }}>
            تُنشأ السنة الجديدة تلقائياً عند إضافة أول أمر بها
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-4">
        <div className="grid-3" style={{ marginBottom: 14 }}>
          <div className="form-group" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
            <label>بحث سريع (اسم العميل / الطلبية / المقاس / رقم الأمر)</label>
            <div className="input-with-icon">
              <span className="input-icon">
                <Icons.Search size={16} />
              </span>
              <input
                placeholder="مثال: الزهار أو 21*72 أو كيس..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>العميل</label>
            <select
              value={filters.customer}
              onChange={(e) => setFilters({ ...filters, customer: e.target.value })}
            >
              <option value="">— كل العملاء —</option>
              {customers.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.order_count})
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>نوع الخامة</label>
            <select
              value={filters.material}
              onChange={(e) => setFilters({ ...filters, material: e.target.value })}
            >
              <option value="">— الكل —</option>
              {MATERIALS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>ترتيب العرض</label>
            <select
              value={filters.sort}
              onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
            >
              <option value="newest">الأحدث (تاريخ)</option>
              <option value="oldest">الأقدم (تاريخ)</option>
              <option value="number_newest">الأحدث (رقم)</option>
              <option value="number_oldest">الأقدم (رقم)</option>
              <option value="quantity">الأكبر كمية</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={applyFilters}>
            <Icons.Filter size={15} />
            <span>تطبيق الفلتر</span>
          </button>
          <button className="btn-secondary" onClick={resetFilters}>
            <Icons.RotateCcw size={15} />
            <span>إعادة تعيين</span>
          </button>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <Loading />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<Icons.Archive size={28} />}
          title={`لا توجد أوامر أستاك في سنة ${filters.year}`}
          description="لم يتم العثور على أوامر في خط الأستاك مطابقة لخيارات البحث الحالية."
          action={
            canManage ? (
              <Link to="/archive/new">
                <button className="btn">
                  <Icons.Plus size={16} />
                  <span>إضافة أمر أستاك جديد</span>
                </button>
              </Link>
            ) : null
          }
        />
      ) : (
        <>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>رقم الأمر</th>
                  <th>العميل</th>
                  <th>الطلبية</th>
                  <th>المقاس</th>
                  <th>النوع</th>
                  <th>الكمية</th>
                  <th>التاريخ</th>
                  <th style={{ width: canManage ? 240 : 120 }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
                  <tr key={o.id}>
                    <td className="tabular-nums">
                      <strong style={{ color: 'var(--brand-700)' }}>#{o.order_number}</strong>
                      <div className="text-muted" style={{ fontSize: 11 }}>
                        {o.fiscal_year}
                      </div>
                    </td>
                    <td
                      style={{
                        maxWidth: 190,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        fontWeight: 600,
                      }}
                      title={o.customer_name || ''}
                    >
                      {o.customer_name || '—'}
                    </td>
                    <td>{o.order_name}</td>
                    <td className="text-muted tabular-nums" style={{ fontSize: 12.5 }}>
                      {o.cutting?.cut_dimensions || o.cutting?.product_shape || '—'}
                    </td>
                    <td>
                      <span className="badge badge-BRAND">{o.film?.material_type || '—'}</span>
                    </td>
                    <td className="tabular-nums" style={{ fontWeight: 600 }}>
                      {o.film?.quantity_kg
                        ? `${Number(o.film.quantity_kg).toLocaleString('ar-EG')} كجم`
                        : o.film?.raw_quantity || '—'}
                    </td>
                    <td className="tabular-nums text-secondary" style={{ fontSize: 12.5 }}>
                      {o.order_date
                        ? new Date(o.order_date).toLocaleDateString('ar-EG', {
                            year: 'numeric',
                            month: '2-digit',
                            day: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link to={`/archive/${o.fiscal_year}/${o.order_number}`}>
                          <button className="btn-secondary btn-icon" title="عرض التفاصيل" aria-label="عرض التفاصيل">
                            <Icons.Eye size={15} />
                          </button>
                        </Link>
                        <Link to={`/archive/${o.fiscal_year}/${o.order_number}/print`}>
                          <button className="btn-secondary btn-icon" title="طباعة البطاقة" aria-label="طباعة البطاقة">
                            <Icons.Printer size={15} />
                          </button>
                        </Link>
                        {canManage && (
                          <>
                            <button
                              className="btn-secondary btn-icon"
                              onClick={() => navigate(`/archive/new/form?edit=${o.order_number}&editYear=${o.fiscal_year}`)}
                              title="تعديل أمر الأرشيف"
                              aria-label="تعديل أمر الأرشيف"
                            >
                              <Icons.Edit size={15} />
                            </button>
                            <button
                              className="btn btn-sm"
                              onClick={() => copyOrder(o.order_number, o.fiscal_year)}
                              title="نسخ لأمر جديد"
                            >
                              <Icons.Copy size={14} />
                              <span>نسخ</span>
                            </button>
                            <button
                              className="btn-danger btn-icon"
                              onClick={() => setDeleteTarget(o)}
                              title="حذف من الأرشيف"
                              aria-label="حذف من الأرشيف"
                            >
                              <Icons.Trash size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex-center gap-2 mt-4">
              <button
                className="btn-secondary btn-sm"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <Icons.ChevronRight size={15} />
                <span>السابق</span>
              </button>
              <span className="text-muted tabular-nums" style={{ fontSize: 13, padding: '0 8px' }}>
                صفحة <strong>{page}</strong> من {totalPages} ({data.total.toLocaleString('ar-EG')} نتيجة)
              </span>
              <button
                className="btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>التالي</span>
                <Icons.ChevronLeft size={15} />
              </button>
            </div>
          )}
        </>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="حذف أمر من الأرشيف"
        itemLabel={deleteTarget ? `${deleteTarget.fiscal_year} / #${deleteTarget.order_number} — ${deleteTarget.order_name}` : ''}
        description="سيتم حذف أمر الأرشيف نهائياً من السجل التاريخي ولن يمكن التراجع عن ذلك."
        deleting={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await api.delete(`/archive/${deleteTarget.fiscal_year}/${deleteTarget.order_number}`);
            showToast(`تم حذف أمر الأرشيف #${deleteTarget.order_number}`);
            setDeleteTarget(null);
            load(filters, page);
          } catch (e) {
            showToast(e.response?.data?.error || 'تعذر حذف أمر الأرشيف', 'error');
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
