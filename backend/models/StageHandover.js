import mongoose from 'mongoose';

const HANDOVER_POINTS = ['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING', 'WAREHOUSE', 'EXTERNAL'];

const stageHandoverSchema = new mongoose.Schema(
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

    from_stage: { type: String, enum: HANDOVER_POINTS, required: true, index: true },
    to_stage: { type: String, enum: HANDOVER_POINTS, required: true, index: true },

    transfer_date: { type: String, required: true, index: true }, // YYYY-MM-DD
    shift_number: { type: Number, enum: [1, 2, 3], default: 1 },

    sent_qty_kg: { type: Number, required: true, min: 0 },
    received_qty_kg: { type: Number, default: 0, min: 0 },
    variance_qty_kg: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'DISCREPANCY', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },

    sent_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sent_by_name: { type: String, default: '', trim: true },
    received_by_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    received_by_name: { type: String, default: '', trim: true },
    sent_at: { type: Date, default: Date.now },
    accepted_at: { type: Date, default: null },
    notes: { type: String, default: '', trim: true },

    idempotency_key: { type: String, trim: true },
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

stageHandoverSchema.index({ idempotency_key: 1 }, { unique: true, sparse: true });
stageHandoverSchema.index({ to_stage: 1, status: 1 });
stageHandoverSchema.index({ from_stage: 1, status: 1 });

export const StageHandover = mongoose.model('StageHandover', stageHandoverSchema);
export default StageHandover;
