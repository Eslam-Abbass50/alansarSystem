import mongoose from 'mongoose';
import crypto from 'crypto';

const fingerprintDeviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    device_serial: { type: String, trim: true, default: '' },
    brand: {
      type: String,
      enum: ['ZKTECO', 'HIKVISION', 'ANVIZ', 'GENERIC'],
      default: 'ZKTECO',
    },
    ip_address: { type: String, trim: true, default: '192.168.1.201' },
    port: { type: Number, default: 4370 },
    location: { type: String, trim: true, default: 'بوابة المصنع الرئيسية' },
    sync_mode: {
      type: String,
      enum: ['BRIDGE_AGENT', 'ADMS_PUSH', 'FILE_IMPORT'],
      default: 'BRIDGE_AGENT',
    },
    api_token: {
      type: String,
      default: () => crypto.randomBytes(20).toString('hex'),
      unique: true,
    },
    is_active: { type: Boolean, default: true },
    last_sync_at: { type: Date, default: null },
    last_sync_count: { type: Number, default: 0 },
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

export const FingerprintDevice = mongoose.model('FingerprintDevice', fingerprintDeviceSchema);
export default FingerprintDevice;
