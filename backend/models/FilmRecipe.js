import mongoose from 'mongoose';

const recipeRevisionSchema = new mongoose.Schema(
  {
    changed_at: { type: Date, default: Date.now },
    changed_by_name: { type: String, default: '' },
    outer_recipe: { type: String, default: '' },
    outer_batches: { type: String, default: '' },
    outer_feed_ratio: { type: String, default: '' },
    mid_recipe: { type: String, default: '' },
    mid_batches: { type: String, default: '' },
    mid_feed_ratio: { type: String, default: '' },
    inner_recipe: { type: String, default: '' },
    inner_batches: { type: String, default: '' },
    inner_feed_ratio: { type: String, default: '' },
    raw_materials_weights: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const filmRecipeSchema = new mongoose.Schema(
  {
    recipe_code: { type: String, default: '', trim: true }, // كود مرجعي للخلطة
    order_code_ref: { type: String, default: '', trim: true }, // رقم أمر الشغل المرتبط إن وجد
    fiscal_year: { type: Number, default: () => new Date().getFullYear() },
    customer_name: { type: String, default: '', trim: true, index: true },
    product_name: { type: String, required: true, trim: true, index: true }, // اسم الطلبية
    material_type: { type: String, default: 'لو', trim: true },
    width_spec: { type: String, default: '' },
    thickness_spec: { type: String, default: '' },
    film_color: { type: String, default: '' },
    recipe_title: { type: String, default: 'خلطة أساسية معتمدة', trim: true },

    // الطبقات الثلاث + عدد الخلطات + نسب الدفع (يضعها مدير عام المصنع)
    outer_recipe: { type: String, default: '' },
    outer_batches: { type: String, default: '' },
    outer_feed_ratio: { type: String, default: '' },

    mid_recipe: { type: String, default: '' },
    mid_batches: { type: String, default: '' },
    mid_feed_ratio: { type: String, default: '' },

    inner_recipe: { type: String, default: '' },
    inner_batches: { type: String, default: '' },
    inner_feed_ratio: { type: String, default: '' },

    raw_materials_weights: { type: String, default: '' },
    notes: { type: String, default: '' },

    is_approved: { type: Boolean, default: true },
    version: { type: Number, default: 1 },
    source: { type: String, enum: ['MANUAL', 'ARCHIVE_SYNC', 'ORDER_SYNC'], default: 'MANUAL' },
    history: { type: [recipeRevisionSchema], default: [] },

    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    created_by_name: { type: String, default: '' },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updated_by_name: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

filmRecipeSchema.index({ product_name: 'text', customer_name: 'text', order_code_ref: 'text', outer_recipe: 'text' });

export const FilmRecipe = mongoose.model('FilmRecipe', filmRecipeSchema);
export default FilmRecipe;
