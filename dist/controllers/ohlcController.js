"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOHLCData = void 0;
const axios_1 = __importDefault(require("axios"));
const getOHLCData = async (req, res) => {
    const { symbol = 'BTCUSDT', interval = '1m', limit = 100 } = req.query;
    const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    try {
        const response = await axios_1.default.get(url);
        const formatted = response.data.map((item) => ({
            time: item[0] / 1000, // convert to seconds
            open: parseFloat(item[1]),
            high: parseFloat(item[2]),
            low: parseFloat(item[3]),
            close: parseFloat(item[4]),
            volume: parseFloat(item[5]),
        }));
        res.json(formatted);
    }
    catch (error) {
        const err = error;
        console.error('Binance OHLC fetch error:', err?.response?.data || err?.message || err);
        res.status(500).json({ error: 'Failed to fetch data' });
    }
};
exports.getOHLCData = getOHLCData;
