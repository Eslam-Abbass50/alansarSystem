import mongoose from 'mongoose';

const leaveRequestSchema = new mongoose.Schema(
  {
    employee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    leave_type: {
      type: String,
      enum: ['ANNUAL', 'SICK', 'CASUAL', 'UNPAID', 'PERMISSION'],
      default: 'ANNUAL',
    },
    start_date: { type: String, required: true }, // YYYY-MM-DD
    end_date: { type: String, required: true },   // YYYY-MM-DD
    days_count: { type: Number, default: 1, min: 0 },
    hours_count: { type: Number, default: 0, min: 0 },
    reason: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    approved_by_name: { type: String, trim: true, default: '' },
    approved_at: { type: Date, default: null },
    notes: { type: String, trim: true, default: '' },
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

export const LeaveRequest = mongoose.model('LeaveRequest', leaveRequestSchema);
export default LeaveRequest;
