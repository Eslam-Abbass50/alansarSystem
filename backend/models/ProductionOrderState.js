import mongoose from 'mongoose';

export const PROD_STAGES = ['FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING'];
export const JOB_TYPES = ['INTERNAL', 'EXTERNAL_INBOUND', 'EXTERNAL_OUTBOUND'];
export const TRACKING_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'AWAITING_HANDOVER', 'COMPLETED'];
export const DECISION_STATUSES = ['PENDING_DECISION', 'ROUTED'];
export const OUTPUT_TYPES = ['UNDECIDED', 'ROLLS', 'CUT_BAGS'];

const stageProgressSchema = new mongoose.Schema(
  {
    stage: { type: String, enum: PROD_STAGES, required: true },
    is_required: { type: Boolean, default: false },
    sequence_order: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['NOT_STARTED', 'IN_PROGRESS', 'AWAITING_HANDOVER', 'COMPLETED', 'SKIPPED'],
      default: 'NOT_STARTED',
    },
    input_qty_kg: { type: Number, default: 0, min: 0 },
    produced_qty_kg: { type: Number, default: 0, min: 0 },
    waste_qty_kg: { type: Number, default: 0, min: 0 },
    handed_over_qty_kg: { type: Number, default: 0, min: 0 },
    accepted_in_qty_kg: { type: Number, default: 0, min: 0 },
    remaining_qty_kg: { type: Number, default: 0, min: 0 },
    awaiting_transfer_qty_kg: { type: Number, default: 0, min: 0 },
    is_manually_completed: { type: Boolean, default: false },
    started_at: { type: Date, default: null },
    completed_at: { type: Date, default: null },
    last_activity_at: { type: Date, default: null },
  },
  { _id: false }
);

const productionOrderStateSchema = new mongoose.Schema(
  {
    order_source: {
      type: String,
      enum: ['ORDER', 'ARCHIVE', 'EXTERNAL_STANDALONE'],
      default: 'ORDER',
    },
    order_ref_id: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    order_code: { type: String, required: true, trim: true, index: true },
    fiscal_year: { type: Number, default: () => new Date().getFullYear(), index: true },
    line_type: { type: String, default: 'STACK' },
    order_date: { type: Date, default: Date.now, index: true },
    customer_name: { type: String, default: '', trim: true, index: true },
    product_name: { type: String, required: true, trim: true },
    material_type: { type: String, default: '', trim: true },
    specs_summary: { type: String, default: '', trim: true },

    job_type: {
      type: String,
      enum: JOB_TYPES,
      default: 'INTERNAL',
      index: true,
    },
    decision_status: {
      type: String,
      enum: DECISION_STATUSES,
      default: 'ROUTED',
      index: true,
    },
    decision_by_name: { type: String, default: '', trim: true },
    decision_at: { type: Date, default: null },
    output_type: {
      type: String,
      enum: OUTPUT_TYPES,
      default: 'UNDECIDED',
      index: true,
    },
    external_source: { type: String, default: '', trim: true },
    external_material: { type: String, default: '', trim: true },

    ordered_qty_kg: { type: Number, required: true, min: 0 },
    required_stages: { type: [String], default: [] },
    stages: { type: [stageProgressSchema], default: [] },

    overall_status: {
      type: String,
      enum: TRACKING_STATUSES,
      default: 'NOT_STARTED',
      index: true,
    },
    current_stage: { type: String, default: 'FILM' },
    total_final_good_kg: { type: Number, default: 0, min: 0 },
    total_waste_kg: { type: Number, default: 0, min: 0 },
    remaining_final_kg: { type: Number, default: 0, min: 0 },

    notes: { type: String, default: '', trim: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    updated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    last_movement_at: { type: Date, default: null, index: true },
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

productionOrderStateSchema.index(
  { order_source: 1, order_ref_id: 1 },
  {
    unique: true,
    partialFilterExpression: { order_ref_id: { $type: 'objectId' } },
  }
);
productionOrderStateSchema.index({ created_at: -1 });
productionOrderStateSchema.index({ 'stages.stage': 1, 'stages.is_required': 1 });

export const ProductionOrderState = mongoose.model('ProductionOrderState', productionOrderStateSchema);
export default ProductionOrderState;
