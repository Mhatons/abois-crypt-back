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
exports.CandleService = void 0;
const Candle_1 = __importDefault(require("../models/Candle"));
class CandleService {
    /**
     * Save or update a candle in the database
     */
    static saveCandle(symbol, interval, candle) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // console.log(`[CandleService] Attempting to save candle:`, { symbol, interval, time: candle.time, close: candle.close });
                yield Candle_1.default.findOneAndUpdate({ symbol, interval, time: candle.time }, {
                    symbol,
                    interval,
                    time: candle.time,
                    open: candle.open,
                    high: candle.high,
                    low: candle.low,
                    close: candle.close,
                    volume: candle.volume
                }, { upsert: true, new: true });
                const count = yield Candle_1.default.countDocuments({ symbol, interval });
                // console.log(`[CandleService] Saved candle for ${symbol} ${interval}. Total: ${count}`);
            }
            catch (error) {
                console.error('[CandleService] Error saving candle:', error);
            }
        });
    }
    /**
     * Save multiple candles in bulk
     */
    static saveCandles(symbol, interval, candles) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // console.log(`[CandleService] Attempting to save ${candles.length} candles in bulk for ${symbol} ${interval}`);
                const operations = candles.map(candle => ({
                    updateOne: {
                        filter: { symbol, interval, time: candle.time },
                        update: {
                            symbol,
                            interval,
                            time: candle.time,
                            open: candle.open,
                            high: candle.high,
                            low: candle.low,
                            close: candle.close,
                            volume: candle.volume
                        },
                        upsert: true
                    }
                }));
                yield Candle_1.default.bulkWrite(operations);
                const count = yield Candle_1.default.countDocuments({ symbol, interval });
                // console.log(`[CandleService] Bulk saved candles for ${symbol} ${interval}. Total: ${count}`);
            }
            catch (error) {
                console.error('[CandleService] Error saving candles in bulk:', error);
            }
        });
    }
    /**
     * Get candles from database with limit
     */
    static getCandles(symbol_1, interval_1) {
        return __awaiter(this, arguments, void 0, function* (symbol, interval, limit = 100) {
            try {
                const candles = yield Candle_1.default.find({ symbol, interval })
                    .sort({ time: -1 })
                    .limit(limit)
                    .lean();
                return candles.map(candle => ({
                    time: candle.time,
                    open: candle.open,
                    high: candle.high,
                    low: candle.low,
                    close: candle.close,
                    volume: candle.volume
                })).reverse(); // Return in chronological order
            }
            catch (error) {
                console.error('Error getting candles:', error);
                return [];
            }
        });
    }
    /**
     * Get the latest candle for a symbol/interval
     */
    static getLatestCandle(symbol, interval) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const candle = yield Candle_1.default.findOne({ symbol, interval })
                    .sort({ time: -1 })
                    .lean();
                if (!candle)
                    return null;
                return {
                    time: candle.time,
                    open: candle.open,
                    high: candle.high,
                    low: candle.low,
                    close: candle.close,
                    volume: candle.volume
                };
            }
            catch (error) {
                console.error('Error getting latest candle:', error);
                return null;
            }
        });
    }
    /**
     * Clean up old candles (older than 3 months)
     */
    static cleanupOldCandles() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const threeMonthsAgo = new Date();
                threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
                const result = yield Candle_1.default.deleteMany({
                    createdAt: { $lt: threeMonthsAgo }
                });
                // console.log(`Cleaned up ${result.deletedCount} old candles`);
            }
            catch (error) {
                console.error('Error cleaning up old candles:', error);
            }
        });
    }
    /**
     * Get statistics about stored candles
     */
    static getStats() {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const totalCandles = yield Candle_1.default.countDocuments();
                const symbols = yield Candle_1.default.distinct('symbol');
                const intervals = yield Candle_1.default.distinct('interval');
                return {
                    totalCandles,
                    symbols,
                    intervals
                };
            }
            catch (error) {
                console.error('Error getting candle stats:', error);
                return { totalCandles: 0, symbols: [], intervals: [] };
            }
        });
    }
}
exports.CandleService = CandleService;
