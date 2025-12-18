import mongoose, { Document, Schema } from 'mongoose';

export interface IUserDepositAddress extends Document {
  userId: mongoose.Types.ObjectId;
  symbol: string;
  address: string;
  addressIndex?: number; // For HD wallets
  qrCode?: string; // Base64 QR code
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserDepositAddressSchema = new Schema<IUserDepositAddress>({
  userId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  symbol: { 
    type: String, 
    required: true,
    uppercase: true 
  },
  address: { 
    type: String, 
    required: true 
  },
  addressIndex: { 
    type: Number, 
    default: 0 
  },
  qrCode: { 
    type: String, 
    required: false 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  }
}, {
  timestamps: true
});

// Index for efficient queries
UserDepositAddressSchema.index({ userId: 1, symbol: 1 });
UserDepositAddressSchema.index({ address: 1 });

export default mongoose.model<IUserDepositAddress>('UserDepositAddress', UserDepositAddressSchema);

