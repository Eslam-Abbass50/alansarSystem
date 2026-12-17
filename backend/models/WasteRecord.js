import mongoose from 'mongoose';
import { wastePercentage, orderVariance, varianceType } from '../utils/calculations.js';

const wasteRecordSchema = new mongoose.Schema(
  {
    fiscal_year: { type: Number, default: () => new Date().getFullYear() },
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    order_number_ref: { type: String, required: true, trim: true }, // رقم أمر الشغل
    order_date: { type: Date, default: null },
    customer_name: { type: String, default: '' },
    product_name: { type: String, default: '' },
    ordered_qty_kg: { type: Number, required: true, min: 0 }, // الكمية المطلوبة
    material_type: { type: String, default: '' }, // نوع المنتج
    width_spec: { type: String, default: '' }, // العرض
    colors_count: { type: String, default: '' }, // عدد الألوان
    actual_production_kg: { type: Number, default: 0, min: 0 }, // الإنتاج الفعلي

    // أعمدة الهالك الستة في شيت "معرفة الهالك"
    waste_film_kg: { type: Number, default: 0, min: 0 },
    waste_print_stack_kg: { type: Number, default: 0, min: 0 },
    waste_cutting_kg: { type: Number, default: 0, min: 0 },
    waste_slitter_kg: { type: Number, default: 0, min: 0 },
    waste_center_kg: { type: Number, default: 0, min: 0 },
    waste_lamination_kg: { type: Number, default: 0, min: 0 },

    // حقول محسوبة تلقائياً
    total_waste_kg: { type: Number, default: 0 }, // Q = K+L+M+N+O+P
    waste_percentage: { type: Number, default: 0 },
    variance_kg: { type: Number, default: 0 }, // R = (Q + J) - F (العجز أو الزيادة)
    variance_type: {
      type: String,
      enum: ['OVER_PRODUCTION', 'SHORTAGE', 'EXACT'],
      default: 'EXACT',
    },
    notes: { type: String, default: '' },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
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

wasteRecordSchema.pre('validate', function () {
  const totalWaste =
    (Number(this.waste_film_kg) || 0) +
    (Number(this.waste_print_stack_kg) || 0) +
    (Number(this.waste_cutting_kg) || 0) +
    (Number(this.waste_slitter_kg) || 0) +
    (Number(this.waste_center_kg) || 0) +
    (Number(this.waste_lamination_kg) || 0);
  this.total_waste_kg = +totalWaste.toFixed(3);
  const actual = Number(this.actual_production_kg) || 0;
  const ordered = Number(this.ordered_qty_kg) || 0;
  this.waste_percentage = +wastePercentage(totalWaste, actual).toFixed(2);
  const v = orderVariance(actual, totalWaste, ordered);
  this.variance_kg = +v.toFixed(3);
  this.variance_type = varianceType(v);
});

wasteRecordSchema.index({ fiscal_year: 1, order_number_ref: 1 });

export const WasteRecord = mongoose.model('WasteRecord', wasteRecordSchema);
export default WasteRecord;
