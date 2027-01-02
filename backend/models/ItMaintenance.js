import mongoose from 'mongoose';

const itMaintenanceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['PREVENTIVE', 'NETWORK', 'CCTV', 'BIOMETRIC', 'BACKUP', 'PRINTER', 'SECURITY', 'SERVER'],
      default: 'PREVENTIVE',
    },
    frequency: {
      type: String,
      enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'],
      default: 'MONTHLY',
    },
    asset_name: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    next_due_date: { type: String, required: true, index: true }, // YYYY-MM-DD
    last_done_date: { type: String, default: '' },
    last_done_by: { type: String, default: '' },
    status: {
      type: String,
      enum: ['SCHEDULED', 'DUE', 'OVERDUE', 'COMPLETED'],
      default: 'SCHEDULED',
    },
    checklist_notes: { type: String, default: '', trim: true },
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

export const ItMaintenance = mongoose.model('ItMaintenance', itMaintenanceSchema);
export default ItMaintenance;
