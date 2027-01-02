import { Router } from 'express';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { PrintPlan } from '../models/PrintPlan.js';
import { QualityInstruction } from '../models/QualityInstruction.js';
import { Order } from '../models/Order.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';

const router = Router();
router.use(auth);

const QUALITY_VIEW_ROLES = ['FACTORY_GM', 'ADMIN', 'QUALITY_MANAGER', 'PRODUCTION_MANAGER', 'PLANNER'];
const QUALITY_EDIT_ROLES = ['FACTORY_GM', 'ADMIN', 'QUALITY_MANAGER', 'PRODUCTION_MANAGER', 'PLANNER'];

// GET /api/quality/overview — ملخص مديول الجودة
router.get('/overview', requireRole(...QUALITY_VIEW_ROLES), async (_req, res, next) => {
  try {
    const [centerCount, stackCount, printQueued, printRunning, printDone, instructionsCount, criticalCount] =
      await Promise.all([
        Order.countDocuments({ line_type: 'CENTER' }),
        ArchiveOrder.countDocuments(),
        PrintPlan.countDocuments({ status: 'QUEUED' }),
        PrintPlan.countDocuments({ status: 'RUNNING' }),
        PrintPlan.countDocuments({ status: 'COMPLETED' }),
        QualityInstruction.countDocuments({ is_active: true }),
        QualityInstruction.countDocuments({ is_active: true, severity: 'CRITICAL' }),
      ]);

    res.json({
      center_orders: centerCount,
      stack_orders: stackCount,
      print_queued: printQueued,
      print_running: printRunning,
      print_completed: printDone,
      instructions_active: instructionsCount,
      instructions_critical: criticalCount,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// PRINT PLAN (خطة الطباعة)
// ============================================================
router.get('/print-plan', requireRole(...QUALITY_VIEW_ROLES), async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ order_code_ref: rx }, { customer_name: rx }, { product_name: rx }, { ink_colors: rx }];
    }
    const items = await PrintPlan.find(filter).sort({ is_urgent: -1, priority: 1, scheduled_date: 1, created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/print-plan', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    const created = await PrintPlan.create({
      ...req.body,
      created_by: req.user.id,
      created_by_name: req.user.full_name || req.user.username,
    });
    await notifyAll({
      user: req.user,
      category: 'QUALITY',
      action: 'CREATE',
      title: `إضافة بند في خطة الطباعة #${created.order_code_ref}`,
      message: `${created.product_name} • ${created.colors_count ? `${created.colors_count} لون` : ''}`,
      target_path: '/quality',
      allowed_roles: QUALITY_VIEW_ROLES,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/print-plan/:id', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    const updated = await PrintPlan.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'البند غير موجود' });
    await notifyAll({
      user: req.user,
      category: 'QUALITY',
      action: 'UPDATE',
      title: `تحديث خطة الطباعة #${updated.order_code_ref}`,
      message: `الحالة: ${updated.status}${updated.quality_checked ? ' • تم الفحص ✓' : ''}`,
      target_path: '/quality',
      allowed_roles: QUALITY_VIEW_ROLES,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/print-plan/:id', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    await PrintPlan.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// QUALITY INSTRUCTIONS (تعليمات الجودة)
// ============================================================
router.get('/instructions', requireRole(...QUALITY_VIEW_ROLES), async (req, res, next) => {
  try {
    const { stage, severity, search } = req.query;
    const filter = {};
    if (stage) filter.stage = stage;
    if (severity) filter.severity = severity;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: rx }, { instructions: rx }, { code: rx }, { order_code_ref: rx }];
    }
    const items = await QualityInstruction.find(filter).sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/instructions', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    const count = await QualityInstruction.countDocuments();
    const created = await QualityInstruction.create({
      ...req.body,
      code: req.body.code || `QI-${String(count + 1).padStart(3, '0')}`,
      created_by: req.user.id,
      created_by_name: req.user.full_name || req.user.username,
    });
    await notifyAll({
      user: req.user,
      category: 'QUALITY',
      action: 'CREATE',
      title: `إضافة تعليمة جودة جديدة: ${created.title}`,
      message: `${created.code} • ${created.stage}`,
      target_path: '/quality',
      allowed_roles: QUALITY_VIEW_ROLES,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/instructions/:id', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    const updated = await QualityInstruction.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'التعليمة غير موجودة' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/instructions/:id', requireRole(...QUALITY_EDIT_ROLES), async (req, res, next) => {
  try {
    await QualityInstruction.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
