import mongoose from 'mongoose';

const qualityInstructionSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, default: '' },
    title: { type: String, required: true, trim: true },
    stage: {
      type: String,
      enum: ['GENERAL', 'FILM', 'PRINT', 'LAMINATION', 'SLITTER', 'CUTTING', 'WAREHOUSE'],
      default: 'GENERAL',
      index: true,
    },
    severity: {
      type: String,
      enum: ['STANDARD', 'IMPORTANT', 'CRITICAL'],
      default: 'IMPORTANT',
    },
    order_code_ref: { type: String, default: '', trim: true }, // اختياري لربط التعليمة بأمر محدد
    instructions: { type: String, required: true, trim: true },
    acceptance_criteria: { type: String, default: '', trim: true }, // معيار القبول والرفض
    is_active: { type: Boolean, default: true },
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

export const QualityInstruction = mongoose.model('QualityInstruction', qualityInstructionSchema);
export default QualityInstruction;
