import mongoose from 'mongoose';

const itAssetSchema = new mongoose.Schema(
  {
    asset_tag: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['PC', 'LAPTOP', 'PRINTER', 'NETWORK', 'CCTV', 'BIOMETRIC', 'SERVER', 'UPS', 'SCANNER', 'SOFTWARE', 'OTHER'],
      default: 'PC',
      index: true,
    },
    brand_model: { type: String, default: '', trim: true },
    serial_number: { type: String, default: '', trim: true },
    ip_address: { type: String, default: '', trim: true },
    mac_address: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    assigned_to: { type: String, default: '', trim: true },
    purchase_date: { type: String, default: '' },
    warranty_expiry: { type: String, default: '' },
    status: {
      type: String,
      enum: ['ACTIVE', 'IN_MAINTENANCE', 'SPARE', 'RETIRED'],
      default: 'ACTIVE',
      index: true,
    },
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

export const ItAsset = mongoose.model('ItAsset', itAssetSchema);
export default ItAsset;
