import mongoose from 'mongoose';

const selectedRecipeSchema = new mongoose.Schema(
  {
    recipe_title: { type: String, default: '' },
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
    approved_by_gm: { type: String, default: '' },
  },
  { _id: false }
);

const filmPlanSchema = new mongoose.Schema(
  {
    seq: { type: Number, default: 1 },
    source_type: { type: String, enum: ['ORDER', 'ARCHIVE', 'MANUAL'], default: 'MANUAL' },
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    fiscal_year: { type: Number, default: () => new Date().getFullYear() },
    order_number_ref: { type: String, required: true, trim: true },
    order_date: { type: Date, default: null },
    delivery_date: { type: Date, default: null },
    customer_name: { type: String, default: '' },
    product_name: { type: String, default: '' },
    ordered_qty_kg: { type: Number, default: 0 },
    material_type: { type: String, default: '' },
    film_color: { type: String, default: '' },
    width_spec: { type: String, default: '' },
    thickness_spec: { type: String, default: '' },
    machine_code: { type: String, default: '' },
    shift_date: { type: Date, default: () => new Date() },
    priority: { type: Number, default: 10 },
    is_urgent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['QUEUED', 'RUNNING', 'COMPLETED', 'HOLD'],
      default: 'QUEUED',
    },

    // الخلطة المختارة من أرشيف خلطات مدير عام المصنع
    recipe_id: { type: mongoose.Schema.Types.ObjectId, ref: 'FilmRecipe', default: null },
    selected_recipe: { type: selectedRecipeSchema, default: null },

    notes: { type: String, default: '' },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    created_by_name: { type: String, default: '' },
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

filmPlanSchema.index({ status: 1, priority: 1, created_at: -1 });

export const FilmPlan = mongoose.model('FilmPlan', filmPlanSchema);
export default FilmPlan;
