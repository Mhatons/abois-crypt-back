import express, { Request, Response } from 'express';
import DepositCoin from '../models/DepositCoin';
import Withdrawal from '../models/Withdrawal';
import { authenticateToken } from '../utils/auth';
import { webSocketService } from '../services/websocketService';
import User from '../models/User';

const router = express.Router();

// POST create a new withdrawal request (requires authentication)
router.post('/create', authenticateToken as any, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { symbol, amount, method, address } = req.body;

    // Validate inputs
    if (!symbol || !amount || !method) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Find the deposit coin (withdrawal uses same coins as deposits)
    const depositCoin = await DepositCoin.findOne({ symbol: symbol.toUpperCase(), isActive: true });
    if (!depositCoin) {
      return res.status(400).json({ error: 'Invalid coin' });
    }

    // Check if the method is supported
    if (!depositCoin.methods.includes(method)) {
      return res.status(400).json({ error: 'Method not supported for this coin' });
    }

    // Validate minimum withdrawal (using minDeposit as minWithdrawal for now)
    if (amount < depositCoin.minDeposit) {
      return res.status(400).json({ 
        error: `Minimum withdrawal is ${depositCoin.minDeposit} ${symbol}` 
      });
    }

    // Calculate fee and total
    const fee = (amount * depositCoin.fee) / 100;
    const total = amount + fee;

    // Create withdrawal request
    const withdrawal = new Withdrawal({
      userId,
      symbol: symbol.toUpperCase(),
      amount,
      fee,
      total,
      method,
      address,
      status: 'pending'
    });

    await withdrawal.save();

    // Populate user info for admin notification
    const withdrawalWithUser = await Withdrawal.findById(withdrawal._id).populate('userId', 'firstName lastName email');
    
    // Send real-time notification to admins
    webSocketService.emitWithdrawalToAdmin(withdrawalWithUser);

    res.status(201).json({
      message: 'Withdrawal request created successfully',
      withdrawal: {
        id: withdrawal._id,
        symbol: withdrawal.symbol,
        amount: withdrawal.amount,
        fee: withdrawal.fee,
        total: withdrawal.total,
        status: withdrawal.status,
        createdAt: withdrawal.createdAt
      }
    });
  } catch (error) {
    console.error('Error creating withdrawal:', error);
    res.status(500).json({ error: 'Failed to create withdrawal request' });
  }
});

// GET user's withdrawal history (requires authentication)
router.get('/history', authenticateToken as any, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { limit = 10, skip = 0 } = req.query;

    const withdrawals = await Withdrawal.find({ userId })
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(skip));

    res.json(withdrawals);
  } catch (error) {
    console.error('Error fetching withdrawal history:', error);
    res.status(500).json({ error: 'Failed to fetch withdrawal history' });
  }
});

export default router;

