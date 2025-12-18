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
exports.binanceWebSocketService = exports.BinanceWebSocketService = void 0;
const ws_1 = __importDefault(require("ws"));
const socket_io_1 = require("socket.io");
const redisService_1 = require("./redisService");
class BinanceWebSocketService {
    constructor() {
        this.ws = null;
        this.io = null;
        this.candleStore = {};
        this.subscribedSymbols = new Set();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 1000;
        this.isConnected = false;
        this.healthCheckInterval = null;
        this.coinAPIFallback = null;
        // Supported symbols for your app
        this.SUPPORTED_SYMBOLS = [
            'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ADAUSDT', 'BNBUSDT',
            'XRPUSDT', 'DOGEUSDT', 'LTCUSDT', 'MATICUSDT', 'DOTUSDT'
        ];
        // Supported intervals
        this.SUPPORTED_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'];
        // Rolling candle limit
        this.MAX_CANDLES_PER_SYMBOL = 1000;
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
        this.setupSocketIOHandlers();
        this.connectToBinance();
        this.startHealthCheck();
        this.initializeCoinAPIFallback();
        console.log('🚀 Binance WebSocket service initialized');
    }
    initializeCoinAPIFallback() {
        if (process.env.COINAPI_KEY) {
            this.coinAPIFallback = new CoinAPIFallback(process.env.COINAPI_KEY);
            console.log('🔄 CoinAPI fallback initialized');
        }
    }
    setupSocketIOHandlers() {
        if (!this.io)
            return;
        this.io.on('connection', (socket) => {
            console.log(`🔌 Chart client connected: ${socket.id}`);
            // Handle symbol subscriptions
            socket.on('subscribe_chart', (data) => {
                this.handleChartSubscription(socket, data.symbol, data.interval);
            });
            // Handle unsubscriptions
            socket.on('unsubscribe_chart', (data) => {
                this.handleChartUnsubscription(socket, data.symbol, data.interval);
            });
            // Handle disconnect
            socket.on('disconnect', () => {
                console.log(`🔌 Chart client disconnected: ${socket.id}`);
            });
            // Send initial connection status
            socket.emit('chart_connection_status', {
                connected: this.isConnected,
                timestamp: Date.now()
            });
        });
    }
    handleChartSubscription(socket, symbol, interval) {
        const upperSymbol = symbol.toUpperCase();
        // Validate symbol and interval
        if (!this.SUPPORTED_SYMBOLS.includes(upperSymbol)) {
            socket.emit('chart_error', {
                message: `Unsupported symbol: ${symbol}`,
                supportedSymbols: this.SUPPORTED_SYMBOLS
            });
            return;
        }
        if (!this.SUPPORTED_INTERVALS.includes(interval)) {
            socket.emit('chart_error', {
                message: `Unsupported interval: ${interval}`,
                supportedIntervals: this.SUPPORTED_INTERVALS
            });
            return;
        }
        // Join the room for this symbol-interval combination
        const room = `${upperSymbol}-${interval}`;
        socket.join(room);
        console.log(`📈 Chart client ${socket.id} subscribed to: ${upperSymbol} ${interval}`);
        // Send immediate historical data
        this.sendHistoricalData(socket, upperSymbol, interval);
        // Subscribe to Binance stream if not already subscribed
        this.subscribeToBinanceStream(upperSymbol, interval);
    }
    handleChartUnsubscription(socket, symbol, interval) {
        const upperSymbol = symbol.toUpperCase();
        const room = `${upperSymbol}-${interval}`;
        socket.leave(room);
        console.log(`📈 Chart client ${socket.id} unsubscribed from: ${upperSymbol} ${interval}`);
    }
    connectToBinance() {
        try {
            // Subscribe to real-time kline streams AND live price streams for all supported symbols
            const klineStreams = this.SUPPORTED_SYMBOLS.map(symbol => this.SUPPORTED_INTERVALS.map(interval => `${symbol.toLowerCase()}@kline_${interval}`)).flat();
            // Add live price streams for real-time updates
            const priceStreams = this.SUPPORTED_SYMBOLS.map(symbol => `${symbol.toLowerCase()}@ticker`);
            const allStreams = [...klineStreams, ...priceStreams].join('/');
            const wsUrl = `wss://stream.binance.com:9443/stream?streams=${allStreams}`;
            console.log(`🔌 Connecting to Binance WebSocket: ${wsUrl}`);
            this.ws = new ws_1.default(wsUrl);
            this.ws.on('open', () => {
                console.log('🔌 Connected to Binance WebSocket');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                this.reconnectDelay = 1000; // Reset delay
                this.broadcastConnectionStatus();
            });
            this.ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data.toString());
                    this.handleBinanceMessage(message);
                }
                catch (error) {
                    console.error('Error parsing Binance message:', error);
                }
            });
            this.ws.on('close', (code, reason) => {
                console.log(`🔌 Binance WebSocket disconnected - Code: ${code}, Reason: ${reason}`);
                this.isConnected = false;
                this.broadcastConnectionStatus();
                // Only reconnect if it wasn't a manual close
                if (code !== 1000) {
                    this.scheduleReconnect();
                }
            });
            this.ws.on('error', (error) => {
                console.error('Binance WebSocket error:', error);
                this.isConnected = false;
                this.broadcastConnectionStatus();
                // Try CoinAPI fallback if available
                if (this.coinAPIFallback) {
                    console.log('🔄 Switching to CoinAPI fallback...');
                    this.coinAPIFallback.connect();
                }
            });
            this.ws.on('ping', () => {
                // console.log('🏓 Received ping from Binance');
            });
            this.ws.on('pong', () => {
                // console.log('🏓 Received pong from Binance');
            });
        }
        catch (error) {
            console.error('Failed to connect to Binance WebSocket:', error);
            this.scheduleReconnect();
        }
    }
    handleBinanceMessage(message) {
        if (message.stream && message.data) {
            const streamName = message.stream;
            // Handle kline streams for both closed and current candles
            if (streamName.includes('@kline_')) {
                const symbol = message.data.s; // Symbol like 'BTCUSDT'
                const kline = message.data.k; // Kline data
                // Extract interval from stream name (e.g., "btcusdt@kline_1m" -> "1m")
                const intervalMatch = streamName.match(/@kline_(.+)$/);
                const interval = intervalMatch ? intervalMatch[1] : '1m';
                if (kline) {
                    const candle = {
                        time: Math.floor(kline.t / 1000), // Convert to seconds
                        open: parseFloat(kline.o),
                        high: parseFloat(kline.h),
                        low: parseFloat(kline.l),
                        close: parseFloat(kline.c),
                        volume: parseFloat(kline.v)
                    };
                    // Process both closed and current candles for live movement
                    if (kline.x) { // Closed candle
                        this.saveCandle(symbol, interval, candle);
                        this.broadcastCandleUpdate(symbol, interval, candle);
                        // console.log(`📈 Closed candle update: ${symbol} ${interval} at ${new Date(candle.time * 1000).toLocaleTimeString()}`);
                    }
                    else { // Current candle (live movement)
                        this.broadcastCurrentCandleUpdate(symbol, interval, candle);
                        // console.log(`🔄 Live candle update: ${symbol} ${interval} - Price: ${candle.close}`);
                    }
                }
            }
            // Handle ticker streams for live price updates
            if (streamName.includes('@ticker')) {
                const symbol = message.data.s; // Symbol like 'BTCUSDT'
                const currentPrice = parseFloat(message.data.c); // Current price
                this.broadcastCurrentPriceUpdate(symbol, currentPrice);
                // console.log(`💰 Live price update: ${symbol} ${currentPrice}`);
            }
        }
    }
    saveCandle(symbol, interval, candle) {
        if (!this.candleStore[symbol]) {
            this.candleStore[symbol] = {};
        }
        if (!this.candleStore[symbol][interval]) {
            this.candleStore[symbol][interval] = [];
        }
        // Check if we already have a candle with this timestamp
        const existingIndex = this.candleStore[symbol][interval].findIndex(c => c.time === candle.time);
        if (existingIndex !== -1) {
            // Update existing candle
            this.candleStore[symbol][interval][existingIndex] = candle;
            // console.log(`🔄 Updated existing candle for ${symbol} ${interval} at time ${candle.time}`);
        }
        else {
            // Add new candle
            this.candleStore[symbol][interval].push(candle);
            // console.log(`💾 Added new candle for ${symbol} ${interval} at time ${candle.time}`);
        }
        // Sort by time to ensure ascending order
        this.candleStore[symbol][interval].sort((a, b) => a.time - b.time);
        // Keep only the last MAX_CANDLES_PER_SYMBOL candles (rolling window)
        if (this.candleStore[symbol][interval].length > this.MAX_CANDLES_PER_SYMBOL) {
            this.candleStore[symbol][interval] = this.candleStore[symbol][interval].slice(-this.MAX_CANDLES_PER_SYMBOL);
        }
        // console.log(`💾 Total candles for ${symbol} ${interval}: ${this.candleStore[symbol][interval].length}`);
        // Store in Redis for persistence and cross-server communication
        try {
            redisService_1.redisService.storeCandles(symbol, interval, this.candleStore[symbol][interval]);
        }
        catch (error) {
            console.log('⚠️ Redis not available for candle storage');
        }
    }
    sendHistoricalData(socket, symbol, interval) {
        var _a;
        try {
            // Get historical data from store or fetch from API
            let candles = ((_a = this.candleStore[symbol]) === null || _a === void 0 ? void 0 : _a[interval]) || [];
            if (candles.length === 0) {
                // If no data in store, fetch from API
                this.fetchHistoricalData(symbol, interval).then(fetchedCandles => {
                    candles = fetchedCandles;
                    this.sendHistoricalDataToClient(socket, symbol, interval, candles);
                }).catch(error => {
                    console.error(`Failed to fetch historical data for ${symbol} ${interval}:`, error);
                    // Send empty data with error
                    this.sendHistoricalDataToClient(socket, symbol, interval, []);
                });
            }
            else {
                // Send data from store
                this.sendHistoricalDataToClient(socket, symbol, interval, candles);
            }
        }
        catch (error) {
            console.error(`Error sending historical data for ${symbol} ${interval}:`, error);
            // Send empty data with error
            this.sendHistoricalDataToClient(socket, symbol, interval, []);
        }
    }
    sendHistoricalDataToClient(socket, symbol, interval, candles) {
        const data = {
            symbol,
            interval,
            candles,
            timestamp: Date.now()
        };
        socket.emit('chart_historical_data', data);
        // Also send connection status to confirm we're connected
        socket.emit('chart_connection_status', {
            connected: this.isConnected,
            timestamp: Date.now(),
            lastUpdate: new Date().toISOString()
        });
        console.log(`📊 Sent ${candles.length} historical candles for ${symbol} ${interval} to client ${socket.id}`);
    }
    fetchHistoricalData(symbol, interval) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const response = yield fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${this.MAX_CANDLES_PER_SYMBOL}`);
                const data = yield response.json();
                const candles = data.map((k) => ({
                    time: Math.floor(k[0] / 1000),
                    open: parseFloat(k[1]),
                    high: parseFloat(k[2]),
                    low: parseFloat(k[3]),
                    close: parseFloat(k[4]),
                    volume: parseFloat(k[5])
                }));
                // Sort candles by time to ensure ascending order
                candles.sort((a, b) => a.time - b.time);
                // Save to store
                if (!this.candleStore[symbol]) {
                    this.candleStore[symbol] = {};
                }
                this.candleStore[symbol][interval] = candles;
                // Store in Redis
                try {
                    redisService_1.redisService.storeCandles(symbol, interval, candles);
                }
                catch (error) {
                    console.log('⚠️ Redis not available for historical data storage');
                }
                // console.log(`📊 Fetched ${candles.length} historical candles for ${symbol} ${interval}`);
                return candles;
            }
            catch (error) {
                console.error(`Error fetching historical data for ${symbol}:`, error);
                // Try CoinAPI fallback if available
                if (this.coinAPIFallback) {
                    return this.coinAPIFallback.fetchHistoricalData(symbol, interval);
                }
                return [];
            }
        });
    }
    broadcastCandleUpdate(symbol, interval, candle) {
        if (this.io) {
            const room = `${symbol}-${interval}`;
            this.io.to(room).emit('chart_candle_update', {
                symbol,
                interval,
                candle,
                timestamp: Date.now()
            });
        }
        // Publish to Redis for cross-server communication
        try {
            redisService_1.redisService.publishCandleUpdate({
                symbol,
                interval,
                candle,
                timestamp: Date.now()
            });
        }
        catch (error) {
            console.log('⚠️ Redis not available for candle broadcast');
        }
    }
    broadcastCurrentPriceUpdate(symbol, currentPrice) {
        if (this.io) {
            // Broadcast to all rooms for this symbol
            this.SUPPORTED_INTERVALS.forEach(interval => {
                var _a;
                const room = `${symbol}-${interval}`;
                (_a = this.io) === null || _a === void 0 ? void 0 : _a.to(room).emit('chart_current_price_update', {
                    symbol,
                    interval,
                    currentPrice,
                    timestamp: Date.now()
                });
            });
        }
        // Note: Redis current price updates not implemented yet
        // console.log(`💰 Current price update: ${symbol} ${currentPrice}`);
    }
    broadcastCurrentCandleUpdate(symbol, interval, candle) {
        if (this.io) {
            const room = `${symbol}-${interval}`;
            this.io.to(room).emit('chart_current_candle_update', {
                symbol,
                interval,
                candle,
                timestamp: Date.now()
            });
        }
        // Note: Redis current candle updates not implemented yet
        // console.log(`🔄 Live candle update: ${symbol} ${interval} - Price: ${candle.close}`);
    }
    broadcastConnectionStatus() {
        const status = {
            connected: this.isConnected,
            timestamp: Date.now(),
            lastUpdate: this.isConnected ? new Date().toISOString() : null
        };
        if (this.io) {
            this.io.emit('chart_connection_status', status);
            // console.log(`📡 Broadcasting connection status: ${this.isConnected ? 'connected' : 'disconnected'}`);
        }
        // Publish to Redis for cross-server communication
        try {
            redisService_1.redisService.publishConnectionStatus(status);
        }
        catch (error) {
            // Redis might not be available, continue without it
            console.log('⚠️ Redis not available for connection status broadcast');
        }
    }
    subscribeToBinanceStream(symbol, interval) {
        // For now, we're only subscribing to 1m streams from Binance
        // Other intervals are calculated from 1m data
        if (!this.subscribedSymbols.has(symbol)) {
            this.subscribedSymbols.add(symbol);
            // console.log(`📈 Subscribed to Binance stream: ${symbol}`);
        }
    }
    scheduleReconnect() {
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            // console.log(`🔄 Scheduling reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${this.reconnectDelay}ms`);
            setTimeout(() => {
                this.connectToBinance();
            }, this.reconnectDelay);
            this.reconnectDelay *= 2; // Exponential backoff
        }
        else {
            console.error('❌ Max reconnection attempts reached');
            // Switch to CoinAPI fallback if available
            if (this.coinAPIFallback) {
                console.log('🔄 Switching to CoinAPI fallback permanently');
                this.coinAPIFallback.connect();
            }
        }
    }
    startHealthCheck() {
        this.healthCheckInterval = setInterval(() => {
            if (this.ws && this.ws.readyState === ws_1.default.OPEN) {
                // Send ping to keep connection alive
                this.ws.ping();
            }
        }, 30000); // Every 30 seconds
    }
    getCandles(symbol, interval = '1m') {
        var _a;
        return ((_a = this.candleStore[symbol]) === null || _a === void 0 ? void 0 : _a[interval]) || [];
    }
    isConnectedToBinance() {
        return this.isConnected;
    }
    getConnectionStats() {
        return {
            binanceConnected: this.isConnected,
            subscribedSymbols: this.subscribedSymbols.size,
            totalCandles: Object.keys(this.candleStore).reduce((total, symbol) => {
                return total + Object.keys(this.candleStore[symbol]).reduce((symbolTotal, interval) => {
                    return symbolTotal + this.candleStore[symbol][interval].length;
                }, 0);
            }, 0),
            coinAPIAvailable: !!this.coinAPIFallback
        };
    }
    cleanup() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
            this.healthCheckInterval = null;
        }
        if (this.coinAPIFallback) {
            this.coinAPIFallback.cleanup();
        }
        this.isConnected = false;
        this.subscribedSymbols.clear();
    }
}
exports.BinanceWebSocketService = BinanceWebSocketService;
// CoinAPI Fallback Class
class CoinAPIFallback {
    constructor(apiKey) {
        this.ws = null;
        this.isConnected = false;
        this.apiKey = apiKey;
    }
    connect() {
        try {
            this.ws = new ws_1.default('wss://ws.coinapi.io/v1/');
            this.ws.on('open', () => {
                var _a;
                console.log('🔄 Connected to CoinAPI WebSocket');
                this.isConnected = true;
                // Subscribe to OHLCV data
                const subscribeMessage = {
                    type: 'hello',
                    apikey: this.apiKey,
                    heartbeat: false,
                    subscribe_data_type: ['ohlcv'],
                    subscribe_filter_symbol_id: ['BINANCE_SPOT_BTC_USDT', 'BINANCE_SPOT_ETH_USDT']
                };
                (_a = this.ws) === null || _a === void 0 ? void 0 : _a.send(JSON.stringify(subscribeMessage));
            });
            this.ws.on('message', (data) => {
                try {
                    const message = JSON.parse(data.toString());
                    this.handleCoinAPIMessage(message);
                }
                catch (error) {
                    console.error('Error parsing CoinAPI message:', error);
                }
            });
            this.ws.on('close', () => {
                console.log('🔄 CoinAPI WebSocket disconnected');
                this.isConnected = false;
            });
            this.ws.on('error', (error) => {
                console.error('CoinAPI WebSocket error:', error);
                this.isConnected = false;
            });
        }
        catch (error) {
            console.error('Failed to connect to CoinAPI WebSocket:', error);
        }
    }
    handleCoinAPIMessage(message) {
        if (message.type === 'ohlcv' && message.data) {
            const candle = {
                time: Math.floor(message.data.time_period_start / 1000),
                open: message.data.price_open,
                high: message.data.price_high,
                low: message.data.price_low,
                close: message.data.price_close,
                volume: message.data.volume_traded
            };
            // Convert CoinAPI symbol to Binance format
            const symbol = this.convertCoinAPISymbol(message.symbol_id);
            // Broadcast to Socket.IO clients via Redis
            redisService_1.redisService.publishCandleUpdate({
                symbol,
                interval: '1m',
                candle,
                timestamp: Date.now()
            });
            // console.log(`🔄 CoinAPI candle update for ${symbol}:`, candle);
        }
    }
    convertCoinAPISymbol(coinAPISymbol) {
        // Convert CoinAPI symbol format to Binance format
        // Example: BINANCE_SPOT_BTC_USDT -> BTCUSDT
        return coinAPISymbol.replace('BINANCE_SPOT_', '').replace('_', '');
    }
    fetchHistoricalData(symbol, interval) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const coinAPISymbol = `BINANCE_SPOT_${symbol.replace('USDT', '_USDT')}`;
                const response = yield fetch(`https://rest.coinapi.io/v1/ohlcv/${coinAPISymbol}/history?period_id=${interval}&limit=${1000}`, {
                    headers: {
                        'X-CoinAPI-Key': this.apiKey
                    }
                });
                if (!response.ok) {
                    throw new Error(`CoinAPI error: ${response.status}`);
                }
                const data = yield response.json();
                return data.map((item) => ({
                    time: Math.floor(item.time_period_start / 1000),
                    open: item.price_open,
                    high: item.price_high,
                    low: item.price_low,
                    close: item.price_close,
                    volume: item.volume_traded
                }));
            }
            catch (error) {
                console.error(`Error fetching CoinAPI historical data for ${symbol}:`, error);
                return [];
            }
        });
    }
    cleanup() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.isConnected = false;
    }
}
exports.binanceWebSocketService = new BinanceWebSocketService();
