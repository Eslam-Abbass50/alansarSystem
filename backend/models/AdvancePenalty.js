import mongoose from 'mongoose';

const advancePenaltySchema = new mongoose.Schema(
  {
    employee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    month: { type: String, required: true, index: true }, // YYYY-MM
    type: {
      type: String,
      enum: ['ADVANCE', 'DEDUCTION', 'BONUS'],
      required: true,
    },
    amount: { type: Number, required: true, min: 0 },
    date: { type: String, default: () => new Date().toISOString().slice(0, 10) },
    reason: { type: String, trim: true, default: '' },
    created_by_name: { type: String, trim: true, default: '' },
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

export const AdvancePenalty = mongoose.model('AdvancePenalty', advancePenaltySchema);
export default AdvancePenalty;
