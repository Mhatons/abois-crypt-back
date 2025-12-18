import { Router } from 'express';
import { binanceWebSocketService } from '../services/binanceWebSocketService';
import { CandleService } from '../services/candleService';

const symbolMap: Record<string, string> = {
  bitcoin: 'BTCUSDT',
  btc: 'BTCUSDT',
  ethereum: 'ETHUSDT',
  eth: 'ETHUSDT',
  solana: 'SOLUSDT',
  sol: 'SOLUSDT',
  cardano: 'ADAUSDT',
  ada: 'ADAUSDT',
  binancecoin: 'BNBUSDT',
  bnb: 'BNBUSDT',
  ripple: 'XRPUSDT',
  xrp: 'XRPUSDT',
  dogecoin: 'DOGEUSDT',
  doge: 'DOGEUSDT',
  litecoin: 'LTCUSDT',
  ltc: 'LTCUSDT',
  polygon: 'MATICUSDT',
  matic: 'MATICUSDT',
  polkadot: 'DOTUSDT',
  dot: 'DOTUSDT',
};

const router = Router();

// GET /ohlc?symbol=BTCUSDT&interval=1m&limit=100
router.get('/', async (req, res) => {
  try {
    const symbolParam = (req.query.symbol as string)?.toLowerCase();
    const symbol = symbolMap[symbolParam] || symbolParam?.toUpperCase() || 'BTCUSDT';
    const interval = (req.query.interval as string) || '1m';
    const limit = parseInt(req.query.limit as string) || 100;
    // console.log(`[OHLC] Requested symbol:`, req.query.symbol, '-> Using:', symbol);

    // Get candles from WebSocket service
    let candles = binanceWebSocketService.getCandles(symbol);
    
    // Limit the candles if requested
    if (limit && candles.length > limit) {
      candles = candles.slice(-limit);
    }
    
    res.json({ symbol, interval, candles });
  } catch (error) {
    console.error('Error fetching OHLC data:', error);
    res.status(500).json({ error: 'Failed to fetch OHLC data' });
  }
});

// GET /api/ohlc/latest?symbol=BTCUSDT&interval=1m - Get latest data for user login
router.get('/latest', async (req, res) => {
  try {
    const symbolParam = (req.query.symbol as string)?.toLowerCase();
    const symbol = symbolMap[symbolParam] || symbolParam?.toUpperCase() || 'BTCUSDT';
    const interval = (req.query.interval as string) || '1m';
    const limit = parseInt(req.query.limit as string) || 100;
    // console.log(`[OHLC] Requested symbol:`, req.query.symbol, '-> Using:', symbol);

    // Get latest candles from WebSocket service
    const candles = binanceWebSocketService.getCandles(symbol);
    const limitedCandles = limit ? candles.slice(-limit) : candles;
    
    // Also get the latest single candle from DB
    const latestCandle = await CandleService.getLatestCandle(symbol, interval);
    res.json({ 
      symbol, 
      interval, 
      candles: limitedCandles,
      latestCandle,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching latest OHLC data:', error);
    res.status(500).json({ error: 'Failed to fetch latest OHLC data' });
  }
});

// GET /api/ohlc/stats - Get database statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await CandleService.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// POST /api/ohlc/cleanup - Manually trigger cleanup
router.post('/cleanup', async (req, res) => {
  try {
    await CandleService.cleanupOldCandles();
    res.json({ message: 'Cleanup completed successfully' });
  } catch (error) {
    console.error('Error during cleanup:', error);
    res.status(500).json({ error: 'Failed to perform cleanup' });
  }
});

export default router; 