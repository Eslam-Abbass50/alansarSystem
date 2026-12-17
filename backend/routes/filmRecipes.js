import { Router } from 'express';
import { FilmRecipe } from '../models/FilmRecipe.js';
import { ArchiveOrder } from '../models/ArchiveOrder.js';
import { Order } from '../models/Order.js';
import { FilmSpec } from '../models/FilmSpec.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';

const router = Router();
router.use(auth);

const GM_ROLES = ['FACTORY_GM', 'ADMIN'];

// GET /api/film-recipes — متاح للقراءة لمدير عام المصنع ومدير الإنتاج والجودة والمخزن
router.get('/', async (req, res, next) => {
  try {
    const { search, customer, approved_only, limit = 150 } = req.query;
    const filter = {};
    if (approved_only === 'true') filter.is_approved = true;
    if (customer && customer.trim()) {
      filter.customer_name = new RegExp(customer.trim(), 'i');
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [
        { product_name: rx },
        { customer_name: rx },
        { order_code_ref: rx },
        { recipe_title: rx },
        { outer_recipe: rx },
        { mid_recipe: rx },
        { inner_recipe: rx },
      ];
    }

    const items = await FilmRecipe.find(filter)
      .sort({ updated_at: -1, created_at: -1 })
      .limit(Math.min(Number(limit) || 150, 500));

    res.json(items);
  } catch (err) {
    next(err);
  }
});

// GET /api/film-recipes/:id
router.get('/:id', async (req, res, next) => {
  try {
    const item = await FilmRecipe.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'الخلطة غير موجودة' });
    res.json(item);
  } catch (err) {
    next(err);
  }
});

