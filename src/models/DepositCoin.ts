import mongoose, { Document, Schema } from 'mongoose';

export interface IDepositCoin extends Document {
  symbol: string;
  name: string;
  icon?: string; // URL or icon identifier
  minDeposit: number;
  fee: number; // percentage fee (e.g., 0.1 for 0.1%)
  methods: string[]; // ['wallet', 'bank', 'card']
  address?: string; // wallet address for crypto
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DepositCoinSchema = new Schema<IDepositCoin>({
  symbol: { 
    type: String, 
    required: true, 
    unique: true,
    uppercase: true 
  },
  name: { 
    type: String, 
    required: true 
  },
  icon: { 
    type: String, 
    required: false 
  },
  minDeposit: { 
    type: Number, 
    required: true,
    min: 0 
  },
  fee: { 
    type: Number, 
    required: true,
    min: 0,
    max: 100 
  },
  methods: [{ 
    type: String, 
    enum: ['wallet', 'bank', 'card'] 
  }],
  address: { 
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
DepositCoinSchema.index({ symbol: 1 });
DepositCoinSchema.index({ isActive: 1 });

export default mongoose.model<IDepositCoin>('DepositCoin', DepositCoinSchema);

