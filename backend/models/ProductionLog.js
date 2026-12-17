import mongoose from 'mongoose';
import { netRollWeight } from '../utils/calculations.js';

const rollItemSchema = new mongoose.Schema(
  {
    gross_kg: { type: Number, default: 0 },
    core_kg: { type: Number, default: 0 },
    net_kg: { type: Number, default: 0 },
  },
  { _id: false }
);

const productionLogSchema = new mongoose.Schema(
  {
    order_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    order_code_ref: { type: String, default: '' }, // لدعم الربط برقم الأمر حتى للأرشيف
    fiscal_year: { type: Number, default: () => new Date().getFullYear() },
    stage: {
      type: String,
      required: true,
      enum: ['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING', 'WAREHOUSE'],
    },
    shift_date: { type: Date, required: true },
    shift_name: { type: String, default: '' },
    machine_code: { type: String, default: '' },
    operator_name: { type: String, default: '' },
    roll_or_lot_number: { type: String, default: '' }, // lot .N أنواع وأرقام الخامة

    // الرصيد المستلم والبكر (من شيتات الطباعة / التبطين / سليتر / التقطيع)
    received_balance_kg: { type: Number, default: 0 },
    received_printed_balance_kg: { type: Number, default: 0 }, // للتبطين
    rolls_count: { type: Number, default: 0 },
    rolls: { type: [rollItemSchema], default: [] }, // حتى 4-5 بكرات في الصف

    // الأوزان الإجمالية
    gross_weight_kg: { type: Number, required: true, min: 0 },
    core_weight_kg: { type: Number, default: 0, min: 0 },
    net_good_weight_kg: { type: Number, required: true, min: 0 },
    waste_weight_kg: { type: Number, default: 0, min: 0 },

    // تفصيل الهالك حسب القسم المسبب (مطابق لـ الطباعة/التبطين/سليتر/التقطيع/المخزن)
    waste_breakdown: {
      film_kg: { type: Number, default: 0 },
      film_lam_kg: { type: Number, default: 0 },
      print_kg: { type: Number, default: 0 },
      lamination_kg: { type: Number, default: 0 },
      slitter_kg: { type: Number, default: 0 },
      trim_kg: { type: Number, default: 0 }, // التعريش
      cutting_kg: { type: Number, default: 0 },
      center_kg: { type: Number, default: 0 },
      wrapper_kg: { type: Number, default: 0 }, // غلافة
    },

    // حقول خاصة بقسم الفيلم
    recipe_modified: { type: String, default: '' }, // الخلطة التي تم تعديلها
    modified_by: { type: String, default: '' }, // القائم بالتعديل

    // حقول خاصة بالطباعة
    inks_used: { type: String, default: '' }, // الأحبار المستخدمة
    cores_from_print: { type: String, default: '' }, // كور من الطباعة

    // حقول خاصة بالتقطيع
    sack_weight_kg: { type: Number, default: 0 },
    sacks_count: { type: Number, default: 0 },
    wrapper_weight_kg: { type: Number, default: 0 }, // وزن الغلافة
    cores_delivered_qty: { type: Number, default: 0 },
    cores_delivered_by: { type: String, default: '' },
    cores_received_by: { type: String, default: '' },

    // حقول خاصة بالمخزن (استلام المنتج النهائي / التحميل)
    warehouse_entry_type: { type: String, enum: ['RECEIVING', 'DISPATCH', ''], default: '' },
    unit_gross_weight_kg: { type: Number, default: 0 },
    unit_net_weight_kg: { type: Number, default: 0 },
    permit_number: { type: String, default: '' }, // رقم الإذن
    roll_weights_note: { type: String, default: '' }, // أوزان البكر

    // تسليم القسم التالي (Handover)
    handover: {
      target_dept: { type: String, default: '' },
      date: { type: Date, default: null },
      received_gross_kg: { type: Number, default: 0 },
      core_weight_kg: { type: Number, default: 0 },
      scale_weight_kg: { type: Number, default: 0 }, // وزن البسكول
      count: { type: Number, default: 0 },
      receiver_name: { type: String, default: '' },
      deliverer_name: { type: String, default: '' },
      shift_supervisor: { type: String, default: '' },
      dept_head: { type: String, default: '' },
    },

    notes: { type: String, default: '' },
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

productionLogSchema.pre('validate', function () {
  // إذا وُجدت بكرات تفصيلية ولم يُدخل الإجمالي يدوياً، احسب الإجمالي تلقائياً
  if (Array.isArray(this.rolls) && this.rolls.length > 0) {
    let gSum = 0;
    let cSum = 0;
    for (const r of this.rolls) {
      const g = Number(r.gross_kg) || 0;
      const c = Number(r.core_kg) || 0;
      r.net_kg = Math.max(0, +(g - c).toFixed(3));
      gSum += g;
      cSum += c;
    }
    if (!this.gross_weight_kg && gSum > 0) this.gross_weight_kg = +gSum.toFixed(3);
    if (!this.core_weight_kg && cSum > 0) this.core_weight_kg = +cSum.toFixed(3);
  }
  if ((this.net_good_weight_kg == null || this.net_good_weight_kg === 0) && this.gross_weight_kg != null) {
    this.net_good_weight_kg = Math.max(0, netRollWeight(this.gross_weight_kg, this.core_weight_kg || 0, 1));
  }
  // جمع تفصيل الهالك إن كان waste_weight_kg = 0
  if (this.waste_breakdown) {
    const wb = this.waste_breakdown;
    const sumW =
      (Number(wb.film_kg) || 0) +
      (Number(wb.film_lam_kg) || 0) +
      (Number(wb.print_kg) || 0) +
      (Number(wb.lamination_kg) || 0) +
      (Number(wb.slitter_kg) || 0) +
      (Number(wb.trim_kg) || 0) +
      (Number(wb.cutting_kg) || 0) +
      (Number(wb.center_kg) || 0) +
      (Number(wb.wrapper_kg) || 0);
    if (sumW > 0 && (!this.waste_weight_kg || this.waste_weight_kg === 0)) {
      this.waste_weight_kg = +sumW.toFixed(3);
    }
  }
});

productionLogSchema.index({ order_id: 1 });
productionLogSchema.index({ stage: 1, shift_date: -1 });
productionLogSchema.index({ order_code_ref: 1 });

export const ProductionLog = mongoose.model('ProductionLog', productionLogSchema);
export default ProductionLog;
