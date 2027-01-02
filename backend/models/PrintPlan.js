import mongoose from 'mongoose';

const printPlanSchema = new mongoose.Schema(
  {
    order_code_ref: { type: String, required: true, trim: true, index: true },
    line_type: { type: String, enum: ['CENTER', 'STACK'], default: 'CENTER' },
    customer_name: { type: String, default: '', trim: true },
    product_name: { type: String, required: true, trim: true },
    ordered_qty_kg: { type: Number, default: 0, min: 0 },
    colors_count: { type: String, default: '', trim: true },
    ink_colors: { type: String, default: '', trim: true },
    cylinder_circumference: { type: String, default: '', trim: true },
    print_type: { type: String, default: 'سطحي', trim: true }, // سطحي | عكسي
    machine_code: { type: String, default: '', trim: true },
    scheduled_date: { type: String, default: () => new Date().toISOString().slice(0, 10), index: true },
    priority: { type: Number, default: 10 },
    is_urgent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['QUEUED', 'RUNNING', 'COMPLETED', 'HOLD'],
      default: 'QUEUED',
      index: true,
    },
    quality_checked: { type: Boolean, default: false },
    quality_notes: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    created_by_name: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

printPlanSchema.index({ status: 1, priority: 1 });

export const PrintPlan = mongoose.model('PrintPlan', printPlanSchema);
export default PrintPlan;
