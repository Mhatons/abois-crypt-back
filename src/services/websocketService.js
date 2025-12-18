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
exports.webSocketService = exports.WebSocketService = void 0;
const socket_io_1 = require("socket.io");
const axios_1 = __importDefault(require("axios"));
class WebSocketService {
    constructor() {
        this.io = null;
        this.priceUpdateInterval = null;
        this.ohlcUpdateInterval = null;
        this.connectedClients = new Map(); // symbol -> Set of socket IDs
        this.symbolSubscriptions = new Map(); // socket ID -> Set of symbols
        this.ohlcSubscriptions = new Map(); // symbol-interval -> Set of socket IDs
        this.socketOHLCSubscriptions = new Map(); // socket ID -> Set of symbol-interval
        // Supported symbols
        this.SUPPORTED_SYMBOLS = [
            'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ADAUSDT', 'BNBUSDT',
            'XRPUSDT', 'DOGEUSDT', 'LTCUSDT', 'MATICUSDT', 'DOTUSDT'
        ];
        // Supported intervals
        this.SUPPORTED_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'];
    }
    initialize(server, existingIO) {
        if (existingIO) {
            this.io = existingIO;
        }
        else {
            this.io = new socket_io_1.Server(server, {
                cors: {
                    origin: process.env.FRONTEND_URL || "http://localhost:3000",
                    methods: ["GET", "POST"]
                },
                transports: ['websocket', 'polling']
            });
        }
        this.setupEventHandlers();
        this.startPriceUpdates();
        this.startOHLCUpdates();
        console.log('🚀 WebSocket service initialized');
    }
    setupEventHandlers() {
        if (!this.io)
            return;
        this.io.on('connection', (socket) => {
            console.log(`🔌 Client connected: ${socket.id}`);
            // Handle symbol subscriptions
            socket.on('subscribe', (symbols) => {
                const symbolArray = Array.isArray(symbols) ? symbols : [symbols];
                this.handleSubscription(socket, symbolArray);
            });
            // Handle interval subscriptions for OHLC data
            socket.on('subscribe_ohlc', (data) => {
                console.log(`📈 Backend: Received OHLC subscription request:`, data);
                this.handleOHLCSubscription(socket, data.symbol, data.interval);
            });
            // Handle unsubscriptions
            socket.on('unsubscribe', (symbols) => {
                const symbolArray = Array.isArray(symbols) ? symbols : [symbols];
                this.handleUnsubscription(socket, symbolArray);
            });
            // Handle disconnect
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
            // Send initial connection status
            socket.emit('connection_status', {
                connected: true,
                socketId: socket.id,
                timestamp: Date.now()
            });
        });
    }
    handleSubscription(socket, symbols) {
        symbols.forEach(symbol => {
            const upperSymbol = symbol.toUpperCase();
            // Validate symbol
            if (!this.SUPPORTED_SYMBOLS.includes(upperSymbol)) {
                socket.emit('error', {
                    message: `Unsupported symbol: ${symbol}`,
                    supportedSymbols: this.SUPPORTED_SYMBOLS
                });
                return;
            }
            // Add to subscriptions
            if (!this.connectedClients.has(upperSymbol)) {
                this.connectedClients.set(upperSymbol, new Set());
            }
            this.connectedClients.get(upperSymbol).add(socket.id);
            // Track socket subscriptions
            if (!this.symbolSubscriptions.has(socket.id)) {
                this.symbolSubscriptions.set(socket.id, new Set());
            }
            this.symbolSubscriptions.get(socket.id).add(upperSymbol);
            console.log(`📊 Client ${socket.id} subscribed to ${upperSymbol}`);
            // Send immediate price data
            this.sendPriceUpdate(socket, upperSymbol);
        });
    }
    handleOHLCSubscription(socket, symbol, interval) {
        const upperSymbol = symbol.toUpperCase();
        // Validate symbol and interval
        if (!this.SUPPORTED_SYMBOLS.includes(upperSymbol)) {
            socket.emit('error', {
                message: `Unsupported symbol: ${symbol}`,
                supportedSymbols: this.SUPPORTED_SYMBOLS
            });
            return;
        }
        if (!this.SUPPORTED_INTERVALS.includes(interval)) {
            socket.emit('error', {
                message: `Unsupported interval: ${interval}`,
                supportedIntervals: this.SUPPORTED_INTERVALS
            });
            return;
        }
        const key = `${upperSymbol}-${interval}`;
        // Add to OHLC subscriptions
        if (!this.ohlcSubscriptions.has(key)) {
            this.ohlcSubscriptions.set(key, new Set());
        }
        this.ohlcSubscriptions.get(key).add(socket.id);
        // Track socket OHLC subscriptions
        if (!this.socketOHLCSubscriptions.has(socket.id)) {
            this.socketOHLCSubscriptions.set(socket.id, new Set());
        }
        this.socketOHLCSubscriptions.get(socket.id).add(key);
        console.log(`📈 Client ${socket.id} subscribed to OHLC: ${upperSymbol} ${interval}`);
        // Send immediate OHLC data
        this.sendOHLCUpdate(socket, upperSymbol, interval);
    }
    handleUnsubscription(socket, symbols) {
        symbols.forEach(symbol => {
            const upperSymbol = symbol.toUpperCase();
            // Remove from connected clients
            const clients = this.connectedClients.get(upperSymbol);
            if (clients) {
                clients.delete(socket.id);
                if (clients.size === 0) {
                    this.connectedClients.delete(upperSymbol);
                }
            }
            // Remove from socket subscriptions
            const socketSubs = this.symbolSubscriptions.get(socket.id);
            if (socketSubs) {
                socketSubs.delete(upperSymbol);
                if (socketSubs.size === 0) {
                    this.symbolSubscriptions.delete(socket.id);
                }
            }
            console.log(`📊 Client ${socket.id} unsubscribed from ${upperSymbol}`);
        });
    }
    handleDisconnect(socket) {
        console.log(`🔌 Client disconnected: ${socket.id}`);
        // Clean up price subscriptions
        const socketSubs = this.symbolSubscriptions.get(socket.id);
        if (socketSubs) {
            socketSubs.forEach(symbol => {
                const clients = this.connectedClients.get(symbol);
                if (clients) {
                    clients.delete(socket.id);
                    if (clients.size === 0) {
                        this.connectedClients.delete(symbol);
                    }
                }
            });
            this.symbolSubscriptions.delete(socket.id);
        }
        // Clean up OHLC subscriptions
        const socketOHLCSubs = this.socketOHLCSubscriptions.get(socket.id);
        if (socketOHLCSubs) {
            socketOHLCSubs.forEach(key => {
                const clients = this.ohlcSubscriptions.get(key);
                if (clients) {
                    clients.delete(socket.id);
                    if (clients.size === 0) {
                        this.ohlcSubscriptions.delete(key);
                    }
                }
            });
            this.socketOHLCSubscriptions.delete(socket.id);
        }
    }
    sendPriceUpdate(socket, symbol) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                // Fetch current price from Binance
                const response = yield axios_1.default.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
                const data = response.data;
                const priceUpdate = {
                    symbol: symbol,
                    price: parseFloat(data.lastPrice),
                    change24h: parseFloat(data.priceChangePercent),
                    volume: parseFloat(data.volume),
                    high24h: parseFloat(data.highPrice),
                    low24h: parseFloat(data.lowPrice),
                    timestamp: Date.now()
                };
                socket.emit('price_update', priceUpdate);
            }
            catch (error) {
                console.error(`Error fetching price for ${symbol}:`, error);
                socket.emit('error', {
                    message: `Failed to fetch price for ${symbol}`,
                    symbol: symbol
                });
            }
        });
    }
    sendOHLCUpdate(socket, symbol, interval) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                console.log(`📈 Backend: Fetching OHLC data for ${symbol} ${interval}`);
                // Fetch OHLC data from Binance
                const response = yield axios_1.default.get(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=100`);
                const data = response.data;
                const candles = data.map((k) => ({
                    time: Math.floor(k[0] / 1000),
                    open: parseFloat(k[1]),
                    high: parseFloat(k[2]),
                    low: parseFloat(k[3]),
                    close: parseFloat(k[4]),
                    volume: parseFloat(k[5])
                }));
                const ohlcUpdate = {
                    symbol: symbol,
                    interval: interval,
                    candles: candles,
                    timestamp: Date.now()
                };
                console.log(`📈 Backend: Sending OHLC update to socket ${socket.id} with ${candles.length} candles`);
                socket.emit('ohlc_update', ohlcUpdate);
            }
            catch (error) {
                console.error(`Error fetching OHLC for ${symbol} ${interval}:`, error);
                socket.emit('error', {
                    message: `Failed to fetch OHLC for ${symbol} ${interval}`,
                    symbol: symbol,
                    interval: interval
                });
            }
        });
    }
    startPriceUpdates() {
        // Update prices every 10 seconds
        this.priceUpdateInterval = setInterval(() => __awaiter(this, void 0, void 0, function* () {
            if (!this.io)
                return;
            for (const [symbol, clients] of this.connectedClients.entries()) {
                if (clients.size === 0)
                    continue;
                try {
                    const response = yield axios_1.default.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
                    const data = response.data;
                    const priceUpdate = {
                        symbol: symbol,
                        price: parseFloat(data.lastPrice),
                        change24h: parseFloat(data.priceChangePercent),
                        volume: parseFloat(data.volume),
                        high24h: parseFloat(data.highPrice),
                        low24h: parseFloat(data.lowPrice),
                        timestamp: Date.now()
                    };
                    // Send to all subscribed clients
                    clients.forEach(socketId => {
                        const socket = this.io.sockets.sockets.get(socketId);
                        if (socket) {
                            socket.emit('price_update', priceUpdate);
                        }
                    });
                }
                catch (error) {
                    console.error(`Error updating price for ${symbol}:`, error);
                }
            }
        }), 10000);
    }
    startOHLCUpdates() {
        // Update OHLC data every 60 seconds
        this.ohlcUpdateInterval = setInterval(() => __awaiter(this, void 0, void 0, function* () {
            if (!this.io)
                return;
            for (const [key, clients] of this.ohlcSubscriptions.entries()) {
                if (clients.size === 0)
                    continue;
                const [symbol, interval] = key.split('-');
                try {
                    const response = yield axios_1.default.get(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=100`);
                    const data = response.data;
                    const candles = data.map((k) => ({
                        time: Math.floor(k[0] / 1000),
                        open: parseFloat(k[1]),
                        high: parseFloat(k[2]),
                        low: parseFloat(k[3]),
                        close: parseFloat(k[4]),
                        volume: parseFloat(k[5])
                    }));
                    const ohlcUpdate = {
                        symbol: symbol,
                        interval: interval,
                        candles: candles,
                        timestamp: Date.now()
                    };
                    // Send to all subscribed clients
                    clients.forEach(socketId => {
                        const socket = this.io.sockets.sockets.get(socketId);
                        if (socket) {
                            socket.emit('ohlc_update', ohlcUpdate);
                        }
                    });
                }
                catch (error) {
                    console.error(`Error updating OHLC for ${symbol} ${interval}:`, error);
                }
            }
        }), 60000);
    }
    // Public methods for external use
    broadcastPriceUpdate(priceUpdate) {
        if (!this.io)
            return;
        const clients = this.connectedClients.get(priceUpdate.symbol);
        if (clients) {
            clients.forEach(socketId => {
                const socket = this.io.sockets.sockets.get(socketId);
                if (socket) {
                    socket.emit('price_update', priceUpdate);
                }
            });
        }
    }
    broadcastOHLCUpdate(ohlcUpdate) {
        if (!this.io)
            return;
        const key = `${ohlcUpdate.symbol}-${ohlcUpdate.interval}`;
        const clients = this.ohlcSubscriptions.get(key);
        if (clients) {
            clients.forEach(socketId => {
                const socket = this.io.sockets.sockets.get(socketId);
                if (socket) {
                    socket.emit('ohlc_update', ohlcUpdate);
                }
            });
        }
    }
    getConnectionStats() {
        var _a;
        return {
            totalConnections: ((_a = this.io) === null || _a === void 0 ? void 0 : _a.sockets.sockets.size) || 0,
            symbolSubscriptions: Object.fromEntries(Array.from(this.connectedClients.entries()).map(([symbol, clients]) => [
                symbol, clients.size
            ])),
            ohlcSubscriptions: Object.fromEntries(Array.from(this.ohlcSubscriptions.entries()).map(([key, clients]) => [
                key, clients.size
            ])),
            socketSubscriptions: Object.fromEntries(Array.from(this.symbolSubscriptions.entries()).map(([socketId, symbols]) => [
                socketId, Array.from(symbols)
            ]))
        };
    }
    cleanup() {
        if (this.priceUpdateInterval) {
            clearInterval(this.priceUpdateInterval);
        }
        if (this.ohlcUpdateInterval) {
            clearInterval(this.ohlcUpdateInterval);
        }
    }
}
exports.WebSocketService = WebSocketService;
exports.webSocketService = new WebSocketService();
