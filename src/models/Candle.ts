import mongoose, { Schema, Document } from 'mongoose';

export interface ICandle extends Document {
  symbol: string;
  interval: string;
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  createdAt: Date;
}

const CandleSchema = new Schema<ICandle>({
  symbol: { type: String, required: true, uppercase: true },
  interval: { type: String, required: true },
  time: { type: Number, required: true },
  open: { type: Number, required: true },
  high: { type: Number, required: true },
  low: { type: Number, required: true },
  close: { type: Number, required: true },
  volume: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// Compound index for efficient queries and uniqueness
CandleSchema.index({ symbol: 1, interval: 1, time: 1 }, { unique: true });

// Index for cleanup queries
CandleSchema.index({ createdAt: 1 });

// TTL index to automatically delete documents older than 3 months
CandleSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 }); // 90 days

export default mongoose.model<ICandle>('Candle', CandleSchema); 