import { Router } from 'express';
import XLSX from 'xlsx';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { Order } from '../models/Order.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { FilmSpec } from '../models/FilmSpec.js';
import { PrintLamSpec } from '../models/PrintLamSpec.js';
import { FinishingSpec } from '../models/FinishingSpec.js';
import { ProductionOrderState, PROD_STAGES, JOB_TYPES, OUTPUT_TYPES } from '../models/ProductionOrderState.js';
import { ProductionShiftEntry } from '../models/ProductionShiftEntry.js';
import { StageHandover } from '../models/StageHandover.js';
import { wastePercentage } from '../utils/calculations.js';
import {
  autoEnrollArchiveInProduction,
  autoEnrollOrderInProduction,
  buildStagesArray,
  getDefaultDateRanges,
  inferStagesFromSpecs,
  JOB_TYPE_LABELS_AR,
  recalculateOrderState,
  round2,
  round3,
  SHIFT_LABELS_AR,
  STAGE_LABELS_AR,
  STATUS_LABELS_AR,
  toDateStr,
} from '../utils/productionEngine.js';

const router = Router();
router.use(auth);

const VIEW_ROLES = [
  'FACTORY_GM',
  'ADMIN',
  'PRODUCTION_MANAGER',
  'PLANNER',
  'QUALITY_MANAGER',
  'STAGE_SUPERVISOR',
  'SHIFT_SUPERVISOR',
  'WAREHOUSE_MANAGER',
];
const ENTRY_ROLES = [
  'FACTORY_GM',
  'ADMIN',
  'PRODUCTION_MANAGER',
  'PLANNER',
  'STAGE_SUPERVISOR',
  'SHIFT_SUPERVISOR',
];
const ADMIN_PROD_ROLES = ['FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER'];

function isAdminProd(role) {
  return ADMIN_PROD_ROLES.includes(role);
}

/**
 * Helper to aggregate entries by stage, shift, and day over a list of ProductionShiftEntry docs.
 */
