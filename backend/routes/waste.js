import { Router } from 'express';
import { WasteRecord } from '../models/WasteRecord.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';

const router = Router();
router.use(auth);
router.use(requireRole('FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'));

// GET /api/waste
router.get('/', async (req, res, next) => {
  try {
    const { year, search } = req.query;
    const filter = {};
    if (year) filter.fiscal_year = Number(year);
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { order_number_ref: rx },
        { customer_name: rx },
        { product_name: rx },
      ];
    }

    const records = await WasteRecord.find(filter).sort({ created_at: -1 }).limit(300);

    const summary = records.reduce(
      (acc, r) => {
        acc.total_ordered += Number(r.ordered_qty_kg) || 0;
        acc.total_actual += Number(r.actual_production_kg) || 0;
        acc.total_waste += Number(r.total_waste_kg) || 0;
        acc.film += Number(r.waste_film_kg) || 0;
        acc.print_stack += Number(r.waste_print_stack_kg) || 0;
        acc.cutting += Number(r.waste_cutting_kg) || 0;
        acc.slitter += Number(r.waste_slitter_kg) || 0;
        acc.center += Number(r.waste_center_kg) || 0;
        acc.lamination += Number(r.waste_lamination_kg) || 0;
        return acc;
      },
      {
        total_ordered: 0,
        total_actual: 0,
        total_waste: 0,
        film: 0,
        print_stack: 0,
        cutting: 0,
        slitter: 0,
        center: 0,
        lamination: 0,
      }
    );

    res.json({ records, summary });
  } catch (err) {
    next(err);
  }
});

// POST /api/waste
router.post('/', async (req, res, next) => {
  try {
    const rec = await WasteRecord.create({ ...req.body, created_by: req.user.id });
    await notifyAll({
      user: req.user,
      category: 'WASTE',
      action: 'CREATE',
      title: `تسجيل هالك للأمر #${rec.order_number_ref}`,
      message: `${rec.product_name || ''} — إجمالي الهالك: ${rec.total_waste_kg} كجم`,
      target_path: '/waste',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
    });
    res.status(201).json(rec);
  } catch (err) {
    next(err);
  }
});

// PUT /api/waste/:id
router.put('/:id', async (req, res, next) => {
  try {
    const existing = await WasteRecord.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Waste record not found' });
    Object.assign(existing, req.body);
    await existing.save(); // triggers pre('validate') recalculation
    await notifyAll({
      user: req.user,
      category: 'WASTE',
      action: 'UPDATE',
      title: `تعديل سجل هالك الأمر #${existing.order_number_ref}`,
      message: `إجمالي الهالك: ${existing.total_waste_kg} كجم`,
      target_path: '/waste',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
    });
    res.json(existing);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/waste/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await WasteRecord.findByIdAndDelete(req.params.id);
    if (deleted) {
      await notifyAll({
        user: req.user,
        category: 'WASTE',
        action: 'DELETE',
        title: `حذف سجل هالك الأمر #${deleted.order_number_ref}`,
        message: deleted.product_name || '',
        target_path: '/waste',
        allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER'],
      });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
