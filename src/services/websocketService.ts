import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import axios from 'axios';
import { CandleService, CandleData } from './candleService';

export interface WebSocketMessage {
  type: 'price_update' | 'ohlc_update' | 'connection_status' | 'error';
  data: any;
  timestamp: number;
}

export interface PriceUpdate {
  symbol: string;
  price: number;
  change24h: number;
  volume: number;
  high24h: number;
  low24h: number;
  timestamp: number;
}

export interface OHLCUpdate {
  symbol: string;
  interval: string;
  candles: CandleData[];
  timestamp: number;
}

export class WebSocketService {
  private io: SocketIOServer | null = null;
  private priceUpdateInterval: NodeJS.Timeout | null = null;
  private ohlcUpdateInterval: NodeJS.Timeout | null = null;
  private connectedClients = new Map<string, Set<string>>(); // symbol -> Set of socket IDs
  private symbolSubscriptions = new Map<string, Set<string>>(); // socket ID -> Set of symbols
  private ohlcSubscriptions = new Map<string, Set<string>>(); // symbol-interval -> Set of socket IDs
  private socketOHLCSubscriptions = new Map<string, Set<string>>(); // socket ID -> Set of symbol-interval

  // Supported symbols
  private readonly SUPPORTED_SYMBOLS = [
    'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'ADAUSDT', 'BNBUSDT', 
    'XRPUSDT', 'DOGEUSDT', 'LTCUSDT', 'MATICUSDT', 'DOTUSDT'
  ];

  // Supported intervals
  private readonly SUPPORTED_INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'];

