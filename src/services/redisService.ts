import Redis from 'ioredis';

export interface CandleUpdate {
  symbol: string;
  interval: string;
  candle: {
    time: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  };
  timestamp: number;
}

export interface ConnectionStatus {
  connected: boolean;
  timestamp: number;
}

export class RedisService {
  private publisher: Redis | null = null;
  private subscriber: Redis | null = null;
  private isInitialized = false;
  private isAvailable = false;

  constructor() {
    // Only try to connect if REDIS_URL is explicitly set
    if (process.env.REDIS_URL) {
      this.initializeRedis();
    } else {
      console.log('⚠️ Redis URL not configured, running without Redis');
    }
  }

  private initializeRedis() {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
      
      this.publisher = new Redis(redisUrl);
      this.subscriber = new Redis(redisUrl);

      this.setupErrorHandling();
    } catch (error) {
      console.error('Failed to initialize Redis:', error);
      this.isAvailable = false;
    }
  }

  private setupErrorHandling() {
    if (!this.publisher || !this.subscriber) return;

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
  publishCandleUpdate(update: CandleUpdate) {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return;
    
    try {
      this.publisher.publish('candle_updates', JSON.stringify(update));
    } catch (error) {
      console.error('Failed to publish candle update:', error);
    }
  }

  // Publish connection status updates
  publishConnectionStatus(status: ConnectionStatus) {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return;
    
    try {
      this.publisher.publish('connection_status', JSON.stringify(status));
    } catch (error) {
      console.error('Failed to publish connection status:', error);
    }
  }

  // Subscribe to candle updates from other server instances
  subscribeToCandleUpdates(callback: (update: CandleUpdate) => void) {
    if (!this.isAvailable || !this.subscriber) return;
    
    this.subscriber.subscribe('candle_updates');
    
    this.subscriber.on('message', (channel, message) => {
      if (channel === 'candle_updates') {
        try {
          const update: CandleUpdate = JSON.parse(message);
          callback(update);
        } catch (error) {
          console.error('Failed to parse candle update:', error);
        }
      }
    });
  }

  // Subscribe to connection status updates
  subscribeToConnectionStatus(callback: (status: ConnectionStatus) => void) {
    if (!this.isAvailable || !this.subscriber) return;
    
    this.subscriber.subscribe('connection_status');
    
    this.subscriber.on('message', (channel, message) => {
      if (channel === 'connection_status') {
        try {
          const status: ConnectionStatus = JSON.parse(message);
          callback(status);
        } catch (error) {
          console.error('Failed to parse connection status:', error);
        }
      }
    });
  }

  // Store candles in Redis for persistence across server restarts
  async storeCandles(symbol: string, interval: string, candles: any[]) {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return;
    
    try {
      const key = `candles:${symbol}:${interval}`;
      await this.publisher.setex(key, 3600, JSON.stringify(candles)); // 1 hour TTL
    } catch (error) {
      console.error('Failed to store candles in Redis:', error);
    }
  }

  // Retrieve candles from Redis
  async getCandles(symbol: string, interval: string): Promise<any[]> {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return [];
    
    try {
      const key = `candles:${symbol}:${interval}`;
      const data = await this.publisher.get(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Failed to get candles from Redis:', error);
      return [];
    }
  }

  // Store server statistics
  async storeServerStats(stats: any) {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return;
    
    try {
      const key = `server_stats:${process.env.SERVER_ID || 'default'}`;
      await this.publisher.setex(key, 60, JSON.stringify({
        ...stats,
        timestamp: Date.now()
      }));
    } catch (error) {
      console.error('Failed to store server stats:', error);
    }
  }

  // Get all server statistics
  async getAllServerStats(): Promise<any[]> {
    if (!this.isInitialized || !this.isAvailable || !this.publisher) return [];
    
    try {
      const keys = await this.publisher.keys('server_stats:*');
      const stats = await Promise.all(
        keys.map(async (key) => {
          const data = await this.publisher!.get(key);
          return data ? JSON.parse(data) : null;
        })
      );
      return stats.filter(Boolean);
    } catch (error) {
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
  async healthCheck(): Promise<boolean> {
    if (!this.isAvailable || !this.publisher) return false;
    
    try {
      await this.publisher.ping();
      return true;
    } catch (error) {
      console.error('Redis health check failed:', error);
      this.isAvailable = false;
      return false;
    }
  }

  // Check if Redis is available
  isRedisAvailable(): boolean {
    return this.isAvailable && this.isInitialized;
  }
}

// Singleton instance
export const redisService = new RedisService(); 