import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  firstName: string;
  lastName: string;
  email: string;
  password: string | null;
  isVerified: boolean; // hashed
  verificationCode: string | null;
  verificationExpires: Date | null;
  phone?: string;
  address?: string;
  profilePicture?: string;
  lastLogin?: Date;
  kycStatus?: 'not_started' | 'pending' | 'verified' | 'failed';
  recentActivity?: Array<{
    type: string;
    description: string;
    date: string;
  }>;
  role?: 'user' | 'admin';
}

const UserSchema = new Schema<IUser>({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: false, default: null },
  isVerified: { type: Boolean, default: false },
  verificationCode: { type: String, default: null, required: false },
  verificationExpires: { type: Date, default: null, required: false },
  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  profilePicture: { type: String, default: '' },
  lastLogin: { type: Date, default: Date.now },
  kycStatus: { 
    type: String, 
    enum: ['not_started', 'pending', 'verified', 'failed'], 
    default: 'not_started' 
  },
  recentActivity: [{
    type: { type: String, required: true },
    description: { type: String, required: true },
    date: { type: String, required: true }
  }],
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, {
  timestamps: true
});

export default mongoose.model<IUser>('User', UserSchema);
