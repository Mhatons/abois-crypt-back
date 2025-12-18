import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import path from 'path';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import walletRoutes from './routes/walletRoutes';
import authRoutes from './routes/authRoutes';
import kycRoutes from './routes/kycRoutes';
import session from 'express-session';
import passport from './utils/passport';
import 'express-session';
import 'passport';
import ohlcRoutes from './routes/ohlcRoutes';
import { CandleService } from './services/candleService';
import { webSocketService } from './services/websocketService';
import { binanceWebSocketService } from './services/binanceWebSocketService';
import { redisService } from './services/redisService';
import bcrypt from 'bcryptjs';
import adminRoutes from './routes/adminRoutes';
import Admin from './models/Admin';
import depositRoutes from './routes/depositRoutes';
import adminDepositRoutes from './routes/adminDepositRoutes';
import withdrawalRoutes from './routes/withdrawalRoutes';
import adminWithdrawalRoutes from './routes/adminWithdrawalRoutes';


dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 5000;

// Create a single Socket.IO server instance
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  },
  transports: ['websocket', 'polling']
});

// console.log('JWT_SECRET:', process.env.JWT_SECRET);

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}) as any);

// Passport middleware
app.use(passport.initialize() as any);
app.use(passport.session() as any);

// Static files
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api/wallets', walletRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/kyc', kycRoutes);
app.use('/api/ohlc', ohlcRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/deposit', depositRoutes);
app.use('/api/admin/deposits', adminDepositRoutes);
app.use('/api/withdrawal', withdrawalRoutes);
app.use('/api/admin/withdrawals', adminWithdrawalRoutes);

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const redisHealth = await redisService.healthCheck();
    const mongoHealth = mongoose.connection.readyState === 1;
    
    res.json({
      status: 'OK',
      timestamp: new Date().toISOString(),
      services: {
        mongodb: mongoHealth ? 'connected' : 'disconnected',
        redis: redisHealth ? 'connected' : 'disconnected',
        websocket: webSocketService.getConnectionStats(),
        binance: binanceWebSocketService.getConnectionStats()
      },
      server: {
        id: process.env.SERVER_ID || 'default',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        version: process.version
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'ERROR',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

// Health check route
app.get('/', (_req, res) => {
  res.send('Crypto Web Backend is running!');
});

// WebSocket stats endpoint (only available after initialization)
app.get('/api/websocket/stats', (_req, res) => {
  try {
    const stats = {
      websocket: webSocketService.getConnectionStats(),
      binance: binanceWebSocketService.getConnectionStats()
    };
    res.json(stats);
  } catch (error) {
    res.status(503).json({ error: 'WebSocket services not initialized' });
  }
});

// Historical data endpoint for charts
app.get('/api/chart/history/:symbol', async (req, res) => {
  const { symbol } = req.params;
  const { interval = '1m' } = req.query;
  
  try {
    // First try to get from Redis
    let candles = await redisService.getCandles(symbol.toUpperCase(), interval as string);
    
    // If not in Redis, get from Binance service
    if (candles.length === 0) {
      candles = binanceWebSocketService.getCandles(symbol.toUpperCase(), interval as string);
    }
    
    res.json({
      symbol: symbol.toUpperCase(),
      interval,
      candles,
      count: candles.length,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch historical data' });
  }
});

// Server statistics endpoint
app.get('/api/stats', async (_req, res) => {
  try {
    const serverStats = await redisService.getAllServerStats();
    res.json({
      servers: serverStats,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch server statistics' });
  }
});

// Connect to MongoDB and start server
mongoose.connect(process.env.MONGODB_URI || '', { })
  .then(async () => {
    console.log('✅ MongoDB connected successfully');
    
    // Seed admin user if not exists
    try {
      const adminEmail = 'Mosesemray@gmail.com';
      const adminPassword = 'Tony@0045';
      const existingAdmin = await Admin.findOne({ email: adminEmail });
      if (!existingAdmin) {
        const hash = await bcrypt.hash(adminPassword, 10);
        await Admin.create({
          email: adminEmail,
          password: hash,
          role: 'admin'
        });
        console.log('👑 Seeded admin user:', adminEmail);
      }
    } catch (seedError) {
      console.error('Failed to seed admin user:', seedError);
    }
    
    // Initialize Redis service
    try {
      await redisService.initialize();
      console.log('✅ Redis service initialized');
    } catch (error) {
      console.warn('⚠️ Redis service not available, continuing without Redis');
    }
    
    // Initialize WebSocket services AFTER MongoDB connection
    webSocketService.initialize(server, io);
    binanceWebSocketService.initialize(server, io);
    
    // Set up Redis pub/sub for cross-server communication
    if (await redisService.healthCheck()) {
      redisService.subscribeToCandleUpdates((update) => {
        // Broadcast candle updates to Socket.IO clients
        const room = `${update.symbol}-${update.interval}`;
        io.to(room).emit('chart_candle_update', {
          symbol: update.symbol,
          interval: update.interval,
          candle: update.candle,
          timestamp: update.timestamp
        });
      });
      
      redisService.subscribeToConnectionStatus((status) => {
        // Broadcast connection status to all clients
        io.emit('chart_connection_status', status);
      });
    }
    
    server.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`🔌 WebSocket server ready on ws://localhost:${PORT}`);
      console.log(`📊 Health check available at http://localhost:${PORT}/health`);
      
      // Schedule daily cleanup of old candles (runs at 2 AM)
      setInterval(() => {
        const now = new Date();
        if (now.getHours() === 2 && now.getMinutes() === 0) {
          console.log('Running scheduled cleanup of old candles...');
          CandleService.cleanupOldCandles();
        }
      }, 60000); // Check every minute
      
      // Schedule periodic server stats updates
      setInterval(async () => {
        try {
          const stats = {
            websocket: webSocketService.getConnectionStats(),
            binance: binanceWebSocketService.getConnectionStats(),
            uptime: process.uptime(),
            memory: process.memoryUsage()
          };
          await redisService.storeServerStats(stats);
        } catch (error) {
          console.error('Failed to store server stats:', error);
        }
      }, 30000); // Every 30 seconds
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });

// Graceful shutdown
const gracefulShutdown = async (signal: string) => {
  console.log(`\n${signal} received, shutting down gracefully...`);
  
  try {
    // Cleanup WebSocket services
    webSocketService.cleanup();
    binanceWebSocketService.cleanup();
    
    // Cleanup Redis service
    redisService.cleanup();
    
    // Close server
    server.close(() => {
      console.log('Server closed');
      
      // Close MongoDB connection
      mongoose.connection.close();
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  } catch (error) {
    console.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});
