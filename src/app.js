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
const dotenv_1 = __importDefault(require("dotenv"));
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const cors_1 = __importDefault(require("cors"));
const path_1 = __importDefault(require("path"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const walletRoutes_1 = __importDefault(require("./routes/walletRoutes"));
const authRoutes_1 = __importDefault(require("./routes/authRoutes"));
const kycRoutes_1 = __importDefault(require("./routes/kycRoutes"));
const express_session_1 = __importDefault(require("express-session"));
const passport_1 = __importDefault(require("./utils/passport"));
require("express-session");
require("passport");
const ohlcRoutes_1 = __importDefault(require("./routes/ohlcRoutes"));
const candleService_1 = require("./services/candleService");
const websocketService_1 = require("./services/websocketService");
const binanceWebSocketService_1 = require("./services/binanceWebSocketService");
const redisService_1 = require("./services/redisService");
dotenv_1.default.config();
const app = (0, express_1.default)();
const server = (0, http_1.createServer)(app);
const PORT = process.env.PORT || 5000;
// Create a single Socket.IO server instance
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling']
});
// console.log('JWT_SECRET:', process.env.JWT_SECRET);
// Middleware
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true
}));
app.use(express_1.default.json({ limit: '50mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '50mb' }));
// Session configuration
app.use((0, express_session_1.default)({
    secret: process.env.SESSION_SECRET || 'your-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));
// Passport middleware
app.use(passport_1.default.initialize());
app.use(passport_1.default.session());
// Static files
app.use('/uploads', express_1.default.static(path_1.default.join(__dirname, '../uploads')));
// Routes
app.use('/api/wallets', walletRoutes_1.default);
app.use('/api/auth', authRoutes_1.default);
app.use('/api/kyc', kycRoutes_1.default);
app.use('/api/ohlc', ohlcRoutes_1.default);
// Health check endpoint
app.get('/health', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const redisHealth = yield redisService_1.redisService.healthCheck();
        const mongoHealth = mongoose_1.default.connection.readyState === 1;
        res.json({
            status: 'OK',
            timestamp: new Date().toISOString(),
            services: {
                mongodb: mongoHealth ? 'connected' : 'disconnected',
                redis: redisHealth ? 'connected' : 'disconnected',
                websocket: websocketService_1.webSocketService.getConnectionStats(),
                binance: binanceWebSocketService_1.binanceWebSocketService.getConnectionStats()
            },
            server: {
                id: process.env.SERVER_ID || 'default',
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                version: process.version
            }
        });
    }
    catch (error) {
        res.status(503).json({
            status: 'ERROR',
            error: error instanceof Error ? error.message : 'Unknown error',
            timestamp: new Date().toISOString()
        });
    }
}));
// Health check route
app.get('/', (_req, res) => {
    res.send('Crypto Web Backend is running!');
});
// WebSocket stats endpoint (only available after initialization)
app.get('/api/websocket/stats', (_req, res) => {
    try {
        const stats = {
            websocket: websocketService_1.webSocketService.getConnectionStats(),
            binance: binanceWebSocketService_1.binanceWebSocketService.getConnectionStats()
        };
        res.json(stats);
    }
    catch (error) {
        res.status(503).json({ error: 'WebSocket services not initialized' });
    }
});
// Historical data endpoint for charts
app.get('/api/chart/history/:symbol', (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    const { symbol } = req.params;
    const { interval = '1m' } = req.query;
    try {
        // First try to get from Redis
        let candles = yield redisService_1.redisService.getCandles(symbol.toUpperCase(), interval);
        // If not in Redis, get from Binance service
        if (candles.length === 0) {
            candles = binanceWebSocketService_1.binanceWebSocketService.getCandles(symbol.toUpperCase(), interval);
        }
        res.json({
            symbol: symbol.toUpperCase(),
            interval,
            candles,
            count: candles.length,
            timestamp: Date.now()
        });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch historical data' });
    }
}));
// Server statistics endpoint
app.get('/api/stats', (_req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const serverStats = yield redisService_1.redisService.getAllServerStats();
        res.json({
            servers: serverStats,
            timestamp: Date.now()
        });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch server statistics' });
    }
}));
// Connect to MongoDB and start server
mongoose_1.default.connect(process.env.MONGODB_URI || '', {})
    .then(() => __awaiter(void 0, void 0, void 0, function* () {
    console.log('✅ MongoDB connected successfully');
    // Initialize Redis service
    try {
        yield redisService_1.redisService.initialize();
        console.log('✅ Redis service initialized');
    }
    catch (error) {
        console.warn('⚠️ Redis service not available, continuing without Redis');
    }
    // Initialize WebSocket services AFTER MongoDB connection
    websocketService_1.webSocketService.initialize(server, io);
    binanceWebSocketService_1.binanceWebSocketService.initialize(server, io);
    // Set up Redis pub/sub for cross-server communication
    if (yield redisService_1.redisService.healthCheck()) {
        redisService_1.redisService.subscribeToCandleUpdates((update) => {
            // Broadcast candle updates to Socket.IO clients
            const room = `${update.symbol}-${update.interval}`;
            io.to(room).emit('chart_candle_update', {
                symbol: update.symbol,
                interval: update.interval,
                candle: update.candle,
                timestamp: update.timestamp
            });
        });
        redisService_1.redisService.subscribeToConnectionStatus((status) => {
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
                candleService_1.CandleService.cleanupOldCandles();
            }
        }, 60000); // Check every minute
        // Schedule periodic server stats updates
        setInterval(() => __awaiter(void 0, void 0, void 0, function* () {
            try {
                const stats = {
                    websocket: websocketService_1.webSocketService.getConnectionStats(),
                    binance: binanceWebSocketService_1.binanceWebSocketService.getConnectionStats(),
                    uptime: process.uptime(),
                    memory: process.memoryUsage()
                };
                yield redisService_1.redisService.storeServerStats(stats);
            }
            catch (error) {
                console.error('Failed to store server stats:', error);
            }
        }), 30000); // Every 30 seconds
    });
}))
    .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
});
// Graceful shutdown
const gracefulShutdown = (signal) => __awaiter(void 0, void 0, void 0, function* () {
    console.log(`\n${signal} received, shutting down gracefully...`);
    try {
        // Cleanup WebSocket services
        websocketService_1.webSocketService.cleanup();
        binanceWebSocketService_1.binanceWebSocketService.cleanup();
        // Cleanup Redis service
        redisService_1.redisService.cleanup();
        // Close server
        server.close(() => {
            console.log('Server closed');
            // Close MongoDB connection
            mongoose_1.default.connection.close();
            console.log('MongoDB connection closed');
            process.exit(0);
        });
    }
    catch (error) {
        console.error('Error during graceful shutdown:', error);
        process.exit(1);
    }
});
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
