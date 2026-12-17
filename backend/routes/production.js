import { Router } from 'express';
import { ProductionLog } from '../models/ProductionLog.js';
import { Order } from '../models/Order.js';
import { auth } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { netRollWeight, wastePercentage, orderVariance, varianceType } from '../utils/calculations.js';

const router = Router();
router.use(auth);

// GET /api/production — قائمة السجلات مع فلترة بالقسم والتاريخ ورقم الأمر (لشاشات الأقسام الستة)
router.get('/', async (req, res, next) => {
  try {
    const { stage, order_id, order_code_ref, search, limit = 150 } = req.query;
    const filter = {};
    if (stage) filter.stage = stage;
    if (order_id) filter.order_id = order_id;
    if (order_code_ref) filter.order_code_ref = new RegExp(order_code_ref.trim(), 'i');
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { order_code_ref: rx },
        { operator_name: rx },
        { machine_code: rx },
        { roll_or_lot_number: rx },
        { permit_number: rx },
      ];
    }

    const logs = await ProductionLog.find(filter)
      .populate('order_id', 'order_code product_name ordered_qty_kg line_type customer_name_snapshot')
      .sort({ shift_date: -1, created_at: -1 })
      .limit(Math.min(Number(limit) || 150, 500));

    res.json(logs);
  } catch (err) {
    next(err);
  }
});

// GET /api/production/stats-by-stage — ملخص الإنتاج والهالك لكل قسم
router.get('/stats-by-stage', async (req, res, next) => {
  try {
    const rows = await ProductionLog.aggregate([
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
          total_gross: { $sum: '$gross_weight_kg' },
          total_core: { $sum: '$core_weight_kg' },
          total_good: { $sum: '$net_good_weight_kg' },
          total_waste: { $sum: '$waste_weight_kg' },
        },
      },
    ]);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// POST /api/production
router.post('/', async (req, res, next) => {
  try {
    const body = { ...req.body };

    // احسب الصافي تلقائياً إن لم يُحسب أو كان هناك بكرات
    if (Array.isArray(body.rolls) && body.rolls.length > 0 && !body.gross_weight_kg) {
      let g = 0;
      let c = 0;
      body.rolls = body.rolls.map((r) => {
        const rg = Number(r.gross_kg) || 0;
        const rc = Number(r.core_kg) || 0;
        g += rg;
        c += rc;
        return { gross_kg: rg, core_kg: rc, net_kg: Math.max(0, +(rg - rc).toFixed(3)) };
      });
      body.gross_weight_kg = +g.toFixed(3);
      body.core_weight_kg = +c.toFixed(3);
    }

    const gross = Number(body.gross_weight_kg) || 0;
    const core = Number(body.core_weight_kg) || 0;
    if (body.net_good_weight_kg == null) {
      body.net_good_weight_kg = Math.max(0, netRollWeight(gross, core, 1));
    }

    const log = await ProductionLog.create(body);
    const stageMap = {
      FILM: 'قسم الفيلم', PRINT: 'قسم الطباعة', LAMINATION: 'قسم التبطين',
      SLITTER: 'قسم السليتر', CUTTING: 'قسم التقطيع', WAREHOUSE: 'قسم المخزن',
    };
    const allowedByStage = log.stage === 'WAREHOUSE'
      ? ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER']
      : ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'];
    await notifyAll({
      user: req.user,
      category: 'DEPARTMENT',
      action: 'CREATE',
      title: `تسجيل إنتاج في ${stageMap[log.stage] || log.stage}${log.order_code_ref ? ` (#${log.order_code_ref})` : ''}`,
      message: `صافي: ${log.net_good_weight_kg} كجم • هالك: ${log.waste_weight_kg} كجم`,
      target_path: '/departments',
      allowed_roles: allowedByStage,
    });
    res.status(201).json(log);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/production/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await ProductionLog.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Log not found' });
    await notifyAll({
      user: req.user,
      category: 'DEPARTMENT',
      action: 'DELETE',
      title: `حذف سجل إنتاج (${deleted.stage})`,
      message: deleted.order_code_ref ? `أمر #${deleted.order_code_ref}` : '',
      target_path: '/departments',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/production/order/:orderId
router.get('/order/:orderId', async (req, res, next) => {
  try {
    const logs = await ProductionLog.find({ order_id: req.params.orderId }).sort({ shift_date: 1 });
    res.json(logs);
  } catch (err) {
    next(err);
  }
});

// GET /api/production/summary/:orderId
router.get('/summary/:orderId', async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    const byStage = await ProductionLog.aggregate([
      { $match: { order_id: order._id } },
      {
        $group: {
          _id: '$stage',
          good: { $sum: '$net_good_weight_kg' },
          waste: { $sum: '$waste_weight_kg' },
          gross: { $sum: '$gross_weight_kg' },
        },
      },
    ]);

    const totalGood = byStage.reduce((s, r) => s + r.good, 0);
    const totalWaste = byStage.reduce((s, r) => s + r.waste, 0);
    const wp = wastePercentage(totalWaste, totalGood);
    const variance = orderVariance(totalGood, totalWaste, order.ordered_qty_kg);

    res.json({
      order_id: order._id,
      ordered_qty_kg: order.ordered_qty_kg,
      by_stage: byStage,
      total_good_kg: +totalGood.toFixed(2),
      total_waste_kg: +totalWaste.toFixed(2),
      waste_percentage: +wp.toFixed(2),
      variance_kg: +variance.toFixed(2),
      variance_type: varianceType(variance),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
