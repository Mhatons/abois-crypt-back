# 🚀 Production Deployment Guide

## Overview

This guide covers deploying your production-ready crypto chart system with:
- ✅ **Horizontal scaling** with multiple server instances
- ✅ **Redis pub/sub** for cross-server communication
- ✅ **PM2 clustering** for load distribution
- ✅ **Health monitoring** and auto-restart
- ✅ **CoinAPI fallback** for redundancy
- ✅ **Rolling 1000-candle storage** with persistence

## 📋 Prerequisites

### Server Requirements
- **OS**: Ubuntu 20.04+ or CentOS 8+
- **CPU**: 4+ cores recommended
- **RAM**: 8GB+ minimum, 16GB+ recommended
- **Storage**: 50GB+ SSD
- **Network**: Stable internet connection

### Software Dependencies
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Redis
sudo apt install redis-server -y

# Install PM2 globally
sudo npm install -g pm2

# Install build tools
sudo apt install build-essential -y
```

## 🔧 Environment Configuration

### 1. Create Environment File
```bash
# Create .env file
cat > .env << EOF
# Server Configuration
NODE_ENV=production
PORT=5000
SERVER_ID=prod-1

# Database
MONGODB_URI=mongodb://localhost:27017/crypto-web

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Frontend URL
FRONTEND_URL=https://yourdomain.com

# Session Secret
SESSION_SECRET=your-super-secret-session-key-here

# CoinAPI Fallback (Optional)
COINAPI_KEY=your-coinapi-key-here

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-here

# Email Configuration (if using)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EOF
```

### 2. Configure Redis
```bash
# Edit Redis configuration
sudo nano /etc/redis/redis.conf

# Add/modify these settings:
maxmemory 2gb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000

# Restart Redis
sudo systemctl restart redis
sudo systemctl enable redis
```

## 🏗️ Application Setup

### 1. Clone and Install
```bash
# Clone repository
git clone https://github.com/yourusername/crypto-web.git
cd crypto-web/crypto-web-backend

# Install dependencies
yarn install

# Build TypeScript
yarn build
```

### 2. Create Logs Directory
```bash
mkdir -p logs
```

### 3. Test Configuration
```bash
# Test the application
yarn start

# Check health endpoint
curl http://localhost:5000/health
```

## 🚀 Production Deployment

### 1. Start with PM2
```bash
# Start in production mode
pm2 start ecosystem.config.js --env production

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
```

### 2. Monitor Application
```bash
# View logs
pm2 logs crypto-web-backend

# Monitor processes
pm2 monit

# Check status
pm2 status
```

### 3. Scale Application
```bash
# Scale to specific number of instances
pm2 scale crypto-web-backend 4

# Or scale based on CPU cores
pm2 scale crypto-web-backend max
```

## 🔄 Deployment Automation

### 1. Setup Deployment Script
```bash
#!/bin/bash
# deploy.sh

echo "🚀 Starting deployment..."

# Pull latest changes
git pull origin main

# Install dependencies
yarn install

# Build application
yarn build

# Reload PM2 processes
pm2 reload ecosystem.config.js --env production

# Save PM2 configuration
pm2 save

echo "✅ Deployment completed!"
```

### 2. Make Script Executable
```bash
chmod +x deploy.sh
```

## 📊 Monitoring and Health Checks

### 1. Health Check Endpoints
```bash
# Application health
curl http://localhost:5000/health

# WebSocket stats
curl http://localhost:5000/api/websocket/stats

# Server statistics
curl http://localhost:5000/api/stats
```

### 2. Monitoring Dashboard
```bash
# Start PM2 monitoring
pm2 monit

# View real-time logs
pm2 logs crypto-web-backend --lines 100
```

### 3. Set up Monitoring Alerts
```bash
# Create monitoring script
cat > monitor.sh << 'EOF'
#!/bin/bash

HEALTH_URL="http://localhost:5000/health"
LOG_FILE="/var/log/crypto-web-monitor.log"

# Check health endpoint
response=$(curl -s -o /dev/null -w "%{http_code}" $HEALTH_URL)

if [ $response -ne 200 ]; then
    echo "$(date): Health check failed with status $response" >> $LOG_FILE
    pm2 restart crypto-web-backend
fi
EOF

chmod +x monitor.sh

# Add to crontab (check every 5 minutes)
echo "*/5 * * * * /path/to/monitor.sh" | crontab -
```

## 🔒 Security Configuration

### 1. Firewall Setup
```bash
# Allow only necessary ports
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw allow 5000/tcp  # Backend API
sudo ufw enable
```

### 2. SSL/TLS Configuration
```bash
# Install Certbot
sudo apt install certbot -y

