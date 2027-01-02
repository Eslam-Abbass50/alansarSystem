import { Router } from 'express';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';
import { ItAsset } from '../models/ItAsset.js';
import { ItTicket } from '../models/ItTicket.js';
import { ItMaintenance } from '../models/ItMaintenance.js';
import { ItBackupLog } from '../models/ItBackupLog.js';

const router = Router();
router.use(auth);

const IT_ROLES = ['FACTORY_GM', 'ADMIN', 'IT_MANAGER'];

function computeNextDueDate(baseDateStr, frequency) {
  const d = baseDateStr ? new Date(`${baseDateStr}T00:00:00`) : new Date();
  if (frequency === 'DAILY') d.setDate(d.getDate() + 1);
  else if (frequency === 'WEEKLY') d.setDate(d.getDate() + 7);
  else if (frequency === 'MONTHLY') d.setMonth(d.getMonth() + 1);
  else if (frequency === 'QUARTERLY') d.setMonth(d.getMonth() + 3);
  else if (frequency === 'YEARLY') d.setFullYear(d.getFullYear() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// GET /api/it/overview
router.get('/overview', requireRole(...IT_ROLES), async (_req, res, next) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [
      totalAssets,
      assetsInMaint,
      openTickets,
      criticalTickets,
      resolvedTickets,
      dueMaint,
      backupsCount,
      lastBackup,
    ] = await Promise.all([
      ItAsset.countDocuments({ status: { $ne: 'RETIRED' } }),
      ItAsset.countDocuments({ status: 'IN_MAINTENANCE' }),
      ItTicket.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS', 'WAITING_PARTS'] } }),
      ItTicket.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] }, priority: 'CRITICAL' }),
      ItTicket.countDocuments({ status: { $in: ['RESOLVED', 'CLOSED'] } }),
      ItMaintenance.countDocuments({ next_due_date: { $lte: today } }),
      ItBackupLog.countDocuments(),
      ItBackupLog.findOne().sort({ backup_date: -1, created_at: -1 }).lean(),
    ]);

    res.json({
      total_assets: totalAssets,
      assets_in_maintenance: assetsInMaint,
      open_tickets: openTickets,
      critical_tickets: criticalTickets,
      resolved_tickets: resolvedTickets,
      due_maintenance: dueMaint,
      backups_count: backupsCount,
      last_backup: lastBackup,
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// IT ASSETS (أصول وأجهزة IT)
// ============================================================
router.get('/assets', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const { category, status, search } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (status) filter.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ asset_tag: rx }, { name: rx }, { ip_address: rx }, { assigned_to: rx }, { location: rx }];
    }
    const items = await ItAsset.find(filter).sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/assets', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (!payload.asset_tag) {
      const count = await ItAsset.countDocuments();
      payload.asset_tag = `IT-${String(count + 1).padStart(3, '0')}`;
    }
    const created = await ItAsset.create(payload);
    await notifyAll({
      user: req.user,
      category: 'IT',
      action: 'CREATE',
      title: `إضافة أصل تقني: ${created.name}`,
      message: `${created.asset_tag} • ${created.location || ''}`,
      target_path: '/it',
      allowed_roles: IT_ROLES,
    });
    res.status(201).json(created);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'كود الأصل مستخدم بالفعل' });
    next(err);
  }
});

router.put('/assets/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const updated = await ItAsset.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'الأصل غير موجود' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/assets/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    await ItAsset.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// IT SUPPORT TICKETS (تذاكر الدعم الفني والأعطال)
// ============================================================
router.get('/tickets', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const { status, priority } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    const items = await ItTicket.find(filter)
      .populate('asset_id', 'asset_tag name location')
      .sort({ created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// Allow ANY authenticated user to report an IT issue / ticket!
router.post('/tickets', async (req, res, next) => {
  try {
    const count = await ItTicket.countDocuments();
    const created = await ItTicket.create({
      ...req.body,
      ticket_no: `TK-${1001 + count}`,
      reported_by_name: req.body.reported_by_name || req.user.full_name || req.user.username,
      created_by: req.user.id,
    });
    await notifyAll({
      user: req.user,
      category: 'IT',
      action: 'CREATE',
      title: `بلاغ دعم فني جديد #${created.ticket_no}: ${created.title}`,
      message: `الأولوية: ${created.priority} • القسم: ${created.department || 'عام'}`,
      target_path: '/it',
      allowed_roles: IT_ROLES,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/tickets/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const update = { ...req.body };
    if (['RESOLVED', 'CLOSED'].includes(update.status)) {
      update.resolved_at = new Date();
    }
    const updated = await ItTicket.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ error: 'التذكرة غير موجودة' });
    await notifyAll({
      user: req.user,
      category: 'IT',
      action: 'UPDATE',
      title: `تحديث بلاغ الصيانة #${updated.ticket_no}`,
      message: `الحالة: ${updated.status}`,
      target_path: '/it',
      allowed_roles: IT_ROLES,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/tickets/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    await ItTicket.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// PREVENTIVE MAINTENANCE (الصيانة الدورية والوقائية)
// ============================================================
router.get('/maintenance', requireRole(...IT_ROLES), async (_req, res, next) => {
  try {
    const items = await ItMaintenance.find().sort({ next_due_date: 1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/maintenance', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const created = await ItMaintenance.create(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/maintenance/:id/complete', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const task = await ItMaintenance.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'المهمة غير موجودة' });
    const today = new Date().toISOString().slice(0, 10);
    task.last_done_date = today;
    task.last_done_by = req.user.full_name || req.user.username;
    task.next_due_date = computeNextDueDate(today, task.frequency);
    task.status = 'SCHEDULED';
    if (req.body.checklist_notes) task.checklist_notes = req.body.checklist_notes;
    await task.save();

    await notifyAll({
      user: req.user,
      category: 'IT',
      action: 'UPDATE',
      title: `إتمام صيانة دورية: ${task.title}`,
      message: `الموعد القادم: ${task.next_due_date}`,
      target_path: '/it',
      allowed_roles: IT_ROLES,
    });
    res.json(task);
  } catch (err) {
    next(err);
  }
});

router.delete('/maintenance/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    await ItMaintenance.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================
// BACKUPS & SECURITY LOGS (النسخ الاحتياطي والأمان)
// ============================================================
router.get('/backups', requireRole(...IT_ROLES), async (_req, res, next) => {
  try {
    const items = await ItBackupLog.find().sort({ backup_date: -1, created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.post('/backups', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    const created = await ItBackupLog.create({
      ...req.body,
      performed_by_name: req.user.full_name || req.user.username,
    });
    await notifyAll({
      user: req.user,
      category: 'IT',
      action: 'CREATE',
      title: `تسجيل نسخة احتياطية: ${created.target_name}`,
      message: `الحالة: ${created.status} • الحجم: ${created.size_mb || 0} MB`,
      target_path: '/it',
      allowed_roles: IT_ROLES,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.delete('/backups/:id', requireRole(...IT_ROLES), async (req, res, next) => {
  try {
    await ItBackupLog.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