  initialize(server: HTTPServer, existingIO?: SocketIOServer) {
    if (existingIO) {
      this.io = existingIO;
    } else {
      this.io = new SocketIOServer(server, {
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

  private setupEventHandlers() {
    if (!this.io) return;

    this.io.on('connection', (socket) => {
      console.log(`🔌 Client connected: ${socket.id}`);

      // Handle symbol subscriptions
      socket.on('subscribe', (symbols: string | string[]) => {
        const symbolArray = Array.isArray(symbols) ? symbols : [symbols];
        this.handleSubscription(socket, symbolArray);
      });

      // Handle interval subscriptions for OHLC data
      socket.on('subscribe_ohlc', (data: { symbol: string; interval: string }) => {
        console.log(`📈 Backend: Received OHLC subscription request:`, data);
        this.handleOHLCSubscription(socket, data.symbol, data.interval);
      });

      // Handle admin deposit subscription
      socket.on('subscribe_admin_deposits', () => {
        socket.join('admin_deposits');
        console.log(`📊 Admin subscribed to deposits: ${socket.id}`);
      });

      // Handle user deposit subscription
      socket.on('subscribe_user_deposits', (userId: string) => {
        socket.join(`user_deposits_${userId}`);
        console.log(`📊 User ${userId} subscribed to their deposits`);
      });

      // Handle admin withdrawal subscription
      socket.on('subscribe_admin_withdrawals', () => {
        socket.join('admin_withdrawals');
        console.log(`📊 Admin subscribed to withdrawals: ${socket.id}`);
      });

      // Handle user withdrawal subscription
      socket.on('subscribe_user_withdrawals', (userId: string) => {
        socket.join(`user_withdrawals_${userId}`);
        console.log(`📊 User ${userId} subscribed to their withdrawals`);
      });

      // Handle unsubscriptions
      socket.on('unsubscribe', (symbols: string | string[]) => {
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

  private handleSubscription(socket: any, symbols: string[]) {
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
      this.connectedClients.get(upperSymbol)!.add(socket.id);

      // Track socket subscriptions
      if (!this.symbolSubscriptions.has(socket.id)) {
        this.symbolSubscriptions.set(socket.id, new Set());
      }
      this.symbolSubscriptions.get(socket.id)!.add(upperSymbol);

      console.log(`📊 Client ${socket.id} subscribed to ${upperSymbol}`);
      
      // Send immediate price data
      this.sendPriceUpdate(socket, upperSymbol);
    });
  }

  private handleOHLCSubscription(socket: any, symbol: string, interval: string) {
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
    this.ohlcSubscriptions.get(key)!.add(socket.id);

    // Track socket OHLC subscriptions
    if (!this.socketOHLCSubscriptions.has(socket.id)) {
      this.socketOHLCSubscriptions.set(socket.id, new Set());
    }
    this.socketOHLCSubscriptions.get(socket.id)!.add(key);

    console.log(`📈 Client ${socket.id} subscribed to OHLC: ${upperSymbol} ${interval}`);
    
    // Send immediate OHLC data
    this.sendOHLCUpdate(socket, upperSymbol, interval);
  }

  private handleUnsubscription(socket: any, symbols: string[]) {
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

  private handleDisconnect(socket: any) {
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

  private async sendPriceUpdate(socket: any, symbol: string) {
    try {
      // Fetch current price from Binance
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
      const data = response.data;

      const priceUpdate: PriceUpdate = {
        symbol: symbol,
        price: parseFloat(data.lastPrice),
        change24h: parseFloat(data.priceChangePercent),
        volume: parseFloat(data.volume),
        high24h: parseFloat(data.highPrice),
        low24h: parseFloat(data.lowPrice),
        timestamp: Date.now()
      };

      socket.emit('price_update', priceUpdate);
    } catch (error) {
      console.error(`Error fetching price for ${symbol}:`, error);
      socket.emit('error', {
        message: `Failed to fetch price for ${symbol}`,
        symbol: symbol
      });
    }
  }

  private async sendOHLCUpdate(socket: any, symbol: string, interval: string) {
    try {
      console.log(`📈 Backend: Fetching OHLC data for ${symbol} ${interval}`);
      // Fetch OHLC data from Binance
      const response = await axios.get(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=100`);
      const data = response.data;

      const candles: CandleData[] = data.map((k: any[]) => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5])
      }));

      const ohlcUpdate: OHLCUpdate = {
        symbol: symbol,
        interval: interval,
        candles: candles,
        timestamp: Date.now()
      };

      console.log(`📈 Backend: Sending OHLC update to socket ${socket.id} with ${candles.length} candles`);
      socket.emit('ohlc_update', ohlcUpdate);
    } catch (error) {
      console.error(`Error fetching OHLC for ${symbol} ${interval}:`, error);
      socket.emit('error', {
        message: `Failed to fetch OHLC for ${symbol} ${interval}`,
        symbol: symbol,
        interval: interval
      });
    }
  }

  private startPriceUpdates() {
    // Update prices every 10 seconds
    this.priceUpdateInterval = setInterval(async () => {
      if (!this.io) return;

      for (const [symbol, clients] of this.connectedClients.entries()) {
        if (clients.size === 0) continue;

        try {
          const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
          const data = response.data;

          const priceUpdate: PriceUpdate = {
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
            const socket = this.io!.sockets.sockets.get(socketId);
            if (socket) {
              socket.emit('price_update', priceUpdate);
            }
          });
        } catch (error) {
          console.error(`Error updating price for ${symbol}:`, error);
        }
      }
    }, 10000);
  }

  private startOHLCUpdates() {
    // Update OHLC data every 60 seconds
    this.ohlcUpdateInterval = setInterval(async () => {
      if (!this.io) return;

      for (const [key, clients] of this.ohlcSubscriptions.entries()) {
        if (clients.size === 0) continue;

        const [symbol, interval] = key.split('-');
        
        try {
          const response = await axios.get(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=100`);
          const data = response.data;

          const candles: CandleData[] = data.map((k: any[]) => ({
            time: Math.floor(k[0] / 1000),
            open: parseFloat(k[1]),
            high: parseFloat(k[2]),
            low: parseFloat(k[3]),
            close: parseFloat(k[4]),
            volume: parseFloat(k[5])
          }));

          const ohlcUpdate: OHLCUpdate = {
            symbol: symbol,
            interval: interval,
            candles: candles,
            timestamp: Date.now()
          };

          // Send to all subscribed clients
          clients.forEach(socketId => {
            const socket = this.io!.sockets.sockets.get(socketId);
            if (socket) {
              socket.emit('ohlc_update', ohlcUpdate);
            }
          });
        } catch (error) {
          console.error(`Error updating OHLC for ${symbol} ${interval}:`, error);
        }
      }
    }, 60000);
  }

  // Public methods for external use
  public broadcastPriceUpdate(priceUpdate: PriceUpdate) {
    if (!this.io) return;
    
    const clients = this.connectedClients.get(priceUpdate.symbol);
    if (clients) {
      clients.forEach(socketId => {
        const socket = this.io!.sockets.sockets.get(socketId);
        if (socket) {
          socket.emit('price_update', priceUpdate);
        }
      });
    }
  }

  public broadcastOHLCUpdate(ohlcUpdate: OHLCUpdate) {
    if (!this.io) return;
    
    const key = `${ohlcUpdate.symbol}-${ohlcUpdate.interval}`;
    const clients = this.ohlcSubscriptions.get(key);
    if (clients) {
      clients.forEach(socketId => {
        const socket = this.io!.sockets.sockets.get(socketId);
        if (socket) {
          socket.emit('ohlc_update', ohlcUpdate);
        }
      });
    }
  }

  public getConnectionStats() {
    return {
      totalConnections: this.io?.sockets.sockets.size || 0,
      symbolSubscriptions: Object.fromEntries(
        Array.from(this.connectedClients.entries()).map(([symbol, clients]) => [
          symbol, clients.size
        ])
      ),
      ohlcSubscriptions: Object.fromEntries(
        Array.from(this.ohlcSubscriptions.entries()).map(([key, clients]) => [
          key, clients.size
        ])
      ),
      socketSubscriptions: Object.fromEntries(
        Array.from(this.symbolSubscriptions.entries()).map(([socketId, symbols]) => [
          socketId, Array.from(symbols)
        ])
      )
    };
  }

  // Emit deposit notification to admins
  public emitDepositToAdmin(deposit: any) {
    if (!this.io) return;
    this.io.to('admin_deposits').emit('new_deposit', {
      deposit,
      timestamp: Date.now()
    });
    console.log('📢 Deposit notification sent to admins');
  }

  // Emit deposit status update to user
  public emitDepositStatusToUser(userId: string, deposit: any) {
    if (!this.io) return;
    this.io.to(`user_deposits_${userId}`).emit('deposit_status_update', {
      deposit,
      timestamp: Date.now()
    });
    console.log(`📢 Deposit status update sent to user ${userId}`);
  }

  // Emit withdrawal notification to admins
  public emitWithdrawalToAdmin(withdrawal: any) {
    if (!this.io) return;
    this.io.to('admin_withdrawals').emit('new_withdrawal', {
      withdrawal,
      timestamp: Date.now()
    });
    console.log('📢 Withdrawal notification sent to admins');
  }

  // Emit withdrawal status update to user
  public emitWithdrawalStatusToUser(userId: string, withdrawal: any) {
    if (!this.io) return;
    this.io.to(`user_withdrawals_${userId}`).emit('withdrawal_status_update', {
      withdrawal,
      timestamp: Date.now()
    });
    console.log(`📢 Withdrawal status update sent to user ${userId}`);
  }

  public cleanup() {
    if (this.priceUpdateInterval) {
      clearInterval(this.priceUpdateInterval);
    }
    if (this.ohlcUpdateInterval) {
      clearInterval(this.ohlcUpdateInterval);
    }
  }
}

export const webSocketService = new WebSocketService(); 