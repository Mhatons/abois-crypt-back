import Candle, { ICandle } from '../models/Candle';

export interface CandleData {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export class CandleService {
  /**
   * Save or update a candle in the database
   */
  static async saveCandle(symbol: string, interval: string, candle: CandleData): Promise<void> {
    try {
      // console.log(`[CandleService] Attempting to save candle:`, { symbol, interval, time: candle.time, close: candle.close });
      await Candle.findOneAndUpdate(
        { symbol, interval, time: candle.time },
        {
          symbol,
          interval,
          time: candle.time,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume
        },
        { upsert: true, new: true }
      );
      const count = await Candle.countDocuments({ symbol, interval });
      // console.log(`[CandleService] Saved candle for ${symbol} ${interval}. Total: ${count}`);
    } catch (error) {
      console.error('[CandleService] Error saving candle:', error);
    }
  }

  /**
   * Save multiple candles in bulk
   */
  static async saveCandles(symbol: string, interval: string, candles: CandleData[]): Promise<void> {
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

      await Candle.bulkWrite(operations);
      const count = await Candle.countDocuments({ symbol, interval });
      // console.log(`[CandleService] Bulk saved candles for ${symbol} ${interval}. Total: ${count}`);
    } catch (error) {
      console.error('[CandleService] Error saving candles in bulk:', error);
    }
  }

  /**
   * Get candles from database with limit
   */
  static async getCandles(symbol: string, interval: string, limit: number = 100): Promise<CandleData[]> {
    try {
      const candles = await Candle.find({ symbol, interval })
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
    } catch (error) {
      console.error('Error getting candles:', error);
      return [];
    }
  }

  /**
   * Get the latest candle for a symbol/interval
   */
  static async getLatestCandle(symbol: string, interval: string): Promise<CandleData | null> {
    try {
      const candle = await Candle.findOne({ symbol, interval })
        .sort({ time: -1 })
        .lean();

      if (!candle) return null;

      return {
        time: candle.time,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
        volume: candle.volume
      };
    } catch (error) {
      console.error('Error getting latest candle:', error);
      return null;
    }
  }

  /**
   * Clean up old candles (older than 3 months)
   */
  static async cleanupOldCandles(): Promise<void> {
    try {
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

      const result = await Candle.deleteMany({
        createdAt: { $lt: threeMonthsAgo }
      });

      // console.log(`Cleaned up ${result.deletedCount} old candles`);
    } catch (error) {
      console.error('Error cleaning up old candles:', error);
    }
  }

  /**
   * Get statistics about stored candles
   */
  static async getStats(): Promise<{ totalCandles: number; symbols: string[]; intervals: string[] }> {
    try {
      const totalCandles = await Candle.countDocuments();
      const symbols = await Candle.distinct('symbol');
      const intervals = await Candle.distinct('interval');

      return {
        totalCandles,
        symbols,
        intervals
      };
    } catch (error) {
      console.error('Error getting candle stats:', error);
      return { totalCandles: 0, symbols: [], intervals: [] };
    }
  }
} 