"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOHLCData = void 0;
const axios_1 = __importDefault(require("axios"));
const getOHLCData = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
    const { symbol = 'BTCUSDT', interval = '1m', limit = 100 } = req.query;
    const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
    try {
        const response = yield axios_1.default.get(url);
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
        console.error('Binance OHLC fetch error:', ((_a = err === null || err === void 0 ? void 0 : err.response) === null || _a === void 0 ? void 0 : _a.data) || (err === null || err === void 0 ? void 0 : err.message) || err);
        res.status(500).json({ error: 'Failed to fetch data' });
    }
});
exports.getOHLCData = getOHLCData;
