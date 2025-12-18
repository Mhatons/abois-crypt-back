import express, { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin';
import Withdrawal from '../models/Withdrawal';
import { webSocketService } from '../services/websocketService';
import { sendWithdrawalStatusEmail } from '../utils/emailTemplates/withdrawal';
import User from '../models/User';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';

// Admin auth middleware
async function authenticateAdminToken(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: 'No token provided' });
    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Invalid token format' });
    const decoded = jwt.verify(token, JWT_SECRET) as { adminId?: string };
    if (!decoded.adminId) return res.status(403).json({ message: 'Admin access required' });
    const admin = await Admin.findById(decoded.adminId).select('email role');
    if (!admin) return res.status(403).json({ message: 'Admin access required' });
    (req as any).adminId = decoded.adminId;
    (req as any).admin = admin;
    next();
  } catch (error) {
    console.error('Admin authentication error:', error);
    return res.status(401).json({ message: 'Invalid token' });
  }
}

// GET all withdrawals for admin (admin)
router.get('/withdrawals', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { status, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit as string, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const match: any = {};
    if (status && status !== 'all') {
      match.status = status;
    }

    const withdrawals = await Withdrawal.find(match)
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Withdrawal.countDocuments(match);

    res.json({
      withdrawals,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching withdrawals:', error);
    res.status(500).json({ error: 'Failed to fetch withdrawals' });
  }
});

// POST approve a withdrawal (admin)
router.post('/withdrawals/:id/approve', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const withdrawal = await Withdrawal.findById(id);
    if (!withdrawal) {
      return res.status(404).json({ error: 'Withdrawal not found' });
    }

    if (withdrawal.status === 'approved') {
      return res.status(400).json({ error: 'Withdrawal already approved' });
    }

    withdrawal.status = 'approved';
    withdrawal.processedAt = new Date();
    if (adminNotes) withdrawal.adminNotes = adminNotes;

    await withdrawal.save();

    // Populate user info for notification
    const withdrawalWithUser = await Withdrawal.findById(withdrawal._id).populate('userId', 'firstName lastName email');
    const user = await User.findById(withdrawal.userId);
    
    // Send real-time notification to user
    webSocketService.emitWithdrawalStatusToUser(withdrawal.userId.toString(), withdrawalWithUser);

    // Send email notification
    if (user && user.email) {
      try {
        await sendWithdrawalStatusEmail(
          user.email,
          user.firstName,
          withdrawal.amount,
          withdrawal.symbol,
          'Approved'
        );
        console.log('✅ Withdrawal approval email sent to:', user.email);
      } catch (emailError) {
        console.error('Failed to send withdrawal approval email:', emailError);
      }
    }

    res.json({
      message: 'Withdrawal approved successfully',
      withdrawal
    });
  } catch (error) {
    console.error('Error approving withdrawal:', error);
    res.status(500).json({ error: 'Failed to approve withdrawal' });
  }
});

// POST reject a withdrawal (admin)
router.post('/withdrawals/:id/reject', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const withdrawal = await Withdrawal.findById(id);
    if (!withdrawal) {
      return res.status(404).json({ error: 'Withdrawal not found' });
    }

    if (withdrawal.status === 'rejected') {
      return res.status(400).json({ error: 'Withdrawal already rejected' });
    }

    withdrawal.status = 'rejected';
    withdrawal.processedAt = new Date();
    if (adminNotes) withdrawal.adminNotes = adminNotes;

    await withdrawal.save();

    // Populate user info for notification
    const withdrawalWithUser = await Withdrawal.findById(withdrawal._id).populate('userId', 'firstName lastName email');
    const user = await User.findById(withdrawal.userId);
    
    // Send real-time notification to user
    webSocketService.emitWithdrawalStatusToUser(withdrawal.userId.toString(), withdrawalWithUser);

    // Send email notification
    if (user && user.email) {
      try {
        await sendWithdrawalStatusEmail(
          user.email,
          user.firstName,
          withdrawal.amount,
          withdrawal.symbol,
          'Rejected'
        );
        console.log('✅ Withdrawal rejection email sent to:', user.email);
      } catch (emailError) {
        console.error('Failed to send withdrawal rejection email:', emailError);
      }
    }

    res.json({
      message: 'Withdrawal rejected successfully',
      withdrawal
    });
  } catch (error) {
    console.error('Error rejecting withdrawal:', error);
    res.status(500).json({ error: 'Failed to reject withdrawal' });
  }
});

export default router;

