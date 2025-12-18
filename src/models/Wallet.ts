import mongoose, { Document, Schema } from 'mongoose';

export interface IWallet extends Document {
  userId: Schema.Types.ObjectId;
  total: number;
  available: number;
  inTrade: number;
  updatedAt?: Date;
}

const WalletSchema = new Schema<IWallet>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  total: { type: Number, default: 0 },
  available: { type: Number, default: 0 },
  inTrade: { type: Number, default: 0 },
}, { timestamps: true });

WalletSchema.index({ userId: 1 });

export default mongoose.model<IWallet>('Wallet', WalletSchema);
