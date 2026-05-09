const prisma = require('../db');
const { simulateGateway } = require('./gateway.service');
const { acquireLock, releaseLock } = require('../utils/asyncLock');
const logger = require('../utils/logger');

const PaymentStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
};

// Create a new payment
const createPayment = async ({ amount, currency, idempotencyKey }) => {
  // Check idempotency — if same key exists return existing payment
  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey },
  });

  if (existing) {
    logger.info('Duplicate request — returning existing payment', { idempotencyKey });
    return existing;
  }

  const payment = await prisma.payment.create({
    data: {
      amount,
      currency,
      idempotencyKey,
      status: PaymentStatus.PENDING,
    },
  });

  await prisma.paymentEvent.create({
    data: {
      paymentId: payment.id,
      event: 'PAYMENT_CREATED',
      data: JSON.stringify({ amount, currency }),
    },
  });

  logger.info('Payment created', { paymentId: payment.id, amount, currency });
  return payment;
};

// Process a payment
const processPayment = async (paymentId) => {
  await acquireLock(paymentId);

  try {
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });

    if (!payment) throw new Error('Payment not found');

    if (payment.status === PaymentStatus.SUCCESS) {
      logger.info('Payment already succeeded', { paymentId });
      return payment;
    }

    if (payment.status === PaymentStatus.FAILED) {
      throw new Error('Payment has permanently failed');
    }

    if (payment.status === PaymentStatus.PROCESSING) {
      throw new Error('Payment is already being processed');
    }

    // Move to PROCESSING
    await prisma.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.PROCESSING },
    });

    await prisma.paymentEvent.create({
      data: { paymentId, event: 'PROCESSING_STARTED' },
    });

    logger.info('Payment processing started', { paymentId });

    try {
      const result = await simulateGateway(paymentId, payment.amount);

      // SUCCESS
      const updated = await prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: PaymentStatus.SUCCESS,
          gatewayRef: result.gatewayRef,
          retryCount: payment.retryCount + 1,
        },
      });

      await prisma.paymentEvent.create({
        data: { paymentId, event: 'PAYMENT_SUCCESS', data: JSON.stringify(result) },
      });

      logger.info('Payment succeeded', { paymentId, gatewayRef: result.gatewayRef });
      return updated;

    } catch (gatewayError) {
      const retryCount = payment.retryCount + 1;
      const hasRetriesLeft = retryCount < payment.maxRetries;

      // Exponential backoff delay
      const delay = Math.pow(2, retryCount) * 1000;
      const nextRetryAt = hasRetriesLeft ? new Date(Date.now() + delay) : null;

      const updatedStatus = hasRetriesLeft ? PaymentStatus.PENDING : PaymentStatus.FAILED;

      await prisma.payment.update({
        where: { id: paymentId },
        data: {
          status: updatedStatus,
          retryCount,
          nextRetryAt,
        },
      });

      await prisma.paymentEvent.create({
        data: {
          paymentId,
          event: hasRetriesLeft ? 'PAYMENT_RETRY_SCHEDULED' : 'PAYMENT_FAILED',
          data: JSON.stringify({ error: gatewayError.message, retryCount, nextRetryAt }),
        },
      });

      logger.warn(hasRetriesLeft ? 'Payment failed — retry scheduled' : 'Payment permanently failed', {
        paymentId,
        retryCount,
        nextRetryAt,
      });

      return prisma.payment.findUnique({ where: { id: paymentId } });
    }

  } finally {
    releaseLock(paymentId);
  }
};

// Get payment by ID
const getPaymentById = async (paymentId) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { events: true },
  });
  if (!payment) throw new Error('Payment not found');
  return payment;
};

// Get all payments
const getAllPayments = async () => {
  return prisma.payment.findMany({ orderBy: { createdAt: 'desc' } });
};

module.exports = { createPayment, processPayment, getPaymentById, getAllPayments, PaymentStatus };