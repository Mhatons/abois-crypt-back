import axios from 'axios';
import { Request, Response } from 'express';

export const getOHLCData = async (req: Request, res: Response) => {
  const { symbol = 'BTCUSDT', interval = '1m', limit = 100 } = req.query;
  const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`;
  try {
    const response = await axios.get(url);
    const formatted = response.data.map((item: any[]) => ({
      time: item[0] / 1000, // convert to seconds
      open: parseFloat(item[1]),
      high: parseFloat(item[2]),
      low: parseFloat(item[3]),
      close: parseFloat(item[4]),
      volume: parseFloat(item[5]),
    }));
    res.json(formatted);
  } catch (error) {
    const err = error as any;
    console.error('Binance OHLC fetch error:', err?.response?.data || err?.message || err);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
}; 