import { Router } from 'express';
import { Order } from '../models/Order.js';
import { Customer } from '../models/Customer.js';
import { ProductionLog } from '../models/ProductionLog.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { FilmPlan } from '../models/FilmPlan.js';
import { WasteRecord } from '../models/WasteRecord.js';
import { auth } from '../middleware/auth.js';

const router = Router();
router.use(auth);

// GET /api/reports/dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();

    const [
      statsAgg,
      allStatsAgg,
      byLine,
      recent,
      urgentOrders,
      stageStats,
      archiveTotal,
      filmPlanQueued,
      wasteAgg,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { fiscal_year: year } },
        {
          $group: {
            _id: null,
            total_orders: { $sum: 1 },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
            in_progress: { $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] } },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
            hold: { $sum: { $cond: [{ $eq: ['$status', 'HOLD'] }, 1, 0] } },
            total_kg: { $sum: '$ordered_qty_kg' },
          },
        },
      ]),
      Order.aggregate([
        {
          $group: {
            _id: '$line_type',
            count: { $sum: 1 },
            total_kg: { $sum: '$ordered_qty_kg' },
          },
        },
      ]),
      Order.aggregate([
        { $match: { fiscal_year: year } },
        { $group: { _id: '$line_type', cnt: { $sum: 1 }, kg: { $sum: '$ordered_qty_kg' } } },
      ]),
      Order.find({ fiscal_year: year })
        .populate('customer_id', 'trade_name')
        .sort({ created_at: -1 })
        .limit(10),
      Order.find({ is_urgent: true, status: { $in: ['PENDING', 'IN_PROGRESS'] } })
        .populate('customer_id', 'trade_name')
        .sort({ order_date: -1 })
        .limit(6),
      ProductionLog.aggregate([
        {
          $group: {
            _id: '$stage',
            good: { $sum: '$net_good_weight_kg' },
            waste: { $sum: '$waste_weight_kg' },
            logs: { $sum: 1 },
          },
        },
      ]),
      ArchiveOrder.countDocuments(),
      FilmPlan.countDocuments({ status: { $in: ['QUEUED', 'RUNNING'] } }),
      WasteRecord.aggregate([
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            total_waste: { $sum: '$total_waste_kg' },
            total_actual: { $sum: '$actual_production_kg' },
          },
        },
      ]),
    ]);

    res.json({
      year,
      stats: statsAgg[0] || { total_orders: 0, pending: 0, in_progress: 0, completed: 0, hold: 0, total_kg: 0 },
      by_line_all: allStatsAgg,
      by_line: byLine,
      recent_orders: recent,
      urgent_orders: urgentOrders,
      stage_stats: stageStats,
      archive_total: archiveTotal,
      film_plan_active: filmPlanQueued,
      waste_summary: wasteAgg[0] || { count: 0, total_waste: 0, total_actual: 0 },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/customers
router.get('/customers', async (req, res, next) => {
  try {
    const customers = await Customer.find().sort({ trade_name: 1 });
    res.json(customers);
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/waste/:year
router.get('/waste/:year', async (req, res, next) => {
  try {
    const year = Number(req.params.year);
    const start = new Date(`${year}-01-01`);
    const end = new Date(`${year + 1}-01-01`);

    const result = await ProductionLog.aggregate([
      { $match: { shift_date: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: '$stage',
          total_waste: { $sum: '$waste_weight_kg' },
          total_good: { $sum: '$net_good_weight_kg' },
        },
      },
    ]);
    res.json({ year, by_stage: result });
  } catch (err) {
    next(err);
  }
});

export default router;
