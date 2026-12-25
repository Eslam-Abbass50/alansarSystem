import mongoose from 'mongoose';
import { PROD_STAGES } from './ProductionOrderState.js';

const auditEntrySchema = new mongoose.Schema(
  {
    edited_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    edited_by_name: { type: String, default: '' },
    edited_at: { type: Date, default: Date.now },
    action: { type: String, default: 'UPDATE' }, // CREATE | UPDATE | APPROVE | UNAPPROVE
    prev_produced_kg: { type: Number, default: 0 },
    prev_waste_kg: { type: Number, default: 0 },
    new_produced_kg: { type: Number, default: 0 },
    new_waste_kg: { type: Number, default: 0 },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const productionShiftEntrySchema = new mongoose.Schema(
  {
    state_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrderState',
      required: true,
      index: true,
    },
    order_code: { type: String, required: true, trim: true, index: true },
    customer_name: { type: String, default: '', trim: true },
    product_name: { type: String, default: '', trim: true },
    material_type: { type: String, default: '', trim: true },
    job_type: {
      type: String,
      enum: ['INTERNAL', 'EXTERNAL_INBOUND', 'EXTERNAL_OUTBOUND'],
      default: 'INTERNAL',
    },

    stage: { type: String, enum: PROD_STAGES, required: true, index: true },
    shift_number: { type: Number, enum: [1, 2, 3], required: true, index: true },
    production_date: { type: String, required: true, index: true }, // YYYY-MM-DD

    // يتم حفظ الإنتاج السليم والهالك كقيمتين منفصلتين تماماً
    produced_qty_kg: { type: Number, required: true, min: 0 },
    waste_qty_kg: { type: Number, default: 0, min: 0 },
    waste_reason: { type: String, default: '', trim: true },

    machine_code: { type: String, default: '', trim: true },
    operator_name: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },

    recorded_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recorded_by_name: { type: String, required: true, trim: true },

    override_exceed_qty: { type: Boolean, default: false },
    is_approved: { type: Boolean, default: false, index: true },
    approved_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approved_by_name: { type: String, default: '' },
    approved_at: { type: Date, default: null },

    // مفتاح لمنع تكرار الإرسال أو الخصم المزدوج
    idempotency_key: { type: String, trim: true },
    audit_history: { type: [auditEntrySchema], default: [] },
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

productionShiftEntrySchema.index({ idempotency_key: 1 }, { unique: true, sparse: true });
productionShiftEntrySchema.index({ production_date: -1, stage: 1, shift_number: 1 });
productionShiftEntrySchema.index({ state_id: 1, stage: 1, shift_number: 1 });

export const ProductionShiftEntry = mongoose.model('ProductionShiftEntry', productionShiftEntrySchema);
export default ProductionShiftEntry;
