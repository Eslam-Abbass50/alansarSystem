import { Router } from 'express';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { autoEnrollArchiveInProduction } from '../utils/productionEngine.js';

const router = Router();
router.use(auth);

// GET /api/archive — قائمة مع فلترة وترتيب
router.get('/', async (req, res, next) => {
  try {
    const {
      search,
      customer,
      material,
      year,
      sort = 'newest',
      page = 1,
      limit = 30,
    } = req.query;

    const filter = {};
    if (year) filter.fiscal_year = Number(year);

    if (search) {
      const rx = new RegExp(search.trim(), 'i');
      const numSearch = Number(search.trim());
      filter.$or = [
        { order_name: rx },
        { customer_name: rx },
        { correct_customer_name: rx },
        { 'cutting.cut_dimensions': rx },
        { 'cutting.product_shape': rx },
        { client_po_number: rx },
        ...(!isNaN(numSearch) && numSearch > 0 ? [{ order_number: numSearch }] : []),
      ];
    }
    if (customer) filter.customer_name = new RegExp(customer.trim(), 'i');
    if (material) filter['film.material_type'] = material;

    const sortMap = {
      newest: { order_date: -1, order_number: -1 },
      oldest: { order_date: 1, order_number: 1 },
      number_newest: { order_number: -1 },
      number_oldest: { order_number: 1 },
      quantity: { 'film.quantity_kg': -1 },
    };
    const sortBy = sortMap[sort] || sortMap.newest;

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      ArchiveOrder.find(filter).sort(sortBy).skip(skip).limit(Number(limit)),
      ArchiveOrder.countDocuments(filter),
    ]);

    res.json({ items, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/years — قائمة السنوات المتاحة
router.get('/years', async (req, res, next) => {
  try {
    const years = await ArchiveOrder.aggregate([
      { $group: { _id: '$fiscal_year', count: { $sum: 1 } } },
      { $sort: { _id: -1 } },
    ]);
    res.json(years.map((y) => ({ year: y._id, count: y.count })));
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/stats
router.get('/stats', async (req, res, next) => {
  try {
    const { year } = req.query;
    const filter = year ? { fiscal_year: Number(year) } : {};

    const total = await ArchiveOrder.countDocuments(filter);
    const byMaterial = await ArchiveOrder.aggregate([
      { $match: filter },
      { $group: { _id: '$film.material_type', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    const byYear = await ArchiveOrder.aggregate([
      { $group: { _id: '$fiscal_year', count: { $sum: 1 } } },
      { $sort: { _id: -1 } },
    ]);
    const topCustomers = await ArchiveOrder.aggregate([
      { $match: filter },
      { $group: { _id: '$customer_name', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);
    res.json({ total, byMaterial, byYear, topCustomers });
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/customers-list
router.get('/customers-list', async (req, res, next) => {
  try {
    const { year } = req.query;
    const match = { customer_name: { $ne: '' } };
    if (year) match.fiscal_year = Number(year);

    const customers = await ArchiveOrder.aggregate([
      { $match: match },
      { $group: { _id: '$customer_name', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 500 },
    ]);
    res.json(customers.map((c) => ({ name: c._id, order_count: c.count })));
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/next-number?year=2027
router.get('/next-number', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const last = await ArchiveOrder.findOne({ fiscal_year: year }).sort({ order_number: -1 });
    res.json({
      fiscal_year: year,
      next_order_number: last ? last.order_number + 1 : 1,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/by-customer/:customerName
router.get('/by-customer/:customerName', async (req, res, next) => {
  try {
    const { customerName } = req.params;
    const { search, year } = req.query;
    const filter = { customer_name: new RegExp(customerName.trim(), 'i') };
    if (year) filter.fiscal_year = Number(year);
    if (search) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { order_name: rx },
        { 'cutting.cut_dimensions': rx },
        { 'cutting.product_shape': rx },
        { 'film.material_type': rx },
      ];
    }
    const orders = await ArchiveOrder.find(filter)
      .sort({ fiscal_year: -1, order_number: -1 })
      .limit(200);
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// POST /api/archive/create — إنشاء أمر جديد برقم تلقائي داخل السنة
router.post('/create', async (req, res, next) => {
  try {
    const data = req.body;
    if (!data) return res.status(400).json({ error: 'بيانات الأمر مطلوبة' });

    const fiscalYear = Number(data.fiscal_year) || new Date().getFullYear();

    // احسب الرقم التالي داخل السنة
    const last = await ArchiveOrder.findOne({ fiscal_year: fiscalYear }).sort({ order_number: -1 });
    const nextNumber = last ? last.order_number + 1 : 1;

    const newOrder = await ArchiveOrder.create({
      ...data,
      fiscal_year: fiscalYear,
      order_number: nextNumber,
      source_file: 'MANUAL_NEW',
    });

    // إدراج أمر الأستاك/الأرشيف الجديد تلقائياً في مديول الإنتاج (بانتظار قرار التشغيل)
    await autoEnrollArchiveInProduction(newOrder, { userId: req.user.id });

    await notifyAll({
      user: req.user,
      category: 'ARCHIVE',
      action: 'CREATE',
      title: `إضافة أمر أرشيف جديد #${newOrder.order_number} (${fiscalYear})`,
      message: `${newOrder.customer_name || ''} — ${newOrder.order_name}`,
      target_path: `/archive/${fiscalYear}/${newOrder.order_number}`,
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });

    res.status(201).json(newOrder);
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/:year/:orderNumber — قراءة محددة
router.get('/:year/:orderNumber', async (req, res, next) => {
  try {
    const order = await ArchiveOrder.findOne({
      fiscal_year: Number(req.params.year),
      order_number: Number(req.params.orderNumber),
    });
    if (!order) return res.status(404).json({ error: 'Archive order not found' });
    res.json(order);
  } catch (err) {
    next(err);
  }
});

// PUT /api/archive/:year/:orderNumber — تعديل أمر أرشيف (متاح للمدير العام والإنتاج والجودة)
router.put('/:year/:orderNumber', requireRole('FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER', 'QUALITY_MANAGER'), async (req, res, next) => {
  try {
    const updated = await ArchiveOrder.findOneAndUpdate(
      {
        fiscal_year: Number(req.params.year),
        order_number: Number(req.params.orderNumber),
      },
      req.body,
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ error: 'Archive order not found' });
    await notifyAll({
      user: req.user,
      category: 'ARCHIVE',
      action: 'UPDATE',
      title: `تعديل أمر الأرشيف #${updated.order_number} (${updated.fiscal_year})`,
      message: updated.order_name,
      target_path: `/archive/${updated.fiscal_year}/${updated.order_number}`,
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/archive/:year/:orderNumber — حذف أمر أرشيف
router.delete('/:year/:orderNumber', requireRole('FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER'), async (req, res, next) => {
  try {
    const deleted = await ArchiveOrder.findOneAndDelete({
      fiscal_year: Number(req.params.year),
      order_number: Number(req.params.orderNumber),
    });
    if (!deleted) return res.status(404).json({ error: 'Archive order not found' });
    await notifyAll({
      user: req.user,
      category: 'ARCHIVE',
      action: 'DELETE',
      title: `حذف أمر الأرشيف #${deleted.order_number} (${deleted.fiscal_year})`,
      message: deleted.order_name,
      target_path: '/archive',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/archive/:orderNumber — للتوافق (يجيب أحدث سنة)
router.get('/:orderNumber', async (req, res, next) => {
  try {
    const order = await ArchiveOrder.findOne({
      order_number: Number(req.params.orderNumber),
    }).sort({ fiscal_year: -1 });
    if (!order) return res.status(404).json({ error: 'Archive order not found' });
    res.json(order);
  } catch (err) {
    next(err);
  }
});

// POST /api/archive/import
router.post('/import', async (req, res, next) => {
  try {
    const { items, fiscal_year } = req.body;
    if (!Array.isArray(items)) return res.status(400).json({ error: 'items must be array' });

    const defaultYear = Number(fiscal_year) || new Date().getFullYear();
    let inserted = 0;
    let skipped = 0;
    const errors = [];

    for (const item of items) {
      try {
        const year = Number(item.fiscal_year) || defaultYear;
        const exists = await ArchiveOrder.findOne({
          fiscal_year: year,
          order_number: item.order_number,
        });
        if (exists) {
          skipped++;
          continue;
        }
        await ArchiveOrder.create({ ...item, fiscal_year: year });
        inserted++;
      } catch (e) {
        errors.push({ order_number: item.order_number, error: e.message });
      }
    }
    res.json({ inserted, skipped, total: items.length, errors });
  } catch (err) {
    next(err);
  }
});

export default router;