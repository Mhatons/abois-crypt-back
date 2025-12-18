"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const WalletConnection_1 = __importDefault(require("../models/WalletConnection"));
const auth_1 = require("../utils/auth");
const { getOHLCData } = require('../controllers/ohlcController');
const router = express_1.default.Router();
router.get('/ohlc', getOHLCData); // Make OHLC endpoint public
router.use(auth_1.authenticateJWT);
// Create a new wallet connection
router.post('/', async (req, res) => {
    try {
        const { userId, walletKey, connectionType, credentials, permissions } = req.body;
        const encryptedCredentials = JSON.stringify(credentials); // Will be encrypted by model
        const wallet = await WalletConnection_1.default.create({
            userId,
            walletKey,
            connectionType,
            encryptedCredentials,
            permissions,
            isActive: true,
        });
        res.status(201).json(wallet);
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to create wallet connection' });
    }
});
// Get all wallet connections for a user
router.get('/:userId', async (req, res) => {
    try {
        const wallets = await WalletConnection_1.default.find({ userId: req.params.userId });
        res.json(wallets);
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to fetch wallet connections' });
    }
});
// Delete a wallet connection
router.delete('/:id', async (req, res) => {
    try {
        await WalletConnection_1.default.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to delete wallet connection' });
    }
});
exports.default = router;
