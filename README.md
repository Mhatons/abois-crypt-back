# 🚀 Crypto Web Backend - Production-Ready Real-Time Chart System

## Overview

A high-performance, production-ready backend for real-time crypto charts with:
- ✅ **Ultra-low latency** Binance WebSocket integration
- ✅ **CoinAPI fallback** for redundancy
- ✅ **Redis pub/sub** for horizontal scaling
- ✅ **Rolling 1000-candle storage** with persistence
- ✅ **PM2 clustering** for load distribution
- ✅ **Health monitoring** and auto-restart
- ✅ **TypeScript** throughout for type safety

## 🏗️ Architecture

```
Frontend (Next.js) ←→ Backend (Node.js) ←→ Binance WebSocket API
     ↓                    ↓                        ↓
Lightweight Charts   Socket.IO Server      Real-time Data
     ↓                    ↓                        ↓
Real-time UI         Redis Pub/Sub         CoinAPI Fallback
     ↓                    ↓                        ↓
Professional Charts   Horizontal Scaling    Redundancy
```

## 🚀 Features

### Real-Time Data
- **Direct Binance WebSocket** connection for ultra-low latency
- **CoinAPI fallback** for redundancy when Binance is unavailable
- **Automatic reconnection** with exponential backoff
- **Health monitoring** and connection status broadcasting

### Scalability
- **Redis pub/sub** for cross-server communication
- **PM2 clustering** for load distribution across CPU cores
- **Horizontal scaling** support for multiple server instances
- **Memory-efficient** rolling 1000-candle storage

### Performance
- **Rolling window** storage (1000 candles per symbol-interval)
- **In-memory caching** with Redis persistence
- **Efficient broadcasting** via Socket.IO rooms
- **Automatic cleanup** of old candles

### Production Ready
- **Health check endpoints** for monitoring
- **Graceful shutdown** handling
- **Error recovery** and fallback mechanisms
- **Comprehensive logging** and debugging

## 📦 Installation

### Prerequisites
- Node.js 18+
- MongoDB
- Redis (optional, for horizontal scaling)
- Yarn package manager

### Quick Start
```bash
# Clone repository
git clone https://github.com/yourusername/crypto-web.git
cd crypto-web/crypto-web-backend

# Install dependencies
yarn install

# Create environment file
cp .env.example .env
# Edit .env with your configuration

# Start development server
yarn dev

# Or start production server
yarn build
yarn start
```

## 🔧 Configuration

### Environment Variables
```env
# Server Configuration
NODE_ENV=development
PORT=5000
SERVER_ID=dev-1

# Database
MONGODB_URI=mongodb://localhost:27017/crypto-web

# Redis Configuration (optional)
REDIS_URL=redis://localhost:6379

# Frontend URL
FRONTEND_URL=http://localhost:3000

# Session Secret
SESSION_SECRET=your-secret-key

# CoinAPI Fallback (optional)
COINAPI_KEY=your-coinapi-key

# JWT Secret
JWT_SECRET=your-jwt-secret
```

### Supported Cryptocurrencies
- BTCUSDT (Bitcoin)
- ETHUSDT (Ethereum)
- SOLUSDT (Solana)
- ADAUSDT (Cardano)
- BNBUSDT (Binance Coin)
- XRPUSDT (Ripple)
- DOGEUSDT (Dogecoin)
- LTCUSDT (Litecoin)
- MATICUSDT (Polygon)
- DOTUSDT (Polkadot)

### Supported Intervals
- 1m (1 minute)
- 5m (5 minutes)
- 15m (15 minutes)
- 1h (1 hour)
- 4h (4 hours)
- 1d (1 day)

## 📡 API Endpoints

### Health Check
```bash
GET /health
```
Returns comprehensive health status including MongoDB, Redis, and WebSocket connections.

### WebSocket Stats
```bash
GET /api/websocket/stats
```
Returns WebSocket connection statistics and performance metrics.

