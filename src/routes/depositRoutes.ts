import express, { Request, Response } from 'express';
import DepositCoin from '../models/DepositCoin';
import Deposit from '../models/Deposit';
import { authenticateToken } from '../utils/auth';
import { webSocketService } from '../services/websocketService';
import User from '../models/User';
import UserDepositAddress from '../models/UserDepositAddress';
import crypto from 'crypto';

const router = express.Router();

// Helper function to generate unique address (simplified version)
const generateUniqueAddress = (symbol: string): string => {
  // In production, this would integrate with actual blockchain wallet services
  // For now, we'll generate a unique identifier
  const prefix = symbol === 'BTC' ? 'bc1q' : symbol === 'ETH' ? '0x' : '';
  const randomBytes = crypto.randomBytes(16).toString('hex');
  return `${prefix}${randomBytes.substring(0, symbol === 'BTC' ? 34 : 40)}`;
};

// GET all active deposit coins (public endpoint for users)
router.get('/coins', async (req: Request, res: Response) => {
  try {
    const coins = await DepositCoin.find({ isActive: true }).sort({ symbol: 1 });
    res.json(coins);
  } catch (error) {
    console.error('Error fetching deposit coins:', error);
    res.status(500).json({ error: 'Failed to fetch deposit coins' });
  }
});

// GET or CREATE user's unique deposit address for a coin
router.get('/address/:symbol', authenticateToken as any, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { symbol } = req.params;

    // Check if coin is supported
    const depositCoin = await DepositCoin.findOne({ symbol: symbol.toUpperCase(), isActive: true });
    if (!depositCoin) {
      return res.status(400).json({ error: 'Invalid deposit coin' });
    }

    // Check if user already has an address for this coin
    let userAddress = await UserDepositAddress.findOne({ 
      userId, 
      symbol: symbol.toUpperCase(),
      isActive: true 
    });

    // If no address exists, create one
    if (!userAddress) {
      const uniqueAddress = generateUniqueAddress(symbol.toUpperCase());
      
      userAddress = new UserDepositAddress({
        userId,
        symbol: symbol.toUpperCase(),
        address: uniqueAddress
      });

      await userAddress.save();
    }

    res.json({
      symbol: userAddress.symbol,
      address: userAddress.address,
      qrCode: userAddress.qrCode
    });
  } catch (error) {
    console.error('Error fetching/generating deposit address:', error);
    res.status(500).json({ error: 'Failed to fetch/generate deposit address' });
  }
});

// POST create a new deposit request (requires authentication)
router.post('/create', authenticateToken as any, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { symbol, amount, method, address } = req.body;

    // Validate inputs
    if (!symbol || !amount || !method) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Find the deposit coin
    const depositCoin = await DepositCoin.findOne({ symbol: symbol.toUpperCase(), isActive: true });
    if (!depositCoin) {
      return res.status(400).json({ error: 'Invalid deposit coin' });
    }

    // Check if the method is supported
    if (!depositCoin.methods.includes(method)) {
      return res.status(400).json({ error: 'Method not supported for this coin' });
    }

    // Validate minimum deposit
    if (amount < depositCoin.minDeposit) {
      return res.status(400).json({ 
        error: `Minimum deposit is ${depositCoin.minDeposit} ${symbol}` 
      });
    }

    // Calculate fee and total
    const fee = (amount * depositCoin.fee) / 100;
    const total = amount + fee;

    // Get or create user's unique deposit address
    let depositAddress = address || depositCoin.address;
    if (method === 'wallet') {
      // Try to get user's unique address
      const userAddress = await UserDepositAddress.findOne({ 
        userId, 
        symbol: symbol.toUpperCase(),
        isActive: true 
      });
      
      if (userAddress) {
        depositAddress = userAddress.address;
      } else if (!address) {
        // Generate a new unique address
        const uniqueAddress = generateUniqueAddress(symbol.toUpperCase());
        const newUserAddress = new UserDepositAddress({
          userId,
          symbol: symbol.toUpperCase(),
          address: uniqueAddress
        });
        await newUserAddress.save();
        depositAddress = uniqueAddress;
      }
    }

    // Create deposit request
    const deposit = new Deposit({
      userId,
      symbol: symbol.toUpperCase(),
      amount,
      fee,
      total,
      method,
      address: depositAddress,
      status: 'pending'
    });

    await deposit.save();

    // Populate user info for admin notification
    const depositWithUser = await Deposit.findById(deposit._id).populate('userId', 'firstName lastName email');
    
    // Send real-time notification to admins
    if (depositWithUser) {
      webSocketService.emitDepositToAdmin(depositWithUser);
      console.log('✅ Deposit notification sent to admins:', depositWithUser._id);
    } else {
      console.error('❌ Failed to populate deposit with user info');
    }

    console.log('✅ Deposit created successfully:', {
      id: deposit._id,
      userId: deposit.userId,
      symbol: deposit.symbol,
      amount: deposit.amount,
      status: deposit.status
    });

    res.status(201).json({
      message: 'Deposit request created successfully',
      deposit: {
        id: deposit._id.toString(),
        _id: deposit._id.toString(),
        symbol: deposit.symbol,
        amount: deposit.amount,
        fee: deposit.fee,
        total: deposit.total,
        status: deposit.status,
        method: deposit.method,
        address: deposit.address,
        createdAt: deposit.createdAt
      }
    });
  } catch (error) {
    console.error('Error creating deposit:', error);
    res.status(500).json({ error: 'Failed to create deposit request' });
  }
});

// GET user's deposit history (requires authentication)
router.get('/history', authenticateToken as any, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const { limit = 10, skip = 0 } = req.query;

    const deposits = await Deposit.find({ userId })
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip(Number(skip));

    res.json(deposits);
  } catch (error) {
    console.error('Error fetching deposit history:', error);
    res.status(500).json({ error: 'Failed to fetch deposit history' });
  }
});

export default router;

