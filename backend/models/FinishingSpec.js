import mongoose from 'mongoose';

const finishingSpecSchema = new mongoose.Schema(
  {
    order_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    // السليتر
    slit_unit_width_cm: { type: String, default: '' },
    slit_unwind_dir: { type: String, default: '' },
    slit_target_meters: { type: String, default: '' },
    slit_target_wt_or_od: { type: String, default: '' }, // الوزن السليتر / القطر الخارجي
    slit_weight_type: { type: String, default: '' }, // قائم / صافي
    slit_core_inner_diam: { type: String, default: '' }, // قطر الكور الداخلي
    slit_core_deduction: { type: String, default: '' }, // خصم الكور السليتر
    slit_notes: { type: String, default: '' },
    // التقطيع
    seal_type: { type: String, default: '' },
    bag_shape: { type: String, default: '' }, // شكل المنتج
    bag_length_cm: { type: String, default: '' }, // طول الكيس
    bag_width_cm: { type: String, default: '' }, // عرض الكيس
    cut_dimensions: { type: String, default: '' }, // مقاس التفصيل
    sack_or_box_weight_kg: { type: String, default: '' }, // وزن الشيكارة / الكرتونة
    cutting_notes: { type: String, default: '' },
    warehouse_notes: { type: String, default: '' },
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

export const FinishingSpec = mongoose.model('FinishingSpec', finishingSpecSchema);
export default FinishingSpec;
