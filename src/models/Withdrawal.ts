import mongoose, { Document, Schema } from 'mongoose';

export interface IWithdrawal extends Document {
  userId: mongoose.Types.ObjectId;
  symbol: string;
  amount: number;
  fee: number;
  total: number;
  method: 'wallet' | 'bank' | 'card';
  address?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string;
  processedAt?: Date;
  transactionHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const WithdrawalSchema = new Schema<IWithdrawal>({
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
  amount: { 
    type: Number, 
    required: true,
    min: 0 
  },
  fee: { 
    type: Number, 
    required: true,
    min: 0 
  },
  total: { 
    type: Number, 
    required: true,
    min: 0 
  },
  method: { 
    type: String, 
    enum: ['wallet', 'bank', 'card'],
    required: true 
  },
  address: { 
    type: String, 
    required: false 
  },
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending' 
  },
  adminNotes: { 
    type: String, 
    default: null 
  },
  processedAt: { 
    type: Date, 
    default: null 
  },
  transactionHash: { 
    type: String, 
    default: null 
  }
}, {
  timestamps: true
});

// Index for efficient queries
WithdrawalSchema.index({ userId: 1 });
WithdrawalSchema.index({ status: 1 });
WithdrawalSchema.index({ createdAt: -1 });

export default mongoose.model<IWithdrawal>('Withdrawal', WithdrawalSchema);