// POST /api/film-recipes — حصري لمدير عام المصنع (FACTORY_GM / ADMIN)
router.post('/', requireRole(...GM_ROLES), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.product_name || !String(body.product_name).trim()) {
      return res.status(400).json({ error: 'اسم الطلبية مطلوب' });
    }
    const count = await FilmRecipe.countDocuments();
    const doc = await FilmRecipe.create({
      recipe_code: body.recipe_code || `RCP-${String(count + 1).padStart(4, '0')}`,
      ...body,
      created_by: req.user.id,
      created_by_name: req.user.full_name || req.user.username,
      updated_by: req.user.id,
      updated_by_name: req.user.full_name || req.user.username,
    });
    await notifyAll({
      user: req.user,
      category: 'RECIPE',
      action: 'CREATE',
      title: `وضع خلطة فيلم جديدة: ${doc.product_name}`,
      message: `${doc.recipe_code} — ${doc.customer_name || 'عام'}`,
      target_path: '/film-recipes',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

// PUT /api/film-recipes/:id — حصري لمدير عام المصنع مع حفظ سجل التعديلات (history)
router.put('/:id', requireRole(...GM_ROLES), async (req, res, next) => {
  try {
    const existing = await FilmRecipe.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'الخلطة غير موجودة' });

    // احفظ نسخة من الخلطة السابقة قبل التعديل
    existing.history.unshift({
      changed_at: new Date(),
      changed_by_name: req.user.full_name || req.user.username,
      outer_recipe: existing.outer_recipe,
      outer_batches: existing.outer_batches,
      outer_feed_ratio: existing.outer_feed_ratio,
      mid_recipe: existing.mid_recipe,
      mid_batches: existing.mid_batches,
      mid_feed_ratio: existing.mid_feed_ratio,
      inner_recipe: existing.inner_recipe,
      inner_batches: existing.inner_batches,
      inner_feed_ratio: existing.inner_feed_ratio,
      raw_materials_weights: existing.raw_materials_weights,
      notes: existing.notes,
    });
    if (existing.history.length > 20) existing.history = existing.history.slice(0, 20);

    const editableFields = [
      'recipe_code', 'order_code_ref', 'fiscal_year', 'customer_name', 'product_name',
      'material_type', 'width_spec', 'thickness_spec', 'film_color', 'recipe_title',
      'outer_recipe', 'outer_batches', 'outer_feed_ratio',
      'mid_recipe', 'mid_batches', 'mid_feed_ratio',
      'inner_recipe', 'inner_batches', 'inner_feed_ratio',
      'raw_materials_weights', 'notes', 'is_approved',
    ];
    for (const k of editableFields) {
      if (req.body[k] !== undefined) existing[k] = req.body[k];
    }
    existing.version = (existing.version || 1) + 1;
    existing.updated_by = req.user.id;
    existing.updated_by_name = req.user.full_name || req.user.username;

    await existing.save();
    await notifyAll({
      user: req.user,
      category: 'RECIPE',
      action: 'UPDATE',
      title: `تعديل خلطة الفيلم (V${existing.version}): ${existing.product_name}`,
      message: existing.customer_name || existing.recipe_code,
      target_path: '/film-recipes',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.json(existing);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/film-recipes/:id — حصري لمدير عام المصنع
router.delete('/:id', requireRole(...GM_ROLES), async (req, res, next) => {
  try {
    const deleted = await FilmRecipe.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'الخلطة غير موجودة' });
    await notifyAll({
      user: req.user,
      category: 'RECIPE',
      action: 'DELETE',
      title: `حذف خلطة الفيلم: ${deleted.product_name}`,
      message: deleted.recipe_code,
      target_path: '/film-recipes',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/film-recipes/sync-from-archive — سحب الخلطات الموجودة في الأرشيف وأوامر الشغل إلى أرشيف الخلطات
router.post('/sync-from-archive', requireRole(...GM_ROLES), async (req, res, next) => {
  try {
    let createdCount = 0;

    // 1. من الأوامر النشطة (FilmSpec + Order)
    const specs = await FilmSpec.find({
      $or: [
        { outer_recipe: { $ne: '' } },
        { mid_recipe: { $ne: '' } },
        { inner_recipe: { $ne: '' } },
      ],
    })
      .populate('order_id')
      .limit(400)
      .lean();

    for (const sp of specs) {
      const ord = sp.order_id;
      if (!ord) continue;
      const exists = await FilmRecipe.findOne({
        order_code_ref: ord.order_code,
        product_name: ord.product_name,
      });
      if (exists) continue;
      await FilmRecipe.create({
        recipe_code: `ORD-${ord.order_code}`,
        order_code_ref: ord.order_code,
        fiscal_year: ord.fiscal_year,
        customer_name: ord.customer_name_snapshot || '',
        product_name: ord.product_name,
        material_type: sp.material_type || '',
        width_spec: sp.width_spec || '',
        thickness_spec: sp.thickness_text || (sp.thickness_micron ? String(sp.thickness_micron) : ''),
        film_color: sp.film_color || '',
        recipe_title: 'خلطة من أمر التشغيل',
        outer_recipe: sp.outer_recipe || '',
        outer_batches: sp.outer_batches || '',
        outer_feed_ratio: sp.outer_feed_ratio || '',
        mid_recipe: sp.mid_recipe || '',
        mid_batches: sp.mid_batches || '',
        mid_feed_ratio: sp.mid_feed_ratio || '',
        inner_recipe: sp.inner_recipe || '',
        inner_batches: sp.inner_batches || '',
        inner_feed_ratio: sp.inner_feed_ratio || '',
        raw_materials_weights: sp.raw_materials_weights || '',
        notes: sp.film_notes || '',
        source: 'ORDER_SYNC',
        created_by: req.user.id,
        created_by_name: req.user.full_name || req.user.username,
      });
      createdCount++;
    }

    // 2. من ArchiveOrder (أحدث 400 أمر يحتوي على خلطة)
    const archives = await ArchiveOrder.find({
      $or: [
        { 'film.outer_recipe': { $ne: '' } },
        { 'film.mid_recipe': { $ne: '' } },
        { 'film.inner_recipe': { $ne: '' } },
      ],
    })
      .sort({ fiscal_year: -1, order_number: -1 })
      .limit(400)
      .lean();

    for (const a of archives) {
      const ref = String(a.order_number);
      const exists = await FilmRecipe.findOne({
        order_code_ref: ref,
        product_name: a.order_name,
      });
      if (exists) continue;
      await FilmRecipe.create({
        recipe_code: `ARC-${a.fiscal_year}-${ref}`,
        order_code_ref: ref,
        fiscal_year: a.fiscal_year,
        customer_name: a.customer_name || '',
        product_name: a.order_name || 'طلبية أرشيف',
        material_type: a.film?.material_type || '',
        width_spec: a.film?.width || '',
        thickness_spec: a.film?.thickness || '',
        film_color: a.film?.color || '',
        recipe_title: `خلطة أرشيف ${a.fiscal_year}`,
        outer_recipe: a.film?.outer_recipe || '',
        outer_batches: a.film?.outer_batches || '',
        outer_feed_ratio: a.film?.outer_feed_ratio || '',
        mid_recipe: a.film?.mid_recipe || '',
        mid_batches: a.film?.mid_batches || '',
        mid_feed_ratio: a.film?.mid_feed_ratio || '',
        inner_recipe: a.film?.inner_recipe || '',
        inner_batches: a.film?.inner_batches || '',
        inner_feed_ratio: a.film?.inner_feed_ratio || '',
        raw_materials_weights: a.film?.raw_materials_weights || '',
        notes: a.film?.notes || '',
        source: 'ARCHIVE_SYNC',
        created_by: req.user.id,
        created_by_name: req.user.full_name || req.user.username,
      });
      createdCount++;
    }

    await notifyAll({
      user: req.user,
      category: 'RECIPE',
      action: 'SYNC',
      title: `مزامنة ${createdCount} خلطة فيلم من الأرشيف والأوامر`,
      message: 'أرشيف خلطات الفيلم المعتمد',
      target_path: '/film-recipes',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER'],
    });
    res.json({ ok: true, synced: createdCount });
  } catch (err) {
    next(err);
  }
});

export default router;
