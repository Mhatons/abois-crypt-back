"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redisService = exports.RedisService = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
class RedisService {
    constructor() {
        this.publisher = null;
        this.subscriber = null;
        this.isInitialized = false;
        this.isAvailable = false;
        // Only try to connect if REDIS_URL is explicitly set
        if (process.env.REDIS_URL) {
            this.initializeRedis();
        }
        else {
            console.log('⚠️ Redis URL not configured, running without Redis');
        }
    }
    initializeRedis() {
        try {
            const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
            this.publisher = new ioredis_1.default(redisUrl);
            this.subscriber = new ioredis_1.default(redisUrl);
            this.setupErrorHandling();
        }
        catch (error) {
            console.error('Failed to initialize Redis:', error);
            this.isAvailable = false;
        }
    }
    setupErrorHandling() {
        if (!this.publisher || !this.subscriber)
            return;
        this.publisher.on('error', (error) => {
            console.error('Redis Publisher Error:', error);
            this.isAvailable = false;
        });
        this.subscriber.on('error', (error) => {
            console.error('Redis Subscriber Error:', error);
            this.isAvailable = false;
        });
        this.publisher.on('connect', () => {
            console.log('🔌 Redis Publisher connected');
            this.isAvailable = true;
        });
        this.subscriber.on('connect', () => {
            console.log('🔌 Redis Subscriber connected');
            this.isAvailable = true;
        });
    }
    // Publish candle updates to all server instances
    publishCandleUpdate(update) {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return;
        try {
            this.publisher.publish('candle_updates', JSON.stringify(update));
        }
        catch (error) {
            console.error('Failed to publish candle update:', error);
        }
    }
    // Publish connection status updates
    publishConnectionStatus(status) {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return;
        try {
            this.publisher.publish('connection_status', JSON.stringify(status));
        }
        catch (error) {
            console.error('Failed to publish connection status:', error);
        }
    }
    // Subscribe to candle updates from other server instances
    subscribeToCandleUpdates(callback) {
        if (!this.isAvailable || !this.subscriber)
            return;
        this.subscriber.subscribe('candle_updates');
        this.subscriber.on('message', (channel, message) => {
            if (channel === 'candle_updates') {
                try {
                    const update = JSON.parse(message);
                    callback(update);
                }
                catch (error) {
                    console.error('Failed to parse candle update:', error);
                }
            }
        });
    }
    // Subscribe to connection status updates
    subscribeToConnectionStatus(callback) {
        if (!this.isAvailable || !this.subscriber)
            return;
        this.subscriber.subscribe('connection_status');
        this.subscriber.on('message', (channel, message) => {
            if (channel === 'connection_status') {
                try {
                    const status = JSON.parse(message);
                    callback(status);
                }
                catch (error) {
                    console.error('Failed to parse connection status:', error);
                }
            }
        });
    }
    // Store candles in Redis for persistence across server restarts
    async storeCandles(symbol, interval, candles) {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return;
        try {
            const key = `candles:${symbol}:${interval}`;
            await this.publisher.setex(key, 3600, JSON.stringify(candles)); // 1 hour TTL
        }
        catch (error) {
            console.error('Failed to store candles in Redis:', error);
        }
    }
    // Retrieve candles from Redis
    async getCandles(symbol, interval) {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return [];
        try {
            const key = `candles:${symbol}:${interval}`;
            const data = await this.publisher.get(key);
            return data ? JSON.parse(data) : [];
        }
        catch (error) {
            console.error('Failed to get candles from Redis:', error);
            return [];
        }
    }
    // Store server statistics
    async storeServerStats(stats) {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return;
        try {
            const key = `server_stats:${process.env.SERVER_ID || 'default'}`;
            await this.publisher.setex(key, 60, JSON.stringify({
                ...stats,
                timestamp: Date.now()
            }));
        }
        catch (error) {
            console.error('Failed to store server stats:', error);
        }
    }
    // Get all server statistics
    async getAllServerStats() {
        if (!this.isInitialized || !this.isAvailable || !this.publisher)
            return [];
        try {
            const keys = await this.publisher.keys('server_stats:*');
            const stats = await Promise.all(keys.map(async (key) => {
                const data = await this.publisher.get(key);
                return data ? JSON.parse(data) : null;
            }));
            return stats.filter(Boolean);
        }
        catch (error) {
            console.error('Failed to get server stats:', error);
            return [];
        }
    }
    // Initialize the service
    initialize() {
        this.isInitialized = true;
        console.log('🚀 Redis service initialized');
    }
    // Cleanup connections
    cleanup() {
        if (this.publisher) {
            this.publisher.disconnect();
            this.publisher = null;
        }
        if (this.subscriber) {
            this.subscriber.disconnect();
            this.subscriber = null;
        }
        this.isInitialized = false;
        this.isAvailable = false;
        console.log('🧹 Redis service cleaned up');
    }
    // Health check
    async healthCheck() {
        if (!this.isAvailable || !this.publisher)
            return false;
        try {
            await this.publisher.ping();
            return true;
        }
        catch (error) {
            console.error('Redis health check failed:', error);
            this.isAvailable = false;
            return false;
        }
    }
    // Check if Redis is available
    isRedisAvailable() {
        return this.isAvailable && this.isInitialized;
    }
}
exports.RedisService = RedisService;
// Singleton instance
exports.redisService = new RedisService();
