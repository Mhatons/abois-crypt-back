import express from 'express';
import WalletConnection from '../models/WalletConnection';
import { authenticateJWT } from '../utils/auth';
import Wallet from '../models/Wallet';
const { getOHLCData } = require('../controllers/ohlcController');


const router = express.Router();

router.get('/ohlc', getOHLCData); // Make OHLC endpoint public

router.use(authenticateJWT);

// Get current user's balance (create if missing)
router.get('/balance/me', async (req, res) => {
  try {
    const userId = (req as any).userId;
    let wallet = await Wallet.findOne({ userId });
    if (!wallet) {
      wallet = await Wallet.create({ userId, total: 0, available: 0, inTrade: 0 });
    }
    res.json({
      total: wallet.total,
      available: wallet.available,
      inTrade: wallet.inTrade,
      updatedAt: wallet.updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch balance' });
  }
});

// Create a new wallet connection
router.post('/', async (req, res) => {
  try {
    const { userId, walletKey, connectionType, credentials, permissions } = req.body;
    const encryptedCredentials = JSON.stringify(credentials); // Will be encrypted by model
    const wallet = await WalletConnection.create({
      userId,
      walletKey,
      connectionType,
      encryptedCredentials,
      permissions,
      isActive: true,
    });
    res.status(201).json(wallet);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create wallet connection' });
  }
});

// Get all wallet connections for a user
router.get('/:userId', async (req, res) => {
  try {
    const wallets = await WalletConnection.find({ userId: req.params.userId });
    res.json(wallets);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch wallet connections' });
  }
});

// Delete a wallet connection
router.delete('/:id', async (req, res) => {
  try {
    await WalletConnection.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete wallet connection' });
  }
});

export default router;
