import mongoose from 'mongoose';

const rawPunchSchema = new mongoose.Schema(
  {
    time: { type: Date, required: true },
    punch_type: { type: String, default: 'AUTO' }, // IN | OUT | AUTO
    verify_mode: { type: String, default: 'FP' },  // FP | FACE | CARD | MANUAL
    device_name: { type: String, default: '' },
  },
  { _id: false }
);

const attendanceLogSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    employee_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null, index: true },
    biometric_user_id: { type: String, trim: true, default: '', index: true },
    employee_name_snapshot: { type: String, trim: true, default: '' },
    department_snapshot: { type: String, trim: true, default: '' },
    device_id: { type: mongoose.Schema.Types.ObjectId, ref: 'FingerprintDevice', default: null },
    check_in: { type: Date, default: null },
    check_out: { type: Date, default: null },
    work_hours: { type: Number, default: 0 },
    late_minutes: { type: Number, default: 0 },
    early_leave_minutes: { type: Number, default: 0 },
    overtime_hours: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['PRESENT', 'LATE', 'ABSENT', 'LEAVE', 'HOLIDAY', 'HALF_DAY'],
      default: 'PRESENT',
      index: true,
    },
    source: {
      type: String,
      enum: ['DEVICE_PUSH', 'DEVICE_FILE', 'MANUAL', 'LEAVE_AUTO'],
      default: 'MANUAL',
    },
    raw_punches: { type: [rawPunchSchema], default: [] },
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

attendanceLogSchema.index({ date: 1, employee_id: 1 });
attendanceLogSchema.index({ date: 1, biometric_user_id: 1 });

export const AttendanceLog = mongoose.model('AttendanceLog', attendanceLogSchema);
export default AttendanceLog;
