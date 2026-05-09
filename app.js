const express = require('express');
const app = express();
const paymentRoutes = require('./src/routes/payment.routes');
const webhookRoutes = require('./src/routes/webhook.routes');
const errorHandler = require('./src/middleware/errorHandler');
const rateLimiter = require('./src/middleware/rateLimiter');
const logger = require('./src/utils/logger');

app.use(express.json());
app.use(rateLimiter);

// Request logger
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Routes
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/webhooks', webhookRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Error handler
app.use(errorHandler);

module.exports = app;