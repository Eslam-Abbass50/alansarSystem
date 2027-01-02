import mongoose from 'mongoose';

const itBackupLogSchema = new mongoose.Schema(
  {
    backup_date: { type: String, default: () => new Date().toISOString().slice(0, 10), index: true },
    target_name: { type: String, required: true, trim: true }, // مثال: قاعدة بيانات ERP / أجهزة الكاميرات / سيرفر الملفات
    backup_type: {
      type: String,
      enum: ['FULL', 'INCREMENTAL', 'DATABASE', 'CONFIG'],
      default: 'DATABASE',
    },
    storage_location: { type: String, default: '', trim: true }, // مثال: Google Drive / External HDD / NAS
    size_mb: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['SUCCESS', 'WARNING', 'FAILED'],
      default: 'SUCCESS',
    },
    verified: { type: Boolean, default: false },
    performed_by_name: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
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

export const ItBackupLog = mongoose.model('ItBackupLog', itBackupLogSchema);
export default ItBackupLog;