### Historical Data
```bash
GET /api/chart/history/:symbol?interval=1m
```
Returns historical candle data for a specific symbol and interval.

### Server Statistics
```bash
GET /api/stats
```
Returns statistics from all server instances (when using Redis).

## 🔌 WebSocket Events

### Client to Server
- `subscribe_chart` - Subscribe to chart updates
- `unsubscribe_chart` - Unsubscribe from chart updates

### Server to Client
- `chart_candle_update` - Real-time candle data
- `chart_historical_data` - Initial historical data
- `chart_connection_status` - Connection status updates
- `chart_error` - Error messages

## 🏃‍♂️ Development

### Available Scripts
```bash
# Development
yarn dev          # Start with nodemon
yarn build        # Build TypeScript
yarn start        # Start production server
yarn test         # Run tests

# PM2 (Production)
pm2 start ecosystem.config.js --env production
pm2 monit         # Monitor processes
pm2 logs          # View logs
```

### Project Structure
```
src/
├── app.ts                    # Main application entry
├── services/
│   ├── websocketService.ts   # Socket.IO service
│   ├── binanceWebSocketService.ts  # Binance integration
│   └── redisService.ts       # Redis pub/sub
├── routes/                   # API routes
├── controllers/              # Route controllers
├── models/                   # Database models
└── utils/                    # Utility functions
```

## 🚀 Production Deployment

### Quick Deployment
```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start ecosystem.config.js --env production

# Save configuration
pm2 save

# Setup auto-start
pm2 startup
```

### Advanced Deployment
See [DEPLOYMENT.md](./DEPLOYMENT.md) for comprehensive production deployment guide including:
- Horizontal scaling setup
- Load balancer configuration
- SSL/TLS setup
- Monitoring and alerting
- Backup and recovery procedures

## 📊 Monitoring

### Health Checks
```bash
# Application health
curl http://localhost:5000/health

# WebSocket stats
curl http://localhost:5000/api/websocket/stats

# Server statistics
curl http://localhost:5000/api/stats
```

### PM2 Monitoring
```bash
# Real-time monitoring
pm2 monit

# View logs
pm2 logs crypto-web-backend

# Check status
pm2 status
```

## 🔧 Troubleshooting

### Common Issues

1. **WebSocket Connection Issues**
   - Check Binance API status
   - Verify network connectivity
   - Review connection logs

2. **Memory Issues**
   - Monitor memory usage with `pm2 monit`
   - Adjust memory limits in ecosystem.config.js
   - Check for memory leaks

3. **Redis Connection Issues**
   - Verify Redis is running: `redis-cli ping`
   - Check Redis configuration
   - Review Redis logs

4. **Database Issues**
   - Check MongoDB connection
   - Verify database permissions
   - Review database logs

### Debug Mode
```bash
# Enable debug logging
DEBUG=* yarn dev

# View detailed logs
pm2 logs crypto-web-backend --lines 100
```

## 🔒 Security

### Best Practices
- Use strong session secrets
- Enable HTTPS in production
- Configure CORS properly
- Implement rate limiting
- Use environment variables for secrets

### Environment Security
```bash
# Generate secure secrets
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 📈 Performance

### Optimization Tips
- Use Redis for caching and pub/sub
- Implement connection pooling
- Monitor memory usage
- Use PM2 clustering
- Enable compression

### Scaling
- Horizontal scaling with multiple instances
- Load balancer configuration
- Database optimization
- CDN for static assets

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

- **Documentation**: [BINANCE_CHART_SETUP.md](../BINANCE_CHART_SETUP.md)
- **Deployment**: [DEPLOYMENT.md](./DEPLOYMENT.md)
- **Issues**: Create an issue on GitHub
- **Discussions**: Use GitHub Discussions

---

**Built with ❤️ for the crypto community**

Your production-ready real-time crypto chart system is now ready to handle professional trading data at scale! 🚀
