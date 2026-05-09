const prisma = require('../db');
const { processPayment } = require('./payment.service');
const logger = require('../utils/logger');

let retryInterval = null;

const startRetryScheduler = () => {
  logger.info('Retry scheduler started');

  retryInterval = setInterval(async () => {
    try {
      const now = new Date();

      // Find all payments due for retry
      const payments = await prisma.payment.findMany({
        where: {
          status: 'PENDING',
          retryCount: { gt: 0 },
          nextRetryAt: { lte: now },
        },
      });

      if (payments.length > 0) {
        logger.info(`Found ${payments.length} payment(s) due for retry`);
      }

      for (const payment of payments) {
        logger.info('Retrying payment', {
          paymentId: payment.id,
          retryCount: payment.retryCount,
        });
        await processPayment(payment.id);
      }

    } catch (error) {
      logger.error('Retry scheduler error', { message: error.message });
    }
  }, 5000); // runs every 5 seconds
};

const stopRetryScheduler = () => {
  if (retryInterval) {
    clearInterval(retryInterval);
    logger.info('Retry scheduler stopped');
  }
};

module.exports = { startRetryScheduler, stopRetryScheduler };