const mongoose = require('mongoose');
require('dotenv').config();

// Define the Candle schema directly for testing
const candleSchema = new mongoose.Schema({
  symbol: { type: String, required: true, uppercase: true },
  interval: { type: String, required: true },
  time: { type: Number, required: true },
  open: { type: Number, required: true },
  high: { type: Number, required: true },
  low: { type: Number, required: true },
  close: { type: Number, required: true },
  volume: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// Create compound index
candleSchema.index({ symbol: 1, interval: 1, time: 1 }, { unique: true });

const Candle = mongoose.model('Candle', candleSchema);

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || '', {})
  .then(async () => {
    console.log('Connected to MongoDB');
    
    // Check if we have any candles
    const count = await Candle.countDocuments();
    console.log(`Total candles in database: ${count}`);
    
    // Get some sample data
    const sampleCandles = await Candle.find().limit(5);
    console.log('Sample candles:', sampleCandles.map(c => ({
      symbol: c.symbol,
      interval: c.interval,
      time: new Date(c.time * 1000),
      close: c.close
    })));
    
    // Get unique symbols
    const symbols = await Candle.distinct('symbol');
    console.log('Symbols in database:', symbols);
    
    // Get unique intervals
    const intervals = await Candle.distinct('interval');
    console.log('Intervals in database:', intervals);
    
    mongoose.connection.close();
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  }); 