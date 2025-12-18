import { Request, Response } from 'express';
import KYC from '../models/KYC';
import User from '../models/User';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { sendEmail } from '../utils/mailer';
import { getKYCSubmissionEmail } from '../utils/emailTemplates/kycSubmission';
import { getKYCApprovalEmail } from '../utils/emailTemplates/kycApproval';
import { getKYCRejectionEmail } from '../utils/emailTemplates/kycRejection';
import { AIVerificationService } from '../services/aiVerification';
import { EnhancedAIVerificationService } from '../services/enhancedAIVerification';

// Extend Request interface to include files
interface KYCRequest extends Request {
  files?: {
    documentImages?: Express.Multer.File[];
    faceImages?: Express.Multer.File[];
  };
  user?: any;
}

const aiVerification = new AIVerificationService();
const enhancedAIService = new EnhancedAIVerificationService();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads/kyc');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Upload middleware for different file types
export const uploadKYC = upload.fields([
  { name: 'documentImages', maxCount: 5 },
  { name: 'faceImages', maxCount: 5 }
]);

// Submit KYC application with automated verification
export const submitKYC = async (req: KYCRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const { firstName, lastName, country, idType, dateOfBirth } = req.body;

    // Validate required fields
    if (!firstName || !lastName || !country || !idType || !dateOfBirth) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if user already has a KYC submission
    const existingKYC = await KYC.findOne({ userId });
    if (existingKYC) {
      return res.status(400).json({ error: 'KYC already submitted' });
    }

    // Get uploaded files with proper type checking
    const documentImages = req.files?.documentImages ? 
      req.files.documentImages.map((file: Express.Multer.File) => file.path) : [];
    
    const faceImages = req.files?.faceImages ? 
      req.files.faceImages.map((file: Express.Multer.File) => file.path) : [];

    if (documentImages.length === 0 || faceImages.length === 0) {
      return res.status(400).json({ error: 'Document and face images are required' });
    }

    // Get user data for verification
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Perform enhanced verification with external API integration
    const verificationResult = await enhancedAIService.performEnhancedVerification(
      documentImages,
      faceImages,
      {
        firstName,
        lastName,
        email: user.email,
        country,
        idType
      }
    );

    // Determine status based on verification result
    let status: 'pending' | 'approved' | 'rejected' = 'pending';
    if (verificationResult.finalDecision === 'approved') {
      status = 'approved';
    } else if (verificationResult.finalDecision === 'rejected') {
      status = 'rejected';
    }

    // Create KYC record
    const kyc = new KYC({
      userId,
      firstName,
      lastName,
      country,
      idType,
      dateOfBirth,
      documentImages,
      faceImages,
      status,
      verificationResult: {
        internalAI: verificationResult.internalAI,
        externalAPI: verificationResult.externalAPI,
        combinedScore: verificationResult.combinedScore,
        finalDecision: verificationResult.finalDecision,
        reasoning: verificationResult.reasoning
      },
      submittedAt: new Date()
    });

    await kyc.save();

    // Update user KYC status
    await User.findByIdAndUpdate(userId, { kycStatus: status === 'approved' ? 'verified' : status === 'rejected' ? 'failed' : 'pending' });

    // Send appropriate email based on status
    if (status === 'approved') {
      await sendEmail(user.email, 'KYC Application Approved', getKYCApprovalEmail(user.firstName, user.lastName));
    } else if (status === 'rejected') {
      await sendEmail(user.email, 'KYC Application Status Update', getKYCRejectionEmail(user.firstName, user.lastName, verificationResult.reasoning.join(', ')));
    } else {
      await sendEmail(user.email, 'KYC Application Submitted', getKYCSubmissionEmail(user.firstName + ' ' + user.lastName, kyc._id.toString()));
    }

    res.status(201).json({
      message: 'KYC submitted successfully',
      status,
      verificationResult: {
        confidence: verificationResult.combinedScore,
        decision: verificationResult.finalDecision,
        reasoning: verificationResult.reasoning
      }
    });

  } catch (error) {
    console.error('KYC submission error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get KYC status for user
export const getKYCStatus = async (req: KYCRequest, res: Response) => {
  try {
    const userId = req.user?._id;
    if (!userId) {
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const kyc = await KYC.findOne({ userId }).select('-__v');
    const user = await User.findById(userId).select('kycStatus');

    if (!kyc) {
      return res.json({
        status: 'not_started',
        kyc: null
      });
    }

    res.json({
      status: user?.kycStatus || 'not_started',
      kyc: {
        id: kyc._id,
        country: kyc.country,
        idType: kyc.idType,
        status: kyc.status,
        submittedAt: kyc.submittedAt,
        verifiedAt: kyc.verifiedAt,
        rejectedAt: kyc.rejectedAt,
        rejectionReason: kyc.rejectionReason,
        verificationScore: kyc.verificationScore
      }
    });

  } catch (error) {
    console.error('Get KYC status error:', error);
    res.status(500).json({ message: 'Error fetching KYC status' });
  }
};

// Get KYC details (for admin)
export const getKYCById = async (req: KYCRequest, res: Response) => {
  try {
    const { id } = req.params;
    const kyc = await KYC.findById(id).populate('userId', 'firstName lastName email');
    
    if (!kyc) {
      return res.status(404).json({ message: 'KYC application not found' });
    }

    res.json({ kyc });

  } catch (error) {
    console.error('Get KYC by ID error:', error);
    res.status(500).json({ message: 'Error fetching KYC details' });
  }
};

// Get all KYC applications (for admin)
export const getAllKYC = async (req: KYCRequest, res: Response) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const filter: any = {};
    if (status && status !== 'all') {
      filter.status = status;
    }

    const kycList = await KYC.find(filter)
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await KYC.countDocuments(filter);

    res.json({
      kycList,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });

  } catch (error) {
    console.error('Get all KYC error:', error);
    res.status(500).json({ message: 'Error fetching KYC applications' });
  }
};

// Manual override for admin approval (for edge cases)
export const approveKYC = async (req: KYCRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const kyc = await KYC.findById(id);
    if (!kyc) {
      return res.status(404).json({ message: 'KYC application not found' });
    }

    if (kyc.status !== 'failed') {
      return res.status(400).json({ message: 'KYC application is not in failed status' });
    }

    // Update KYC status
    kyc.status = 'verified';
    kyc.verifiedAt = new Date();
    kyc.adminNotes = adminNotes || kyc.adminNotes || 'Manually approved by admin';
    kyc.verificationScore = 100;
    await kyc.save();

    // Update user KYC status
    await User.findByIdAndUpdate(kyc.userId, { kycStatus: 'verified' });

    // Send approval email
    try {
      const user = await User.findById(kyc.userId);
      if (user) {
        await sendEmail(user.email, 'KYC Application Approved', getKYCApprovalEmail(user.firstName, user.lastName));
      }
    } catch (emailError) {
      console.error('Failed to send KYC approval email:', emailError);
    }

    res.json({
      message: 'KYC application approved successfully',
      kyc: {
        id: kyc._id,
        status: kyc.status,
        verifiedAt: kyc.verifiedAt
      }
    });

  } catch (error) {
    console.error('Approve KYC error:', error);
    res.status(500).json({ message: 'Error approving KYC application' });
  }
};

