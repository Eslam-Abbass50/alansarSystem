import { Router } from 'express';
import { FilmPlan } from '../models/FilmPlan.js';
import { FilmRecipe } from '../models/FilmRecipe.js';
import { auth, requireRole } from '../middleware/auth.js';
import { notifyAll } from '../utils/notificationHub.js';

const router = Router();
router.use(auth);

const PLAN_MANAGERS = ['FACTORY_GM', 'ADMIN', 'PRODUCTION_MANAGER', 'PLANNER'];

async function resolveSelectedRecipe(recipeId) {
  if (!recipeId) return null;
  const r = await FilmRecipe.findById(recipeId).lean();
  if (!r) return null;
  return {
    recipe_title: r.recipe_title || 'خلطة معتمدة',
    outer_recipe: r.outer_recipe || '',
    outer_batches: r.outer_batches || '',
    outer_feed_ratio: r.outer_feed_ratio || '',
    mid_recipe: r.mid_recipe || '',
    mid_batches: r.mid_batches || '',
    mid_feed_ratio: r.mid_feed_ratio || '',
    inner_recipe: r.inner_recipe || '',
    inner_batches: r.inner_batches || '',
    inner_feed_ratio: r.inner_feed_ratio || '',
    raw_materials_weights: r.raw_materials_weights || '',
    approved_by_gm: r.updated_by_name || r.created_by_name || 'مدير عام المصنع',
  };
}

// GET /api/planning
router.get('/', async (req, res, next) => {
  try {
    const { status, machine_code } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (machine_code) filter.machine_code = machine_code;

    const items = await FilmPlan.find(filter)
      .populate('recipe_id', 'recipe_code recipe_title outer_recipe mid_recipe inner_recipe is_approved')
      .sort({ priority: 1, seq: 1, created_at: -1 });
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// POST /api/planning — مدير الإنتاج أو مدير عام المصنع يضع الخطة ويختار الخلطة من أرشيف الخلطات
router.post('/', requireRole(...PLAN_MANAGERS), async (req, res, next) => {
  try {
    const count = await FilmPlan.countDocuments();
    const body = { ...req.body };

    if (body.recipe_id) {
      const snapshot = await resolveSelectedRecipe(body.recipe_id);
      if (!snapshot) return res.status(400).json({ error: 'الخلطة المختارة غير موجودة في أرشيف الخلطات' });
      body.selected_recipe = snapshot;
    }

    const item = await FilmPlan.create({
      seq: count + 1,
      ...body,
      created_by: req.user.id,
      created_by_name: req.user.full_name || req.user.username,
    });
    await notifyAll({
      user: req.user,
      category: 'PLAN',
      action: 'CREATE',
      title: `إضافة أمر #${item.order_number_ref} إلى خطة الفيلم`,
      message: `${item.product_name}${item.selected_recipe ? ` • الخلطة: ${item.selected_recipe.outer_recipe || item.selected_recipe.recipe_title}` : ''}`,
      target_path: '/film-plan',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.status(201).json(item);
  } catch (err) {
    next(err);
  }
});

// PUT /api/planning/:id — تحديث الحالة / الماكينة / الأولوية / الخلطة المختارة
router.put('/:id', requireRole(...PLAN_MANAGERS), async (req, res, next) => {
  try {
    const body = { ...req.body };
    if (body.recipe_id) {
      const snapshot = await resolveSelectedRecipe(body.recipe_id);
      if (snapshot) body.selected_recipe = snapshot;
    }
    const updated = await FilmPlan.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: 'Plan item not found' });
    await notifyAll({
      user: req.user,
      category: 'PLAN',
      action: 'UPDATE',
      title: `تحديث خطة الفيلم للأمر #${updated.order_number_ref}`,
      message: `${updated.product_name} — الحالة: ${updated.status}`,
      target_path: '/film-plan',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/planning/:id
router.delete('/:id', requireRole(...PLAN_MANAGERS), async (req, res, next) => {
  try {
    const deleted = await FilmPlan.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Plan item not found' });
    await notifyAll({
      user: req.user,
      category: 'PLAN',
      action: 'DELETE',
      title: `حذف بند من خطة الفيلم (#${deleted.order_number_ref})`,
      message: deleted.product_name,
      target_path: '/film-plan',
      allowed_roles: ['FACTORY_GM', 'PRODUCTION_MANAGER', 'WAREHOUSE_MANAGER'],
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