# Get SSL certificate
sudo certbot certonly --standalone -d yourdomain.com

# Configure Nginx with SSL
sudo nano /etc/nginx/sites-available/crypto-web
```

### 3. Nginx Configuration
```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Frontend
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket
    location /socket.io/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 📈 Performance Optimization

### 1. Memory Management
```bash
# Monitor memory usage
pm2 monit

# Set memory limits
pm2 restart crypto-web-backend --max-memory-restart 1G
```

### 2. Database Optimization
```bash
# MongoDB optimization
mongo
use crypto-web
db.createIndex({ "symbol": 1, "timestamp": -1 })
db.createIndex({ "createdAt": 1 }, { expireAfterSeconds: 86400 })
```

### 3. Redis Optimization
```bash
# Monitor Redis memory
redis-cli info memory

# Set memory limits
redis-cli config set maxmemory 2gb
redis-cli config set maxmemory-policy allkeys-lru
```

## 🔄 Backup and Recovery

### 1. Database Backup
```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/var/backups/crypto-web"

mkdir -p $BACKUP_DIR

# Backup MongoDB
mongodump --db crypto-web --out $BACKUP_DIR/mongodb_$DATE

# Backup Redis
redis-cli BGSAVE
cp /var/lib/redis/dump.rdb $BACKUP_DIR/redis_$DATE.rdb

# Compress backups
tar -czf $BACKUP_DIR/backup_$DATE.tar.gz $BACKUP_DIR/mongodb_$DATE $BACKUP_DIR/redis_$DATE.rdb

# Clean old backups (keep last 7 days)
find $BACKUP_DIR -name "backup_*.tar.gz" -mtime +7 -delete

echo "Backup completed: backup_$DATE.tar.gz"
```

### 2. Automated Backups
```bash
# Add to crontab (daily backup at 2 AM)
echo "0 2 * * * /path/to/backup.sh" | crontab -
```

## 🚨 Troubleshooting

### Common Issues

1. **Memory Leaks**
```bash
# Check memory usage
pm2 monit

# Restart with memory limit
pm2 restart crypto-web-backend --max-memory-restart 1G
```

2. **WebSocket Connection Issues**
```bash
# Check WebSocket stats
curl http://localhost:5000/api/websocket/stats

# Restart WebSocket services
pm2 restart crypto-web-backend
```

3. **Redis Connection Issues**
```bash
# Check Redis status
redis-cli ping

# Restart Redis
sudo systemctl restart redis
```

4. **Database Connection Issues**
```bash
# Check MongoDB status
sudo systemctl status mongod

# Restart MongoDB
sudo systemctl restart mongod
```

### Log Analysis
```bash
# View application logs
pm2 logs crypto-web-backend --lines 100

# View error logs
pm2 logs crypto-web-backend --err --lines 50

# Monitor real-time
pm2 logs crypto-web-backend --raw
```

## 📊 Performance Monitoring

### 1. System Metrics
```bash
# Install monitoring tools
sudo apt install htop iotop nethogs -y

# Monitor system resources
htop
iotop
nethogs
```

### 2. Application Metrics
```bash
# PM2 monitoring
pm2 monit

# Custom metrics endpoint
curl http://localhost:5000/api/stats
```

### 3. Set up Grafana (Optional)
```bash
# Install Grafana
wget -q -O - https://packages.grafana.com/gpg.key | sudo apt-key add -
echo "deb https://packages.grafana.com/oss/deb stable main" | sudo tee /etc/apt/sources.list.d/grafana.list
sudo apt update
sudo apt install grafana -y
sudo systemctl start grafana-server
sudo systemctl enable grafana-server
```

## ✅ Deployment Checklist

- [ ] Server requirements met
- [ ] Dependencies installed
- [ ] Environment configured
- [ ] Redis configured and running
- [ ] MongoDB configured and running
- [ ] Application built and tested
- [ ] PM2 configured and running
- [ ] SSL certificate installed
- [ ] Nginx configured
- [ ] Firewall configured
- [ ] Monitoring set up
- [ ] Backup system configured
- [ ] Health checks passing
- [ ] Performance optimized
- [ ] Security hardened

## 🎯 Next Steps

1. **Set up CI/CD pipeline** with GitHub Actions
2. **Configure load balancer** for multiple servers
3. **Set up monitoring dashboard** with Grafana
4. **Implement automated scaling** based on load
5. **Set up alerting** for critical issues
6. **Configure log aggregation** with ELK stack

Your production-ready crypto chart system is now deployed and ready to handle real-time trading data at scale! 🚀 