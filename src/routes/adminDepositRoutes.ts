import express, { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Admin from '../models/Admin';
import DepositCoin from '../models/DepositCoin';
import Deposit from '../models/Deposit';
import { webSocketService } from '../services/websocketService';
import { sendDepositStatusEmail } from '../utils/emailTemplates/deposit';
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

// GET all deposit coins (admin)
router.get('/coins', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const coins = await DepositCoin.find({}).sort({ createdAt: -1 });
    res.json(coins);
  } catch (error) {
    console.error('Error fetching deposit coins:', error);
    res.status(500).json({ error: 'Failed to fetch deposit coins' });
  }
});

// POST create a new deposit coin (admin)
router.post('/coins', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { symbol, name, icon, minDeposit, fee, methods, address, isActive } = req.body;

    // Validate inputs
    if (!symbol || !name || !minDeposit || !fee || !methods || !Array.isArray(methods)) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if coin already exists
    const existingCoin = await DepositCoin.findOne({ symbol: symbol.toUpperCase() });
    if (existingCoin) {
      return res.status(400).json({ error: 'Coin already exists' });
    }

    // Create new deposit coin
    const coin = new DepositCoin({
      symbol: symbol.toUpperCase(),
      name,
      icon,
      minDeposit,
      fee,
      methods,
      address,
      isActive: isActive !== undefined ? isActive : true
    });

    await coin.save();

    res.status(201).json({
      message: 'Deposit coin created successfully',
      coin
    });
  } catch (error) {
    console.error('Error creating deposit coin:', error);
    res.status(500).json({ error: 'Failed to create deposit coin' });
  }
});

// PUT update a deposit coin (admin)
router.put('/coins/:id', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { symbol, name, icon, minDeposit, fee, methods, address, isActive } = req.body;

    const coin = await DepositCoin.findById(id);
    if (!coin) {
      return res.status(404).json({ error: 'Coin not found' });
    }

    // Update fields
    if (symbol) coin.symbol = symbol.toUpperCase();
    if (name) coin.name = name;
    if (icon !== undefined) coin.icon = icon;
    if (minDeposit !== undefined) coin.minDeposit = minDeposit;
    if (fee !== undefined) coin.fee = fee;
    if (methods && Array.isArray(methods)) coin.methods = methods;
    if (address !== undefined) coin.address = address;
    if (isActive !== undefined) coin.isActive = isActive;

    await coin.save();

    res.json({
      message: 'Deposit coin updated successfully',
      coin
    });
  } catch (error) {
    console.error('Error updating deposit coin:', error);
    res.status(500).json({ error: 'Failed to update deposit coin' });
  }
});

// DELETE a deposit coin (admin)
router.delete('/coins/:id', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const coin = await DepositCoin.findById(id);
    if (!coin) {
      return res.status(404).json({ error: 'Coin not found' });
    }

    // Soft delete by setting isActive to false
    coin.isActive = false;
    await coin.save();

    res.json({
      message: 'Deposit coin deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting deposit coin:', error);
    res.status(500).json({ error: 'Failed to delete deposit coin' });
  }
});

// GET all deposits for admin (admin)
router.get('/deposits', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { status, page = '1', limit = '20' } = req.query;
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit as string, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const match: any = {};
    if (status && status !== 'all') {
      match.status = status;
    }

    const deposits = await Deposit.find(match)
      .populate('userId', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Deposit.countDocuments(match);

    res.json({
      deposits,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching deposits:', error);
    res.status(500).json({ error: 'Failed to fetch deposits' });
  }
});

// POST approve a deposit (admin)
router.post('/deposits/:id/approve', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const deposit = await Deposit.findById(id);
    if (!deposit) {
      return res.status(404).json({ error: 'Deposit not found' });
    }

    if (deposit.status === 'approved') {
      return res.status(400).json({ error: 'Deposit already approved' });
    }

    deposit.status = 'approved';
    deposit.processedAt = new Date();
    if (adminNotes) deposit.adminNotes = adminNotes;

    await deposit.save();

    // Populate user info for notification
    const depositWithUser = await Deposit.findById(deposit._id).populate('userId', 'firstName lastName email');
    const user = await User.findById(deposit.userId);
    
    // Send real-time notification to user
    if (depositWithUser) {
      webSocketService.emitDepositStatusToUser(deposit.userId.toString(), depositWithUser);
      console.log('✅ Deposit status update sent to user:', deposit.userId.toString(), deposit.status);
    } else {
      console.error('❌ Failed to populate deposit with user info for status update');
    }

    // Send email notification
    if (user && user.email) {
      try {
        await sendDepositStatusEmail(
          user.email,
          user.firstName,
          deposit.amount,
          deposit.symbol,
          'Approved'
        );
        console.log('✅ Deposit approval email sent to:', user.email);
      } catch (emailError) {
        console.error('Failed to send deposit approval email:', emailError);
      }
    }

    res.json({
      message: 'Deposit approved successfully',
      deposit
    });
  } catch (error) {
    console.error('Error approving deposit:', error);
    res.status(500).json({ error: 'Failed to approve deposit' });
  }
});

// POST reject a deposit (admin)
router.post('/deposits/:id/reject', authenticateAdminToken, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { adminNotes } = req.body;

    const deposit = await Deposit.findById(id);
    if (!deposit) {
      return res.status(404).json({ error: 'Deposit not found' });
    }

    if (deposit.status === 'rejected') {
      return res.status(400).json({ error: 'Deposit already rejected' });
    }

    deposit.status = 'rejected';
    deposit.processedAt = new Date();
    if (adminNotes) deposit.adminNotes = adminNotes;

    await deposit.save();

    // Populate user info for notification
    const depositWithUser = await Deposit.findById(deposit._id).populate('userId', 'firstName lastName email');
    const user = await User.findById(deposit.userId);
    
    // Send real-time notification to user
    if (depositWithUser) {
      webSocketService.emitDepositStatusToUser(deposit.userId.toString(), depositWithUser);
      console.log('✅ Deposit status update sent to user:', deposit.userId.toString(), deposit.status);
    } else {
      console.error('❌ Failed to populate deposit with user info for status update');
    }

    // Send email notification
    if (user && user.email) {
      try {
        await sendDepositStatusEmail(
          user.email,
          user.firstName,
          deposit.amount,
          deposit.symbol,
          'Rejected'
        );
        console.log('✅ Deposit rejection email sent to:', user.email);
      } catch (emailError) {
        console.error('Failed to send deposit rejection email:', emailError);
      }
    }

    res.json({
      message: 'Deposit rejected successfully',
      deposit
    });
  } catch (error) {
    console.error('Error rejecting deposit:', error);
    res.status(500).json({ error: 'Failed to reject deposit' });
  }
});

export default router;