// Manual override for admin rejection (for edge cases)
export const rejectKYC = async (req: KYCRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { rejectionReason, adminNotes } = req.body;

    if (!rejectionReason) {
      return res.status(400).json({ message: 'Rejection reason is required' });
    }

    const kyc = await KYC.findById(id);
    if (!kyc) {
      return res.status(404).json({ message: 'KYC application not found' });
    }

    if (kyc.status !== 'verified') {
      return res.status(400).json({ message: 'KYC application is not in verified status' });
    }

    // Update KYC status
    kyc.status = 'failed';
    kyc.rejectedAt = new Date();
    kyc.rejectionReason = rejectionReason;
    kyc.adminNotes = adminNotes || kyc.adminNotes || 'Manually rejected by admin';
    await kyc.save();

    // Update user KYC status
    await User.findByIdAndUpdate(kyc.userId, { kycStatus: 'failed' });

    // Send rejection email
    try {
      const user = await User.findById(kyc.userId);
      if (user) {
        await sendEmail(user.email, 'KYC Application Status Update', getKYCRejectionEmail(user.firstName, user.lastName, rejectionReason));
      }
    } catch (emailError) {
      console.error('Failed to send KYC rejection email:', emailError);
    }

    res.json({
      message: 'KYC application rejected successfully',
      kyc: {
        id: kyc._id,
        status: kyc.status,
        rejectedAt: kyc.rejectedAt,
        rejectionReason: kyc.rejectionReason
      }
    });

  } catch (error) {
    console.error('Reject KYC error:', error);
    res.status(500).json({ message: 'Error rejecting KYC application' });
  }
};

// Delete KYC application (admin only)
export const deleteKYC = async (req: KYCRequest, res: Response) => {
  try {
    const { id } = req.params;

    const kyc = await KYC.findById(id);
    if (!kyc) {
      return res.status(404).json({ message: 'KYC application not found' });
    }

    // Delete uploaded files
    const uploadDir = path.join(__dirname, '../../uploads/kyc');
    
    if (kyc.idFrontImage) {
      const frontPath = path.join(uploadDir, path.basename(kyc.idFrontImage));
      if (fs.existsSync(frontPath)) {
        fs.unlinkSync(frontPath);
      }
    }

    if (kyc.idBackImage) {
      const backPath = path.join(uploadDir, path.basename(kyc.idBackImage));
      if (fs.existsSync(backPath)) {
        fs.unlinkSync(backPath);
      }
    }

    // Delete face images
    if (kyc.faceImages && kyc.faceImages.length > 0) {
      kyc.faceImages.forEach(imagePath => {
        const facePath = path.join(uploadDir, path.basename(imagePath));
        if (fs.existsSync(facePath)) {
          fs.unlinkSync(facePath);
        }
      });
    }

    // Delete KYC record
    await KYC.findByIdAndDelete(id);

    // Update user KYC status if it was pending
    if (kyc.status === 'pending') {
      await User.findByIdAndUpdate(kyc.userId, { kycStatus: 'not_started' });
    }

    res.json({ message: 'KYC application deleted successfully' });

  } catch (error) {
    console.error('Delete KYC error:', error);
    res.status(500).json({ message: 'Error deleting KYC application' });
  }
};

// Get KYC statistics (admin only)
export const getKYCStats = async (req: KYCRequest, res: Response) => {
  try {
    const stats = await KYC.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const total = await KYC.countDocuments();
    const pending = stats.find(s => s._id === 'pending')?.count || 0;
    const verified = stats.find(s => s._id === 'verified')?.count || 0;
    const failed = stats.find(s => s._id === 'failed')?.count || 0;

    res.json({
      total,
      pending,
      verified,
      failed,
      approvalRate: total > 0 ? ((verified / total) * 100).toFixed(2) : '0'
    });

  } catch (error) {
    console.error('Get KYC stats error:', error);
    res.status(500).json({ message: 'Error fetching KYC statistics' });
  }
}; 