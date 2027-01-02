import { Router } from 'express';
import { Order } from '../models/Order.js';
import { FilmSpec } from '../models/FilmSpec.js';
import { PrintLamSpec } from '../models/PrintLamSpec.js';
import { FinishingSpec } from '../models/FinishingSpec.js';
import { ProductionLog } from '../models/ProductionLog.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { autoEnrollOrderInProduction } from '../utils/productionEngine.js';
import {
  bagWeightGrams,
  reverseThicknessMicron,
  rollLengthMeters,
  resolveDensity,
} from '../utils/calculations.js';

const router = Router();
router.use(auth);

// GET /api/orders
router.get('/', async (req, res, next) => {
  try {
    const { year, line_type, status, search, order_condition, urgent, limit = 500, page = 1 } = req.query;
    const filter = {};
    if (year) filter.fiscal_year = Number(year);
    if (line_type) filter.line_type = line_type;
    if (status) filter.status = status;
    if (order_condition) filter.order_condition = order_condition;
    if (urgent === 'true') filter.is_urgent = true;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { product_name: rx },
        { order_code: rx },
        { customer_name_snapshot: rx },
        { client_po_number: rx },
      ];
    }

    const lim = Math.min(Number(limit) || 500, 1000);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * lim;

    const orders = await Order.find(filter)
      .populate('customer_id', 'trade_name legal_invoice_name')
      .sort({ fiscal_year: -1, order_date: -1, created_at: -1 })
      .skip(skip)
      .limit(lim);
    res.json(orders);
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/years — السنوات المتوفرة للأوامر النشطة والسنتر
router.get('/years', async (req, res, next) => {
  try {
    const { line_type } = req.query;
    const match = line_type ? { line_type } : {};
    const years = await Order.aggregate([
      { $match: match },
      { $group: { _id: '$fiscal_year', count: { $sum: 1 } } },
      { $sort: { _id: -1 } },
    ]);
    res.json(years.map((y) => ({ year: y._id, count: y.count })));
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/next-code?line_type=CENTER&year=2026
router.get('/next-code', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const line_type = req.query.line_type || 'CENTER';
    const existing = await Order.find({ fiscal_year: year, line_type }).select('order_code').lean();

    let maxNum = 0;
    for (const o of existing) {
      const m = String(o.order_code || '').match(/(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    const nextCode = line_type === 'CENTER' ? `A${maxNum + 1}` : String(maxNum + 1);
    res.json({ fiscal_year: year, line_type, next_code: nextCode });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/lookup/:code — بحث سريع بالرقم أو الكود في الأوامر والأرشيف (مثل VLOOKUP في الإكسل)
router.get('/lookup/:code', async (req, res, next) => {
  try {
    const raw = String(req.params.code || '').trim();
    const year = req.query.year ? Number(req.query.year) : null;
    if (!raw) return res.status(400).json({ error: 'code required' });

    const orderFilter = { order_code: new RegExp(`^${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') };
    if (year) orderFilter.fiscal_year = year;
    const order = await Order.findOne(orderFilter)
      .populate('customer_id', 'trade_name legal_invoice_name')
      .sort({ fiscal_year: -1 });

    if (order) {
      const [film_spec, print_lam_spec, finishing_spec] = await Promise.all([
        FilmSpec.findOne({ order_id: order._id }),
        PrintLamSpec.findOne({ order_id: order._id }),
        FinishingSpec.findOne({ order_id: order._id }),
      ]);
      return res.json({ source: 'ORDER', order, film_spec, print_lam_spec, finishing_spec });
    }

    const num = Number(raw);
    if (!isNaN(num) && num > 0) {
      const archFilter = { order_number: num };
      if (year) archFilter.fiscal_year = year;
      const archiveOrder = await ArchiveOrder.findOne(archFilter).sort({ fiscal_year: -1 });
      if (archiveOrder) {
        return res.json({ source: 'ARCHIVE', archive_order: archiveOrder });
      }
    }

    return res.status(404).json({ error: 'لم يتم العثور على أمر بهذا الرقم' });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id (مع كل المواصفات)
router.get('/:id', async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate('customer_id');
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const [film_spec, print_lam_spec, finishing_spec, production_logs] = await Promise.all([
      FilmSpec.findOne({ order_id: order._id }),
      PrintLamSpec.findOne({ order_id: order._id }),
      FinishingSpec.findOne({ order_id: order._id }),
      ProductionLog.find({ order_id: order._id }).sort({ shift_date: 1, created_at: 1 }),
    ]);
    res.json({ order, film_spec, print_lam_spec, finishing_spec, production_logs });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders (إنشاء مع مواصفات كاملة)
router.post('/', async (req, res, next) => {
  try {
    const { order, film_spec, print_lam_spec, finishing_spec } = req.body;
    if (!order) return res.status(400).json({ error: 'order object required' });

    const created = await Order.create({ ...order, prepared_by: req.user.id });

    let filmDoc = null;
    let printLamDoc = null;
    let finDoc = null;
    if (film_spec) filmDoc = await FilmSpec.create({ ...film_spec, order_id: created._id });
    if (print_lam_spec) printLamDoc = await PrintLamSpec.create({ ...print_lam_spec, order_id: created._id });
    if (finishing_spec) finDoc = await FinishingSpec.create({ ...finishing_spec, order_id: created._id });

    // إدراج الأوردر الجديد تلقائياً في مديول الإنتاج (بانتظار قرار التشغيل)
    await autoEnrollOrderInProduction(created, {
      filmSpec: filmDoc,
      printLamSpec: printLamDoc,
      finishingSpec: finDoc,
      userId: req.user.id,
    });

    await notifyAll({
      user: req.user,
      category: 'ORDER',
      action: 'CREATE',
      title: `إنشاء أمر ${created.line_type === 'CENTER' ? 'سنتر' : 'أستاك'} جديد #${created.order_code}`,
      message: `${created.product_name} — ${created.ordered_qty_kg} كجم`,
      target_path: `${created.line_type === 'CENTER' ? '/center' : '/orders'}/${created._id}`,
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PUT /api/orders/:id (تحديث كامل للأمر والمواصفات وصرف المخزن — متاح للمدير العام والإنتاج والجودة)
router.put('/:id', requireRole('FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER', 'QUALITY_MANAGER'), async (req, res, next) => {
  try {
    const { order, film_spec, print_lam_spec, finishing_spec } = req.body;
    const existing = await Order.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Order not found' });

    if (order) {
      Object.assign(existing, order);
      await existing.save();
    }
    if (film_spec) {
      await FilmSpec.findOneAndUpdate(
        { order_id: existing._id },
        { ...film_spec, order_id: existing._id },
        { upsert: true, new: true }
      );
    }
    if (print_lam_spec) {
      await PrintLamSpec.findOneAndUpdate(
        { order_id: existing._id },
        { ...print_lam_spec, order_id: existing._id },
        { upsert: true, new: true }
      );
    }
    if (finishing_spec) {
      await FinishingSpec.findOneAndUpdate(
        { order_id: existing._id },
        { ...finishing_spec, order_id: existing._id },
        { upsert: true, new: true }
      );
    }

    const updated = await Order.findById(existing._id).populate('customer_id');
    await notifyAll({
      user: req.user,
      category: 'ORDER',
      action: 'UPDATE',
      title: `تعديل أمر شغل #${existing.order_code}`,
      message: existing.product_name,
      target_path: `${existing.line_type === 'CENTER' ? '/center' : '/orders'}/${existing._id}`,
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id/status
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    const o = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!o) return res.status(404).json({ error: 'Order not found' });
    await notifyAll({
      user: req.user,
      category: 'ORDER',
      action: 'STATUS',
      title: `تغيير حالة الأمر #${o.order_code} إلى ${status}`,
      message: o.product_name,
      target_path: `${o.line_type === 'CENTER' ? '/center' : '/orders'}/${o._id}`,
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.json(o);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id/warehouse-issuance — تحديث جدول الخامات المنصرفة من المخزن للإنتاج
router.patch('/:id/warehouse-issuance', async (req, res, next) => {
  try {
    const { warehouse_issuance } = req.body;
    const o = await Order.findByIdAndUpdate(
      req.params.id,
      { warehouse_issuance: Array.isArray(warehouse_issuance) ? warehouse_issuance : [] },
      { new: true }
    );
    if (!o) return res.status(404).json({ error: 'Order not found' });
    await notifyAll({
      user: req.user,
      category: 'ORDER',
      action: 'UPDATE',
      title: `تحديث صرف خامات المخزن للأمر #${o.order_code}`,
      message: `${o.product_name} (${(warehouse_issuance || []).length} بند)`,
      target_path: `${o.line_type === 'CENTER' ? '/center' : '/orders'}/${o._id}`,
      allowed_roles: ['FACTORY_GM', 'WAREHOUSE_MANAGER', 'PRODUCTION_MANAGER'],
    });
    res.json(o);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/orders/:id
router.delete('/:id', requireRole('FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER'), async (req, res, next) => {
  try {
    const o = await Order.findByIdAndDelete(req.params.id);
    if (!o) return res.status(404).json({ error: 'Order not found' });
    await Promise.all([
      FilmSpec.deleteOne({ order_id: o._id }),
      PrintLamSpec.deleteOne({ order_id: o._id }),
      FinishingSpec.deleteOne({ order_id: o._id }),
      ProductionLog.deleteMany({ order_id: o._id }),
    ]);
    await notifyAll({
      user: req.user,
      category: 'ORDER',
      action: 'DELETE',
      title: `حذف أمر شغل #${o.order_code}`,
      message: o.product_name,
      target_path: o.line_type === 'CENTER' ? '/center' : '/orders',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders/calc/bag-weight
router.post('/calc/bag-weight', (req, res) => {
  try {
    const { width_cm, length_cm, thickness_micron, material_type, density: customDensity, layers } = req.body;
    const density = resolveDensity(material_type, customDensity);
    const grams = bagWeightGrams(
      Number(width_cm),
      Number(length_cm),
      Number(thickness_micron),
      density,
      Number(layers) || 2
    );
    res.json({ bag_weight_g: +grams.toFixed(3), density });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/orders/calc/thickness
router.post('/calc/thickness', (req, res) => {
  try {
    const { sample_weight_g, width_cm, length_cm, material_type, density: customDensity, layers } = req.body;
    const density = resolveDensity(material_type, customDensity);
    const micron = reverseThicknessMicron(
      Number(sample_weight_g),
      Number(width_cm),
      Number(length_cm),
      density,
      Number(layers) || 2
    );
    res.json({ thickness_micron: +micron.toFixed(2), density });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/orders/calc/roll-length
router.post('/calc/roll-length', (req, res) => {
  try {
    const { net_weight_kg, width_cm, width_mm, thickness_micron, material_type, density: customDensity } = req.body;
    const density = resolveDensity(material_type, customDensity);
    const wMm = Number(width_mm) || (Number(width_cm) ? Number(width_cm) * 10 : 0);
    const meters = rollLengthMeters(Number(net_weight_kg), wMm, Number(thickness_micron), density);
    res.json({ roll_length_m: +meters.toFixed(1), density });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