function aggregateEntries(entries = []) {
  const byStage = {};
  for (const st of PROD_STAGES) {
    byStage[st] = { stage: st, label: STAGE_LABELS_AR[st], produced_kg: 0, waste_kg: 0, shift1: 0, shift2: 0, shift3: 0, count: 0 };
  }
  const byShift = {
    1: { shift: 1, label: SHIFT_LABELS_AR[1], produced_kg: 0, waste_kg: 0, count: 0 },
    2: { shift: 2, label: SHIFT_LABELS_AR[2], produced_kg: 0, waste_kg: 0, count: 0 },
    3: { shift: 3, label: SHIFT_LABELS_AR[3], produced_kg: 0, waste_kg: 0, count: 0 },
  };
  const byDate = {};

  let totalProduced = 0;
  let totalWaste = 0;

  for (const e of entries) {
    const p = Number(e.produced_qty_kg) || 0;
    const w = Number(e.waste_qty_kg) || 0;
    totalProduced += p;
    totalWaste += w;

    if (byStage[e.stage]) {
      byStage[e.stage].produced_kg = round2(byStage[e.stage].produced_kg + p);
      byStage[e.stage].waste_kg = round2(byStage[e.stage].waste_kg + w);
      byStage[e.stage].count += 1;
      if (e.shift_number === 1) byStage[e.stage].shift1 = round2(byStage[e.stage].shift1 + p);
      if (e.shift_number === 2) byStage[e.stage].shift2 = round2(byStage[e.stage].shift2 + p);
      if (e.shift_number === 3) byStage[e.stage].shift3 = round2(byStage[e.stage].shift3 + p);
    }

    if (byShift[e.shift_number]) {
      byShift[e.shift_number].produced_kg = round2(byShift[e.shift_number].produced_kg + p);
      byShift[e.shift_number].waste_kg = round2(byShift[e.shift_number].waste_kg + w);
      byShift[e.shift_number].count += 1;
    }

    const d = e.production_date;
    if (d) {
      if (!byDate[d]) {
        byDate[d] = { date: d, produced_kg: 0, waste_kg: 0, shift1: 0, shift2: 0, shift3: 0, count: 0 };
      }
      byDate[d].produced_kg = round2(byDate[d].produced_kg + p);
      byDate[d].waste_kg = round2(byDate[d].waste_kg + w);
      byDate[d].count += 1;
      if (e.shift_number === 1) byDate[d].shift1 = round2(byDate[d].shift1 + p);
      if (e.shift_number === 2) byDate[d].shift2 = round2(byDate[d].shift2 + p);
      if (e.shift_number === 3) byDate[d].shift3 = round2(byDate[d].shift3 + p);
    }
  }

  return {
    total_produced_kg: round2(totalProduced),
    total_waste_kg: round2(totalWaste),
    waste_percentage: round2(wastePercentage(totalWaste, totalProduced)),
    by_stage: Object.values(byStage),
    by_shift: Object.values(byShift),
    by_date: Object.values(byDate).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/**
 * Fill missing dates in a date range so charts always display contiguous days.
 */
function fillDailySeries(startStr, endStr, byDateArr = []) {
  const map = new Map(byDateArr.map((x) => [x.date, x]));
  const result = [];
  const start = new Date(`${startStr}T00:00:00`);
  const end = new Date(`${endStr}T00:00:00`);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = toDateStr(d);
    result.push(
      map.get(key) || { date: key, produced_kg: 0, waste_kg: 0, shift1: 0, shift2: 0, shift3: 0, count: 0 }
    );
  }
  return result;
}

// ============================================================
// 1. PRODUCTION MANAGEMENT DASHBOARD
// ============================================================
router.get('/dashboard', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const { todayStr, weekStartStr, weekEndStr } = getDefaultDateRanges(req.query.date);

    const [states, weekEntries, pendingHandovers] = await Promise.all([
      ProductionOrderState.find().sort({ created_at: -1 }).lean(),
      ProductionShiftEntry.find({
        production_date: { $gte: weekStartStr, $lte: weekEndStr },
      }).lean(),
      StageHandover.countDocuments({ status: 'PENDING' }),
    ]);

    const todayEntries = weekEntries.filter((e) => e.production_date === todayStr);
    const todayAgg = aggregateEntries(todayEntries);
    const weekAgg = aggregateEntries(weekEntries);
    const dailySeries = fillDailySeries(weekStartStr, weekEndStr, weekAgg.by_date);

    const totalOrderedKg = round2(states.reduce((s, o) => s + (Number(o.ordered_qty_kg) || 0), 0));
    const totalCompletedKg = round2(
      states
        .filter((o) => o.overall_status === 'COMPLETED')
        .reduce((s, o) => s + (Number(o.total_final_good_kg) || Number(o.ordered_qty_kg) || 0), 0)
    );
    const totalRemainingKg = round2(
      states
        .filter((o) => o.overall_status !== 'COMPLETED')
        .reduce((s, o) => s + (Number(o.remaining_final_kg) || 0), 0)
    );

    const statusCounts = {
      NOT_STARTED: states.filter((o) => o.overall_status === 'NOT_STARTED').length,
      IN_PROGRESS: states.filter((o) => o.overall_status === 'IN_PROGRESS').length,
      AWAITING_HANDOVER: states.filter((o) => o.overall_status === 'AWAITING_HANDOVER').length,
      COMPLETED: states.filter((o) => o.overall_status === 'COMPLETED').length,
    };

    const jobTypeBreakdown = JOB_TYPES.map((jt) => {
      const list = states.filter((o) => o.job_type === jt);
      return {
        job_type: jt,
        label: JOB_TYPE_LABELS_AR[jt],
        count: list.length,
        ordered_kg: round2(list.reduce((s, o) => s + (Number(o.ordered_qty_kg) || 0), 0)),
        completed_kg: round2(list.reduce((s, o) => s + (Number(o.total_final_good_kg) || 0), 0)),
      };
    });

    const pendingDecisionOrders = states.filter((o) => o.decision_status === 'PENDING_DECISION');

    res.json({
      date: todayStr,
      week_start: weekStartStr,
      week_end: weekEndStr,
      kpis: {
        total_orders: states.length,
        total_ordered_kg: totalOrderedKg,
        produced_today_kg: todayAgg.total_produced_kg,
        produced_week_kg: weekAgg.total_produced_kg,
        remaining_qty_kg: totalRemainingKg,
        completed_qty_kg: totalCompletedKg,
        waste_today_kg: todayAgg.total_waste_kg,
        waste_week_kg: weekAgg.total_waste_kg,
        waste_today_pct: todayAgg.waste_percentage,
        waste_week_pct: weekAgg.waste_percentage,
        in_progress_orders: statusCounts.IN_PROGRESS,
        not_started_orders: statusCounts.NOT_STARTED,
        awaiting_handover_orders: statusCounts.AWAITING_HANDOVER,
        completed_orders: statusCounts.COMPLETED,
        pending_handovers: pendingHandovers,
        pending_decision_count: pendingDecisionOrders.length,
        rolls_count: states.filter((o) => o.output_type === 'ROLLS').length,
        cut_bags_count: states.filter((o) => o.output_type === 'CUT_BAGS').length,
      },
      today: todayAgg,
      week: { ...weekAgg, by_date: dailySeries },
      job_types: jobTypeBreakdown,
      pending_decision_orders: pendingDecisionOrders.map((o) => ({ ...o, id: o._id.toString() })),
      all_orders: states.slice(0, 60).map((o) => ({ ...o, id: o._id.toString() })),
      recent_orders: states.slice(0, 12).map((o) => ({ ...o, id: o._id.toString() })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/prod-mgmt/sync-recent-orders — مزامنة الأوردرات الجديدة من السنتر والأستاك (بدون تكرار)
router.post('/sync-recent-orders', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.body?.limit) || 40, 150);
    const [recentOrders, recentArchives] = await Promise.all([
      Order.find().sort({ created_at: -1 }).limit(limit),
      ArchiveOrder.find().sort({ created_at: -1 }).limit(limit),
    ]);

    let added = 0;
    for (const o of recentOrders) {
      const exists = await ProductionOrderState.exists({ order_source: 'ORDER', order_ref_id: o._id });
      if (!exists) {
        const [filmSpec, printLamSpec, finishingSpec] = await Promise.all([
          FilmSpec.findOne({ order_id: o._id }).lean(),
          PrintLamSpec.findOne({ order_id: o._id }).lean(),
          FinishingSpec.findOne({ order_id: o._id }).lean(),
        ]);
        const created = await autoEnrollOrderInProduction(o, {
          filmSpec, printLamSpec, finishingSpec, userId: req.user.id,
        });
        if (created) added++;
      }
    }

    for (const a of recentArchives) {
      const exists = await ProductionOrderState.exists({ order_source: 'ARCHIVE', order_ref_id: a._id });
      if (!exists) {
        const created = await autoEnrollArchiveInProduction(a, { userId: req.user.id });
        if (created) added++;
      }
    }

    res.json({ ok: true, added, scanned: recentOrders.length + recentArchives.length });
  } catch (err) {
    next(err);
  }
});

// POST /api/prod-mgmt/orders/:stateId/decide — قرار التشغيل وتوجيه المسار للأوردر
router.post('/orders/:stateId/decide', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const state = await ProductionOrderState.findById(req.params.stateId);
    if (!state) return res.status(404).json({ error: 'الأمر غير موجود' });

    const {
      required_stages,
      output_type = 'UNDECIDED',
      job_type,
      external_source,
      external_material,
      notes,
    } = req.body;

    const cleanStages = Array.isArray(required_stages)
      ? required_stages.filter((s, i, arr) => PROD_STAGES.includes(s) && arr.indexOf(s) === i)
      : [];

    if (cleanStages.length === 0) {
      return res.status(400).json({ error: 'يرجى تحديد مرحلة تشغيل واحدة على الأقل' });
    }

    state.required_stages = cleanStages;
    state.decision_status = 'ROUTED';
    state.decision_by_name = req.user.full_name || req.user.username;
    state.decision_at = new Date();
    if (OUTPUT_TYPES.includes(output_type)) state.output_type = output_type;
    if (job_type && JOB_TYPES.includes(job_type)) state.job_type = job_type;
    if (external_source !== undefined) state.external_source = external_source;
    if (external_material !== undefined) state.external_material = external_material;
    if (notes !== undefined && String(notes).trim()) state.notes = String(notes).trim();
    state.updated_by = req.user.id;
    await state.save();

    const updated = await recalculateOrderState(state._id);
    const firstStageLabel = STAGE_LABELS_AR[cleanStages[0]] || cleanStages[0];

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'STATUS',
      title: `قرار تشغيل وتوجيه الأمر #${state.order_code} إلى ${firstStageLabel}`,
      message: `${cleanStages.map((s) => STAGE_LABELS_AR[s]).join(' ← ')}${state.output_type === 'ROLLS' ? ' • رولات تامة' : state.output_type === 'CUT_BAGS' ? ' • تقطيع' : ''}`,
      target_path: `/prod-mgmt/${cleanStages[0].toLowerCase()}`,
      allowed_roles: VIEW_ROLES,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 2. SEARCH EXISTING REAL ORDERS (ORDER & ARCHIVE) FOR ENROLLMENT
// ============================================================
router.get('/search-existing-orders', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const orderFilter = q
      ? {
          $or: [
            { order_code: new RegExp(q, 'i') },
            { product_name: new RegExp(q, 'i') },
            { customer_name_snapshot: new RegExp(q, 'i') },
          ],
        }
      : {};

    const numQ = Number(q);
    const archFilter = q
      ? {
          $or: [
            { order_name: new RegExp(q, 'i') },
            { customer_name: new RegExp(q, 'i') },
            ...(!isNaN(numQ) && numQ > 0 ? [{ order_number: numQ }] : []),
          ],
        }
      : {};

    const [orders, archives, enrolled] = await Promise.all([
      Order.find(orderFilter)
        .populate('customer_id', 'trade_name')
        .sort({ fiscal_year: -1, order_date: -1 })
        .limit(20)
        .lean(),
      ArchiveOrder.find(archFilter).sort({ fiscal_year: -1, order_number: -1 }).limit(20).lean(),
      ProductionOrderState.find().select('order_source order_ref_id').lean(),
    ]);

    const enrolledSet = new Set(
      enrolled.filter((e) => e.order_ref_id).map((e) => `${e.order_source}:${e.order_ref_id}`)
    );

    const results = [
      ...orders.map((o) => ({
        order_source: 'ORDER',
        order_ref_id: o._id.toString(),
        order_code: o.order_code,
        fiscal_year: o.fiscal_year,
        line_type: o.line_type,
        order_date: o.order_date,
        customer_name: o.customer_id?.trade_name || o.customer_name_snapshot || '',
        product_name: o.product_name,
        ordered_qty_kg: Number(o.ordered_qty_kg) || 0,
        job_type: o.job_type || 'INTERNAL',
        already_enrolled: enrolledSet.has(`ORDER:${o._id}`),
      })),
      ...archives.map((a) => ({
        order_source: 'ARCHIVE',
        order_ref_id: a._id.toString(),
        order_code: String(a.order_number),
        fiscal_year: a.fiscal_year,
        line_type: 'STACK',
        order_date: a.order_date,
        customer_name: a.customer_name || '',
        product_name: a.order_name || '',
        ordered_qty_kg: Number(a.film?.quantity_kg) || 0,
        material_type: a.film?.material_type || '',
        job_type: 'INTERNAL',
        already_enrolled: enrolledSet.has(`ARCHIVE:${a._id}`),
      })),
    ];

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 3. ENROLL EXISTING ORDER OR CREATE EXTERNAL JOB
// ============================================================
router.post('/orders/enroll', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const {
      order_source = 'ORDER',
      order_ref_id = null,
      order_code,
      fiscal_year,
      line_type = 'STACK',
      customer_name = '',
      product_name,
      material_type = '',
      specs_summary = '',
      ordered_qty_kg,
      order_date,
      job_type = 'INTERNAL',
      external_source = '',
      external_material = '',
      required_stages,
      notes = '',
    } = req.body;

    if (!JOB_TYPES.includes(job_type)) {
      return res.status(400).json({ error: 'نوع التشغيل غير صالح' });
    }

    // Check duplicate enrollment
    if (order_ref_id) {
      const existing = await ProductionOrderState.findOne({ order_source, order_ref_id });
      if (existing) {
        return res.json({ already_existed: true, state: existing });
      }
    }

    let docData = {
      order_source,
      order_ref_id: order_ref_id || null,
      order_code: String(order_code || '').trim(),
      fiscal_year: Number(fiscal_year) || new Date().getFullYear(),
      line_type,
      order_date: order_date ? new Date(order_date) : new Date(),
      customer_name: String(customer_name).trim(),
      product_name: String(product_name || '').trim(),
      material_type: String(material_type).trim(),
      specs_summary: String(specs_summary).trim(),
      ordered_qty_kg: Number(ordered_qty_kg) || 0,
      job_type,
      external_source: String(external_source).trim(),
      external_material: String(external_material).trim(),
      notes: String(notes).trim(),
    };

    let reqStages = Array.isArray(required_stages)
      ? PROD_STAGES.filter((s) => required_stages.includes(s))
      : [];

    if (order_source === 'ORDER' && order_ref_id) {
      const [order, filmSpec, printLamSpec, finishingSpec] = await Promise.all([
        Order.findById(order_ref_id).populate('customer_id', 'trade_name'),
        FilmSpec.findOne({ order_id: order_ref_id }).lean(),
        PrintLamSpec.findOne({ order_id: order_ref_id }).lean(),
        FinishingSpec.findOne({ order_id: order_ref_id }).lean(),
      ]);
      if (!order) return res.status(404).json({ error: 'أمر التشغيل غير موجود' });

      docData.order_code = order.order_code;
      docData.fiscal_year = order.fiscal_year;
      docData.line_type = order.line_type;
      docData.order_date = order.order_date;
      docData.customer_name = order.customer_id?.trade_name || order.customer_name_snapshot || '';
      docData.product_name = order.product_name;
      docData.ordered_qty_kg = Number(ordered_qty_kg ?? order.ordered_qty_kg) || 0;
      docData.material_type = filmSpec?.material_type || external_material || '';
      docData.specs_summary = [
        filmSpec?.width_spec ? `عرض ${filmSpec.width_spec}` : '',
        filmSpec?.thickness_text || filmSpec?.thickness_micron ? `سمك ${filmSpec.thickness_text || filmSpec.thickness_micron}` : '',
        printLamSpec?.colors_count_text || printLamSpec?.colors_count ? `${printLamSpec.colors_count_text || printLamSpec.colors_count} لون` : '',
        finishingSpec?.cut_dimensions || '',
      ]
        .filter(Boolean)
        .join(' • ');

      if (reqStages.length === 0) {
        reqStages = inferStagesFromSpecs({ filmSpec, printLamSpec, finishingSpec, jobType: job_type });
      }

      // Persist routing metadata back to parent Order
      order.job_type = job_type;
      order.external_source = docData.external_source;
      order.external_material = docData.external_material;
      order.required_stages = reqStages;
      await order.save();
    } else if (order_source === 'ARCHIVE' && order_ref_id) {
      const arch = await ArchiveOrder.findById(order_ref_id).lean();
      if (!arch) return res.status(404).json({ error: 'أمر الأرشيف غير موجود' });

      docData.order_code = String(arch.order_number);
      docData.fiscal_year = arch.fiscal_year;
      docData.line_type = 'STACK';
      docData.order_date = arch.order_date || new Date();
      docData.customer_name = arch.customer_name || '';
      docData.product_name = arch.order_name || `أمر #${arch.order_number}`;
      docData.ordered_qty_kg = Number(ordered_qty_kg ?? arch.film?.quantity_kg) || 0;
      docData.material_type = arch.film?.material_type || external_material || '';
      docData.specs_summary = [
        arch.film?.width ? `عرض ${arch.film.width}` : '',
        arch.film?.thickness ? `سمك ${arch.film.thickness}` : '',
        arch.printing?.colors_count ? `${arch.printing.colors_count} لون` : '',
        arch.cutting?.cut_dimensions || '',
      ]
        .filter(Boolean)
        .join(' • ');

      if (reqStages.length === 0) {
        reqStages = job_type === 'EXTERNAL_INBOUND' ? ['LAMINATION', 'SLITTER', 'CUTTING'] : [...PROD_STAGES];
      }
    }

    if (!docData.order_code || !docData.product_name || docData.ordered_qty_kg <= 0) {
      return res.status(400).json({ error: 'رقم الأمر واسم الصنف والكمية المطلوبة (> 0) مطلوبة' });
    }
    if (reqStages.length === 0) reqStages = [...PROD_STAGES];

    const state = await ProductionOrderState.create({
      ...docData,
      required_stages: reqStages,
      stages: buildStagesArray(reqStages, docData.ordered_qty_kg),
      current_stage: reqStages[0],
      remaining_final_kg: round3(docData.ordered_qty_kg),
      created_by: req.user.id,
      updated_by: req.user.id,
    });

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'CREATE',
      title: `إدراج أمر في إدارة الإنتاج #${state.order_code}`,
      message: `${state.product_name} (${JOB_TYPE_LABELS_AR[state.job_type]}) • ${state.ordered_qty_kg} كجم`,
      target_path: '/prod-mgmt/tracking',
      allowed_roles: VIEW_ROLES,
    });

    res.status(201).json(state);
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 4. LIST / TRACK ORDERS (Latest 7 Days + Full Filtering)
// ============================================================
router.get('/orders', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const { search, status, stage, job_type, days, date_from, date_to, limit = 150 } = req.query;
    const filter = {};

    if (status) filter.overall_status = status;
    if (job_type) filter.job_type = job_type;
    if (stage) filter.required_stages = stage;

    if (days && Number(days) > 0) {
      const since = new Date();
      since.setDate(since.getDate() - (Number(days) - 1));
      since.setHours(0, 0, 0, 0);
      filter.created_at = { $gte: since };
    } else if (date_from || date_to) {
      filter.order_date = {};
      if (date_from) filter.order_date.$gte = new Date(`${date_from}T00:00:00`);
      if (date_to) filter.order_date.$lte = new Date(`${date_to}T23:59:59`);
    }

    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { order_code: rx },
        { customer_name: rx },
        { product_name: rx },
        { external_source: rx },
      ];
    }

    const items = await ProductionOrderState.find(filter)
      .sort({ created_at: -1 })
      .limit(Math.min(Number(limit) || 150, 500))
      .lean();

    res.json(
      items.map((x) => ({
        ...x,
        id: x._id.toString(),
      }))
    );
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 5. ORDER TRACKING DETAIL + COMPLETE CHRONOLOGICAL TIMELINE
// ============================================================
router.get('/orders/:stateId', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const state = await ProductionOrderState.findById(req.params.stateId).lean();
    if (!state) return res.status(404).json({ error: 'الأمر غير موجود في إدارة الإنتاج' });

    const [entries, handovers] = await Promise.all([
      ProductionShiftEntry.find({ state_id: state._id }).sort({ production_date: 1, shift_number: 1, created_at: 1 }).lean(),
      StageHandover.find({ state_id: state._id }).sort({ transfer_date: 1, sent_at: 1 }).lean(),
    ]);

    const timeline = [
      {
        type: 'ORDER_CREATED',
        timestamp: state.created_at || state.order_date,
        title: `دخول الأمر #${state.order_code} إلى خطة الإنتاج`,
        subtitle: `${JOB_TYPE_LABELS_AR[state.job_type]} • الكمية: ${state.ordered_qty_kg} كجم${state.external_source ? ` • المصدر: ${state.external_source}` : ''}`,
      },
      ...entries.map((e) => ({
        type: 'SHIFT_ENTRY',
        id: e._id.toString(),
        timestamp: e.created_at,
        date: e.production_date,
        stage: e.stage,
        stage_label: STAGE_LABELS_AR[e.stage],
        shift_number: e.shift_number,
        shift_label: SHIFT_LABELS_AR[e.shift_number],
        produced_qty_kg: e.produced_qty_kg,
        waste_qty_kg: e.waste_qty_kg,
        recorded_by_name: e.recorded_by_name,
        is_approved: e.is_approved,
        notes: e.notes,
        title: `إنتاج ${STAGE_LABELS_AR[e.stage]} — ${SHIFT_LABELS_AR[e.shift_number]}`,
        subtitle: `صافي: ${e.produced_qty_kg} كجم • هالك: ${e.waste_qty_kg} كجم • بواسطة: ${e.recorded_by_name}`,
      })),
      ...handovers.map((h) => ({
        type: 'HANDOVER',
        id: h._id.toString(),
        timestamp: h.accepted_at || h.sent_at || h.created_at,
        date: h.transfer_date,
        from_stage: h.from_stage,
        to_stage: h.to_stage,
        sent_qty_kg: h.sent_qty_kg,
        received_qty_kg: h.received_qty_kg,
        variance_qty_kg: h.variance_qty_kg,
        status: h.status,
        title: `تسليم من ${STAGE_LABELS_AR[h.from_stage] || h.from_stage} إلى ${STAGE_LABELS_AR[h.to_stage] || h.to_stage}`,
        subtitle:
          h.status === 'PENDING'
            ? `مرسل: ${h.sent_qty_kg} كجم (بانتظار الاستلام)`
            : h.status === 'REJECTED'
              ? `مرفوض (${h.sent_qty_kg} كجم)`
              : `مرسل: ${h.sent_qty_kg} كجم • مستلم: ${h.received_qty_kg} كجم${h.variance_qty_kg ? ` (فرق ${h.variance_qty_kg})` : ''}`,
      })),
    ].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    res.json({
      state: { ...state, id: state._id.toString() },
      entries: entries.map((e) => ({ ...e, id: e._id.toString() })),
      handovers: handovers.map((h) => ({ ...h, id: h._id.toString() })),
      timeline,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/prod-mgmt/orders/:stateId/routing — تعديل المراحل المطلوبة أو إغلاق/فتح مرحلة يدوياً
router.put('/orders/:stateId/routing', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const state = await ProductionOrderState.findById(req.params.stateId);
    if (!state) return res.status(404).json({ error: 'الأمر غير موجود' });

    const { required_stages, job_type, external_source, external_material, ordered_qty_kg, toggle_stage_complete, is_manually_completed } = req.body;

    if (Array.isArray(required_stages) && required_stages.length > 0) {
      state.required_stages = PROD_STAGES.filter((s) => required_stages.includes(s));
    }
    if (job_type && JOB_TYPES.includes(job_type)) state.job_type = job_type;
    if (external_source !== undefined) state.external_source = external_source;
    if (external_material !== undefined) state.external_material = external_material;
    if (ordered_qty_kg !== undefined && Number(ordered_qty_kg) > 0) {
      state.ordered_qty_kg = Number(ordered_qty_kg);
    }

    if (toggle_stage_complete && PROD_STAGES.includes(toggle_stage_complete)) {
      const target = state.stages.find((s) => s.stage === toggle_stage_complete);
      if (target) {
        target.is_manually_completed = Boolean(is_manually_completed);
      }
    }

    state.updated_by = req.user.id;
    await state.save();
    const updated = await recalculateOrderState(state._id);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 6. STAGE-SPECIFIC BOARD (FILM | PRINT | LAMINATION | SLITTER | CUTTING)
// ============================================================
router.get('/stage/:stageKey', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const stageKey = String(req.params.stageKey || '').toUpperCase();
    if (!PROD_STAGES.includes(stageKey)) {
      return res.status(400).json({ error: 'المرحلة الإنتاجية غير صحيحة' });
    }

    const { todayStr, weekStartStr, weekEndStr } = getDefaultDateRanges(req.query.date);
    const { search, status, job_type } = req.query;

    const orderFilter = { required_stages: stageKey };
    if (job_type) orderFilter.job_type = job_type;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      orderFilter.$or = [{ order_code: rx }, { customer_name: rx }, { product_name: rx }];
    }

    const [states, stageWeekEntries, pendingIncoming, recentHandoversOut] = await Promise.all([
      ProductionOrderState.find(orderFilter).sort({ created_at: -1 }).lean(),
      ProductionShiftEntry.find({
        stage: stageKey,
        production_date: { $gte: weekStartStr, $lte: weekEndStr },
      })
        .sort({ production_date: -1, shift_number: -1, created_at: -1 })
        .lean(),
      StageHandover.find({ to_stage: stageKey, status: 'PENDING' }).sort({ sent_at: -1 }).lean(),
      StageHandover.find({ from_stage: stageKey }).sort({ sent_at: -1 }).limit(30).lean(),
    ]);

    let rows = states.map((s) => {
      const st = (s.stages || []).find((x) => x.stage === stageKey) || {};
      const seqIdx = (s.required_stages || []).indexOf(stageKey);
      const nextStage = seqIdx >= 0 && seqIdx < s.required_stages.length - 1 ? s.required_stages[seqIdx + 1] : 'WAREHOUSE';
      const prevStage = seqIdx > 0 ? s.required_stages[seqIdx - 1] : (s.job_type === 'EXTERNAL_INBOUND' ? 'EXTERNAL' : null);

      return {
        state_id: s._id.toString(),
        order_code: s.order_code,
        customer_name: s.customer_name,
        product_name: s.product_name,
        order_date: s.order_date,
        material_type: s.material_type || s.external_material,
        specs_summary: s.specs_summary,
        job_type: s.job_type,
        output_type: s.output_type,
        external_source: s.external_source,
        external_material: s.external_material,
        ordered_qty_kg: s.ordered_qty_kg,
        input_qty_kg: st.input_qty_kg || 0,
        produced_qty_kg: st.produced_qty_kg || 0,
        waste_qty_kg: st.waste_qty_kg || 0,
        remaining_qty_kg: st.remaining_qty_kg || 0,
        handed_over_qty_kg: st.handed_over_qty_kg || 0,
        awaiting_transfer_qty_kg: st.awaiting_transfer_qty_kg || 0,
        stage_status: st.status || 'NOT_STARTED',
        is_manually_completed: Boolean(st.is_manually_completed),
        overall_status: s.overall_status,
        next_stage: nextStage,
        prev_stage: prevStage,
        required_stages: s.required_stages,
      };
    });

    if (status) {
      rows = rows.filter((r) => r.stage_status === status);
    }

    const todayAgg = aggregateEntries(stageWeekEntries.filter((e) => e.production_date === todayStr));
    const weekAgg = aggregateEntries(stageWeekEntries);
    const dailySeries = fillDailySeries(weekStartStr, weekEndStr, weekAgg.by_date).map((d) => {
      const dayEntries = stageWeekEntries.filter((e) => e.production_date === d.date);
      const uniqueOrders = new Set(dayEntries.map((e) => String(e.state_id))).size;
      const s1w = round2(dayEntries.filter((e) => e.shift_number === 1).reduce((s, e) => s + (Number(e.waste_qty_kg) || 0), 0));
      const s2w = round2(dayEntries.filter((e) => e.shift_number === 2).reduce((s, e) => s + (Number(e.waste_qty_kg) || 0), 0));
      const s3w = round2(dayEntries.filter((e) => e.shift_number === 3).reduce((s, e) => s + (Number(e.waste_qty_kg) || 0), 0));
      return {
        ...d,
        shift1_waste: s1w,
        shift2_waste: s2w,
        shift3_waste: s3w,
        waste_pct: round2(wastePercentage(d.waste_kg, d.produced_kg)),
        orders_count: uniqueOrders,
      };
    });

    res.json({
      stage: stageKey,
      label: STAGE_LABELS_AR[stageKey],
      date: todayStr,
      week_start: weekStartStr,
      week_end: weekEndStr,
      daily_waste: dailySeries,
      kpis: {
        orders_count: rows.length,
        in_progress_count: rows.filter((r) => r.stage_status === 'IN_PROGRESS').length,
        not_started_count: rows.filter((r) => r.stage_status === 'NOT_STARTED').length,
        awaiting_handover_count: rows.filter((r) => r.stage_status === 'AWAITING_HANDOVER').length,
        completed_count: rows.filter((r) => r.stage_status === 'COMPLETED').length,
        total_input_kg: round2(rows.reduce((s, r) => s + r.input_qty_kg, 0)),
        total_produced_kg: round2(rows.reduce((s, r) => s + r.produced_qty_kg, 0)),
        total_waste_kg: round2(rows.reduce((s, r) => s + r.waste_qty_kg, 0)),
        total_remaining_kg: round2(rows.reduce((s, r) => s + r.remaining_qty_kg, 0)),
        today_produced_kg: todayAgg.total_produced_kg,
        today_waste_kg: todayAgg.total_waste_kg,
        week_produced_kg: weekAgg.total_produced_kg,
        week_waste_kg: weekAgg.total_waste_kg,
        today_shifts: todayAgg.by_shift,
        week_shifts: weekAgg.by_shift,
        pending_incoming_count: pendingIncoming.length,
      },
      orders: rows,
      pending_incoming: pendingIncoming.map((h) => ({ ...h, id: h._id.toString() })),
      recent_handovers_out: recentHandoversOut.map((h) => ({ ...h, id: h._id.toString() })),
      recent_entries: stageWeekEntries.slice(0, 80).map((e) => ({ ...e, id: e._id.toString() })),
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 7. SHIFT PRODUCTION & WASTE ENTRIES (with Idempotency + Audit + Over-Qty Guard)
// ============================================================
router.post('/entries', requireRole(...ENTRY_ROLES), async (req, res, next) => {
  try {
    const {
      state_id,
      stage,
      shift_number,
      production_date,
      produced_qty_kg,
      waste_qty_kg = 0,
      waste_reason = '',
      machine_code = '',
      operator_name = '',
      notes = '',
      override_exceed_qty = false,
      idempotency_key,
    } = req.body;

    // 1. Idempotency check to prevent duplicate submissions
    if (idempotency_key && String(idempotency_key).trim()) {
      const existing = await ProductionShiftEntry.findOne({ idempotency_key: String(idempotency_key).trim() });
      if (existing) {
        const currentState = await ProductionOrderState.findById(existing.state_id);
        return res.status(200).json({ duplicate: true, entry: existing, state: currentState });
      }
    }

    const stageUpper = String(stage || '').toUpperCase();
    if (!PROD_STAGES.includes(stageUpper)) {
      return res.status(400).json({ error: 'المرحلة الإنتاجية غير صالحة' });
    }
    const shiftNum = Number(shift_number);
    if (![1, 2, 3].includes(shiftNum)) {
      return res.status(400).json({ error: 'رقم الوردية يجب أن يكون 1 أو 2 أو 3' });
    }

    const prodQty = round3(Number(produced_qty_kg));
    const wasteQty = round3(Number(waste_qty_kg) || 0);
    if (isNaN(prodQty) || prodQty < 0 || isNaN(wasteQty) || wasteQty < 0) {
      return res.status(400).json({ error: 'الكمية المنتجة والهالك يجب أن تكون أرقاماً غير سالبة' });
    }
    if (prodQty === 0 && wasteQty === 0) {
      return res.status(400).json({ error: 'يرجى إدخال الكمية المنتجة أو كمية الهالك' });
    }

    const state = await ProductionOrderState.findById(state_id);
    if (!state) return res.status(404).json({ error: 'الأمر غير موجود في إدارة الإنتاج' });
    if (!state.required_stages.includes(stageUpper)) {
      return res.status(400).json({ error: `المرحلة (${STAGE_LABELS_AR[stageUpper]}) غير مطلوبة ضمن مسار هذا الأمر` });
    }

    const stageObj = state.stages.find((s) => s.stage === stageUpper);
    const availableRemaining = round3(stageObj?.remaining_qty_kg ?? 0);

    // Over-production guard: prevent exceeding available qty without admin override
    if (prodQty > availableRemaining + 0.01) {
      if (!override_exceed_qty || !isAdminProd(req.user.role)) {
        return res.status(400).json({
          code: 'EXCEEDS_AVAILABLE_QTY',
          available_remaining_kg: availableRemaining,
          error: `الكمية المدخلة (${prodQty} كجم) تتجاوز الكمية المتاحة للمرحلة (${availableRemaining} كجم). يلزم موافقة مدير الإنتاج أو المدير العام للتجاوز.`,
        });
      }
    }

    const entry = await ProductionShiftEntry.create({
      state_id: state._id,
      order_code: state.order_code,
      customer_name: state.customer_name,
      product_name: state.product_name,
      material_type: state.material_type || state.external_material,
      job_type: state.job_type,
      stage: stageUpper,
      shift_number: shiftNum,
      production_date: production_date || toDateStr(new Date()),
      produced_qty_kg: prodQty,
      waste_qty_kg: wasteQty,
      waste_reason: String(waste_reason).trim(),
      machine_code: String(machine_code).trim(),
      operator_name: String(operator_name).trim(),
      notes: String(notes).trim(),
      recorded_by_id: req.user.id,
      recorded_by_name: req.user.full_name || req.user.username,
      override_exceed_qty: Boolean(override_exceed_qty && prodQty > availableRemaining),
      idempotency_key: idempotency_key ? String(idempotency_key).trim() : undefined,
      audit_history: [
        {
          edited_by_id: req.user.id,
          edited_by_name: req.user.full_name || req.user.username,
          action: 'CREATE',
          new_produced_kg: prodQty,
          new_waste_kg: wasteQty,
          reason: notes || 'تسجيل حركة إنتاج وردية',
        },
      ],
    });

    const updatedState = await recalculateOrderState(state._id);

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'CREATE',
      title: `إنتاج ${STAGE_LABELS_AR[stageUpper]} — #${state.order_code} (${SHIFT_LABELS_AR[shiftNum]})`,
      message: `صافي: ${prodQty} كجم • هالك: ${wasteQty} كجم`,
      target_path: `/prod-mgmt/${stageUpper.toLowerCase()}`,
      allowed_roles: VIEW_ROLES,
    });

    res.status(201).json({ entry, state: updatedState });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.idempotency_key) {
      const existing = await ProductionShiftEntry.findOne({ idempotency_key: req.body.idempotency_key });
      const currentState = existing ? await ProductionOrderState.findById(existing.state_id) : null;
      return res.status(200).json({ duplicate: true, entry: existing, state: currentState });
    }
    next(err);
  }
});

// PUT /api/prod-mgmt/entries/:entryId — تعديل سجل إنتاج مع حفظ Audit History
router.put('/entries/:entryId', requireRole(...ENTRY_ROLES), async (req, res, next) => {
  try {
    const entry = await ProductionShiftEntry.findById(req.params.entryId);
    if (!entry) return res.status(404).json({ error: 'السجل غير موجود' });

    if (entry.is_approved && !isAdminProd(req.user.role)) {
      return res.status(403).json({ error: 'لا يمكن تعديل سجل إنتاج معتمد إلا بصلاحية مدير الإنتاج أو المدير العام' });
    }

    const prevProduced = entry.produced_qty_kg;
    const prevWaste = entry.waste_qty_kg;

    if (req.body.produced_qty_kg !== undefined) entry.produced_qty_kg = Math.max(0, round3(Number(req.body.produced_qty_kg)));
    if (req.body.waste_qty_kg !== undefined) entry.waste_qty_kg = Math.max(0, round3(Number(req.body.waste_qty_kg)));
    if (req.body.shift_number !== undefined && [1, 2, 3].includes(Number(req.body.shift_number))) {
      entry.shift_number = Number(req.body.shift_number);
    }
    if (req.body.production_date) entry.production_date = req.body.production_date;
    if (req.body.waste_reason !== undefined) entry.waste_reason = req.body.waste_reason;
    if (req.body.notes !== undefined) entry.notes = req.body.notes;
    if (req.body.machine_code !== undefined) entry.machine_code = req.body.machine_code;
    if (req.body.operator_name !== undefined) entry.operator_name = req.body.operator_name;

    entry.audit_history.push({
      edited_by_id: req.user.id,
      edited_by_name: req.user.full_name || req.user.username,
      action: 'UPDATE',
      prev_produced_kg: prevProduced,
      prev_waste_kg: prevWaste,
      new_produced_kg: entry.produced_qty_kg,
      new_waste_kg: entry.waste_qty_kg,
      reason: req.body.edit_reason || 'تعديل كميات الإنتاج/الهالك',
    });

    await entry.save();
    const updatedState = await recalculateOrderState(entry.state_id);

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'UPDATE',
      title: `تعديل سجل إنتاج #${entry.order_code} (${STAGE_LABELS_AR[entry.stage]})`,
      message: `من (${prevProduced} صافي / ${prevWaste} هالك) إلى (${entry.produced_qty_kg} صافي / ${entry.waste_qty_kg} هالك)`,
      target_path: `/prod-mgmt/${entry.stage.toLowerCase()}`,
      allowed_roles: VIEW_ROLES,
    });

    res.json({ entry, state: updatedState });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/prod-mgmt/entries/:entryId/approve — اعتماد/قفل سجل الإنتاج
router.patch('/entries/:entryId/approve', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const entry = await ProductionShiftEntry.findById(req.params.entryId);
    if (!entry) return res.status(404).json({ error: 'السجل غير موجود' });

    const approve = req.body.is_approved !== undefined ? Boolean(req.body.is_approved) : true;
    entry.is_approved = approve;
    entry.approved_by_id = approve ? req.user.id : null;
    entry.approved_by_name = approve ? (req.user.full_name || req.user.username) : '';
    entry.approved_at = approve ? new Date() : null;
    entry.audit_history.push({
      edited_by_id: req.user.id,
      edited_by_name: req.user.full_name || req.user.username,
      action: approve ? 'APPROVE' : 'UNAPPROVE',
      prev_produced_kg: entry.produced_qty_kg,
      prev_waste_kg: entry.waste_qty_kg,
      new_produced_kg: entry.produced_qty_kg,
      new_waste_kg: entry.waste_qty_kg,
      reason: approve ? 'اعتماد السجل وقفله ضد التعديل' : 'إلغاء اعتماد السجل',
    });

    await entry.save();
    res.json(entry);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/prod-mgmt/entries/:entryId
router.delete('/entries/:entryId', requireRole(...ENTRY_ROLES), async (req, res, next) => {
  try {
    const entry = await ProductionShiftEntry.findById(req.params.entryId);
    if (!entry) return res.status(404).json({ error: 'السجل غير موجود' });

    if (entry.is_approved && !['FACTORY_GM', 'ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'لا يمكن حذف سجل إنتاج معتمد إلا بصلاحية مدير عام المصنع' });
    }

    const stateId = entry.state_id;
    await ProductionShiftEntry.findByIdAndDelete(entry._id);
    const updatedState = await recalculateOrderState(stateId);

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'DELETE',
      title: `حذف سجل إنتاج #${entry.order_code} (${STAGE_LABELS_AR[entry.stage]})`,
      message: `${entry.produced_qty_kg} كجم صافي • ${entry.waste_qty_kg} كجم هالك`,
      target_path: `/prod-mgmt/${entry.stage.toLowerCase()}`,
      allowed_roles: ADMIN_PROD_ROLES,
    });

    res.json({ ok: true, state: updatedState });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 8. STAGE HANDOVERS (PARTIAL / FULL DELIVERY + ACCEPTANCE)
// ============================================================
router.post('/handovers', requireRole(...ENTRY_ROLES), async (req, res, next) => {
  try {
    const {
      state_id,
      from_stage,
      to_stage,
      sent_qty_kg,
      transfer_date,
      shift_number = 1,
      notes = '',
      idempotency_key,
    } = req.body;

    if (idempotency_key && String(idempotency_key).trim()) {
      const existing = await StageHandover.findOne({ idempotency_key: String(idempotency_key).trim() });
      if (existing) return res.json({ duplicate: true, handover: existing });
    }

    const state = await ProductionOrderState.findById(state_id);
    if (!state) return res.status(404).json({ error: 'الأمر غير موجود' });

    const sentQty = round3(Number(sent_qty_kg));
    if (isNaN(sentQty) || sentQty <= 0) {
      return res.status(400).json({ error: 'الكمية المرسلة يجب أن تكون أكبر من صفر' });
    }

    // If transferring from an internal stage, guard against sending more than available awaiting_transfer
    if (PROD_STAGES.includes(from_stage)) {
      const stObj = state.stages.find((s) => s.stage === from_stage);
      const maxSendable = round3(stObj?.awaiting_transfer_qty_kg || 0);
      if (sentQty > maxSendable + 0.01 && !isAdminProd(req.user.role)) {
        return res.status(400).json({
          error: `الكمية المرسلة (${sentQty} كجم) تتجاوز الكمية الجاهزة للتسليم من المرحلة (${maxSendable} كجم)`,
        });
      }
    }

    // If routing dynamically to a production stage not yet listed in required_stages, add it cleanly
    if (PROD_STAGES.includes(to_stage) && !state.required_stages.includes(to_stage)) {
      const fromIdx = state.required_stages.indexOf(from_stage);
      if (fromIdx >= 0) {
        state.required_stages.splice(fromIdx + 1, 0, to_stage);
      } else {
        state.required_stages.push(to_stage);
      }
      state.decision_status = 'ROUTED';
      await state.save();
    }

    const handover = await StageHandover.create({
      state_id: state._id,
      order_code: state.order_code,
      customer_name: state.customer_name,
      product_name: state.product_name,
      from_stage,
      to_stage,
      transfer_date: transfer_date || toDateStr(new Date()),
      shift_number: Number(shift_number) || 1,
      sent_qty_kg: sentQty,
      status: 'PENDING',
      sent_by_id: req.user.id,
      sent_by_name: req.user.full_name || req.user.username,
      notes: String(notes).trim(),
      idempotency_key: idempotency_key ? String(idempotency_key).trim() : undefined,
    });

    const updatedState = await recalculateOrderState(state._id);

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'CREATE',
      title: `تسليم بين المراحل — #${state.order_code}`,
      message: `${sentQty} كجم من ${STAGE_LABELS_AR[from_stage] || from_stage} إلى ${STAGE_LABELS_AR[to_stage] || to_stage}`,
      target_path: PROD_STAGES.includes(to_stage) ? `/prod-mgmt/${to_stage.toLowerCase()}` : '/prod-mgmt/tracking',
      allowed_roles: VIEW_ROLES,
    });

    res.status(201).json({ handover, state: updatedState });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/prod-mgmt/handovers/:id/accept — استلام واعتماد الكمية في المرحلة التالية
router.patch('/handovers/:id/accept', requireRole(...ENTRY_ROLES), async (req, res, next) => {
  try {
    const handover = await StageHandover.findById(req.params.id);
    if (!handover) return res.status(404).json({ error: 'حركة التسليم غير موجودة' });
    if (handover.status !== 'PENDING') {
      return res.json({ already_processed: true, handover });
    }

    const receivedQty =
      req.body.received_qty_kg !== undefined ? round3(Number(req.body.received_qty_kg)) : handover.sent_qty_kg;
    const variance = round3(receivedQty - handover.sent_qty_kg);

    handover.received_qty_kg = Math.max(0, receivedQty);
    handover.variance_qty_kg = variance;
    handover.status = Math.abs(variance) > 0.01 ? 'DISCREPANCY' : 'ACCEPTED';
    handover.received_by_id = req.user.id;
    handover.received_by_name = req.user.full_name || req.user.username;
    handover.accepted_at = new Date();
    if (req.body.notes) {
      handover.notes = handover.notes ? `${handover.notes} | ${req.body.notes}` : req.body.notes;
    }
    await handover.save();

    const updatedState = await recalculateOrderState(handover.state_id);

    await notifyAll({
      user: req.user,
      category: 'PRODUCTION',
      action: 'STATUS',
      title: `استلام كمية في ${STAGE_LABELS_AR[handover.to_stage] || handover.to_stage} — #${handover.order_code}`,
      message: `مستلم: ${handover.received_qty_kg} كجم${variance ? ` (فرق كمية: ${variance} كجم)` : ''}`,
      target_path: PROD_STAGES.includes(handover.to_stage) ? `/prod-mgmt/${handover.to_stage.toLowerCase()}` : '/prod-mgmt/tracking',
      allowed_roles: VIEW_ROLES,
    });

    res.json({ handover, state: updatedState });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/prod-mgmt/handovers/:id/reject
router.patch('/handovers/:id/reject', requireRole(...ADMIN_PROD_ROLES), async (req, res, next) => {
  try {
    const handover = await StageHandover.findById(req.params.id);
    if (!handover) return res.status(404).json({ error: 'حركة التسليم غير موجودة' });
    handover.status = 'REJECTED';
    handover.received_by_id = req.user.id;
    handover.received_by_name = req.user.full_name || req.user.username;
    handover.accepted_at = new Date();
    await handover.save();
    const updatedState = await recalculateOrderState(handover.state_id);
    res.json({ handover, state: updatedState });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 9. WASTE MANAGEMENT (BY ORDER, STAGE, SHIFT, DAY, WEEK)
// ============================================================
router.get('/waste', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const { todayStr, weekStartStr, weekEndStr } = getDefaultDateRanges(req.query.date);
    const { date_from, date_to, stage, shift_number, search } = req.query;

    const filter = {};
    if (date_from || date_to) {
      filter.production_date = {};
      if (date_from) filter.production_date.$gte = date_from;
      if (date_to) filter.production_date.$lte = date_to;
    }
    if (stage) filter.stage = stage;
    if (shift_number) filter.shift_number = Number(shift_number);
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ order_code: rx }, { customer_name: rx }, { product_name: rx }];
    }

    const [filteredEntries, weekEntries] = await Promise.all([
      ProductionShiftEntry.find(filter).sort({ production_date: -1, shift_number: -1, created_at: -1 }).lean(),
      ProductionShiftEntry.find({
        production_date: { $gte: weekStartStr, $lte: weekEndStr },
      }).lean(),
    ]);

    const todayAgg = aggregateEntries(weekEntries.filter((e) => e.production_date === todayStr));
    const weekAgg = aggregateEntries(weekEntries);
    const filteredAgg = aggregateEntries(filteredEntries);

    // Group waste per order (strictly separating produced vs waste!)
    const byOrderMap = new Map();
    for (const e of filteredEntries) {
      const key = e.state_id.toString();
      if (!byOrderMap.has(key)) {
        byOrderMap.set(key, {
          state_id: key,
          order_code: e.order_code,
          customer_name: e.customer_name,
          product_name: e.product_name,
          shift1_waste: 0,
          shift2_waste: 0,
          shift3_waste: 0,
          total_waste_kg: 0,
          total_produced_kg: 0,
          entries_count: 0,
        });
      }
      const row = byOrderMap.get(key);
      row.total_waste_kg = round2(row.total_waste_kg + (Number(e.waste_qty_kg) || 0));
      row.total_produced_kg = round2(row.total_produced_kg + (Number(e.produced_qty_kg) || 0));
      row.entries_count += 1;
      if (e.shift_number === 1) row.shift1_waste = round2(row.shift1_waste + (Number(e.waste_qty_kg) || 0));
      if (e.shift_number === 2) row.shift2_waste = round2(row.shift2_waste + (Number(e.waste_qty_kg) || 0));
      if (e.shift_number === 3) row.shift3_waste = round2(row.shift3_waste + (Number(e.waste_qty_kg) || 0));
    }

    res.json({
      date: todayStr,
      week_start: weekStartStr,
      week_end: weekEndStr,
      kpis: {
        today_waste_kg: todayAgg.total_waste_kg,
        week_waste_kg: weekAgg.total_waste_kg,
        today_shifts: todayAgg.by_shift,
        week_shifts: weekAgg.by_shift,
        filtered_waste_kg: filteredAgg.total_waste_kg,
        filtered_produced_kg: filteredAgg.total_produced_kg,
        filtered_waste_pct: filteredAgg.waste_percentage,
      },
      by_stage: filteredAgg.by_stage,
      by_shift: filteredAgg.by_shift,
      by_order: Array.from(byOrderMap.values()).sort((a, b) => b.total_waste_kg - a.total_waste_kg),
      entries: filteredEntries.slice(0, 200).map((e) => ({ ...e, id: e._id.toString() })),
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// 10. DAILY / WEEKLY / CUSTOM RANGE REPORTS + EXCEL EXPORT
// ============================================================
async function buildReportPayload({ mode = 'daily', date, date_from, date_to }) {
  const { todayStr, weekStartStr, weekEndStr } = getDefaultDateRanges(date);
  let startStr = todayStr;
  let endStr = todayStr;

  if (mode === 'weekly') {
    startStr = weekStartStr;
    endStr = weekEndStr;
  } else if (mode === 'custom' && date_from && date_to) {
    startStr = date_from;
    endStr = date_to;
  }

  const [entries, states] = await Promise.all([
    ProductionShiftEntry.find({
      production_date: { $gte: startStr, $lte: endStr },
    })
      .sort({ production_date: 1, shift_number: 1 })
      .lean(),
    ProductionOrderState.find().sort({ created_at: -1 }).lean(),
  ]);

  const agg = aggregateEntries(entries);
  const dailySeries = fillDailySeries(startStr, endStr, agg.by_date);

  const completedOrders = states.filter((s) => s.overall_status === 'COMPLETED');
  const remainingOrders = states.filter((s) => s.overall_status !== 'COMPLETED');

  return {
    mode,
    start_date: startStr,
    end_date: endStr,
    summary: {
      total_produced_kg: agg.total_produced_kg,
      total_waste_kg: agg.total_waste_kg,
      waste_percentage: agg.waste_percentage,
      completed_orders_count: completedOrders.length,
      remaining_orders_count: remainingOrders.length,
      total_entries_count: entries.length,
    },
    by_stage: agg.by_stage,
    by_shift: agg.by_shift,
    by_date: dailySeries,
    completed_orders: completedOrders.slice(0, 100).map((s) => ({ ...s, id: s._id.toString() })),
    remaining_orders: remainingOrders.slice(0, 100).map((s) => ({ ...s, id: s._id.toString() })),
    entries: entries.map((e) => ({ ...e, id: e._id.toString() })),
  };
}

router.get('/reports', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const payload = await buildReportPayload(req.query);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/prod-mgmt/reports/export — Real multi-sheet Excel (.xlsx) export
router.get('/reports/export', requireRole(...VIEW_ROLES), async (req, res, next) => {
  try {
    const report = await buildReportPayload(req.query);
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      {
        'نوع التقرير': report.mode === 'daily' ? 'تقرير يومي' : report.mode === 'weekly' ? 'تقرير أسبوعي' : 'فترة مخصصة',
        'من تاريخ': report.start_date,
        'إلى تاريخ': report.end_date,
        'إجمالي الإنتاج السليم (كجم)': report.summary.total_produced_kg,
        'إجمالي الهالك (كجم)': report.summary.total_waste_kg,
        'نسبة الهالك (%)': report.summary.waste_percentage,
        'الأوردرات المكتملة': report.summary.completed_orders_count,
        'الأوردرات المتبقية': report.summary.remaining_orders_count,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'ملخص التقرير');

    const stagesSheet = XLSX.utils.json_to_sheet(
      report.by_stage.map((s) => ({
        'المرحلة': s.label,
        'إجمالي الإنتاج (كجم)': s.produced_kg,
        'الوردية الأولى': s.shift1,
        'الوردية الثانية': s.shift2,
        'الوردية الثالثة': s.shift3,
        'الهالك (كجم)': s.waste_kg,
        'عدد السجلات': s.count,
      }))
    );
    XLSX.utils.book_append_sheet(wb, stagesSheet, 'حسب المراحل');

    const shiftsSheet = XLSX.utils.json_to_sheet(
      report.by_shift.map((sh) => ({
        'الوردية': sh.label,
        'الإنتاج السليم (كجم)': sh.produced_kg,
        'الهالك (كجم)': sh.waste_kg,
        'عدد الحركات': sh.count,
      }))
    );
    XLSX.utils.book_append_sheet(wb, shiftsSheet, 'حسب الورديات');

    const dailySheet = XLSX.utils.json_to_sheet(
      report.by_date.map((d) => ({
        'التاريخ': d.date,
        'إنتاج اليوم (كجم)': d.produced_kg,
        'هالك اليوم (كجم)': d.waste_kg,
        'وردية 1': d.shift1,
        'وردية 2': d.shift2,
        'وردية 3': d.shift3,
      }))
    );
    XLSX.utils.book_append_sheet(wb, dailySheet, 'التطور اليومي');

    const entriesSheet = XLSX.utils.json_to_sheet(
      report.entries.map((e) => ({
        'التاريخ': e.production_date,
        'رقم الأوردر': e.order_code,
        'العميل': e.customer_name,
        'الصنف': e.product_name,
        'المرحلة': STAGE_LABELS_AR[e.stage] || e.stage,
        'الوردية': SHIFT_LABELS_AR[e.shift_number] || e.shift_number,
        'الإنتاج السليم (كجم)': e.produced_qty_kg,
        'الهالك (كجم)': e.waste_qty_kg,
        'المسؤول': e.recorded_by_name,
        'الحالة': e.is_approved ? 'معتمد' : 'مسودة',
        'ملاحظات': e.notes,
      }))
    );
    XLSX.utils.book_append_sheet(wb, entriesSheet, 'سجل الحركات');

    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const fileName = `AlAnsar-Production-Report-${report.start_date}-to-${report.end_date}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

export default router;
