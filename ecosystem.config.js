module.exports = {
  apps: [
    {
      name: 'crypto-web-backend',
      script: 'dist/app.js',
      instances: 'max', // Use all available CPU cores
      exec_mode: 'cluster',
      env: {
        NODE_ENV: 'development',
        PORT: 5000,
        SERVER_ID: 'dev-1'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 5000,
        SERVER_ID: 'prod-1'
      },
      env_staging: {
        NODE_ENV: 'staging',
        PORT: 5000,
        SERVER_ID: 'staging-1'
      },
      // Monitoring and logging
      log_file: './logs/combined.log',
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      
      // Auto-restart settings
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      
      // Health check
      health_check_grace_period: 3000,
      health_check_fatal_exceptions: true,
      
      // Performance settings
      node_args: '--max-old-space-size=2048',
      
      // Environment variables
      env_file: '.env',
      
      // Restart settings
      min_uptime: '10s',
      max_restarts: 10,
      
      // Kill timeout
      kill_timeout: 5000,
      
      // Wait ready
      wait_ready: true,
      listen_timeout: 10000,
      
      // Metrics
      pmx: true,
      
      // Cron restart (optional - restart every 24 hours)
      cron_restart: '0 0 * * *'
    }
  ],
  
  deploy: {
    production: {
      user: 'ubuntu',
      host: 'your-production-server.com',
      ref: 'origin/main',
      repo: 'git@github.com:yourusername/crypto-web.git',
      path: '/var/www/crypto-web',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env production',
      'pre-setup': ''
    },
    staging: {
      user: 'ubuntu',
      host: 'your-staging-server.com',
      ref: 'origin/develop',
      repo: 'git@github.com:yourusername/crypto-web.git',
      path: '/var/www/crypto-web-staging',
      'pre-deploy-local': '',
      'post-deploy': 'npm install && npm run build && pm2 reload ecosystem.config.js --env staging',
      'pre-setup': ''
    }
  }
}; 