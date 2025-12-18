import mongoose, { Document, Schema } from 'mongoose';

export interface IKYC extends Document {
  userId: mongoose.Types.ObjectId;
  country: string;
  idType: 'national_id' | 'passport' | 'driver_license' | 'residence_permit' | 'military_id';
  idFrontImage: string;
  idBackImage?: string;
  faceImages: string[];
  status: 'not_started' | 'pending' | 'approved' | 'rejected' | 'verified' | 'failed';
  submittedAt?: Date;
  verifiedAt?: Date;
  rejectedAt?: Date;
  rejectionReason?: string;
  adminNotes?: string;
  verificationScore?: number;
  isActive: boolean;
}

const KYCSchema = new Schema<IKYC>({
  userId: { 
    type: Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    unique: true 
  },
  country: { 
    type: String, 
    required: true 
  },
  idType: { 
    type: String, 
    enum: ['national_id', 'passport', 'driver_license', 'residence_permit', 'military_id'],
    required: true 
  },
  idFrontImage: { 
    type: String, 
    required: true 
  },
  idBackImage: { 
    type: String, 
    required: false 
  },
  faceImages: [{ 
    type: String, 
    required: true 
  }],
  status: { 
    type: String, 
    enum: ['not_started', 'pending', 'approved', 'rejected', 'verified', 'failed'],
    default: 'not_started'
  },
  submittedAt: { 
    type: Date, 
    default: null 
  },
  verifiedAt: { 
    type: Date, 
    default: null 
  },
  rejectedAt: { 
    type: Date, 
    default: null 
  },
  rejectionReason: { 
    type: String, 
    default: null 
  },
  adminNotes: { 
    type: String, 
    default: null 
  },
  verificationScore: { 
    type: Number, 
    min: 0, 
    max: 100, 
    default: null 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  }
}, {
  timestamps: true
});

// Index for efficient queries
KYCSchema.index({ userId: 1 });
KYCSchema.index({ status: 1 });
KYCSchema.index({ submittedAt: -1 });

export default mongoose.model<IKYC>('KYC', KYCSchema); 