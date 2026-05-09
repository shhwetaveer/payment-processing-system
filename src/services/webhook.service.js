const prisma = require('../db');
const logger = require('../utils/logger');

const handleWebhook = async ({ paymentId, eventType, payload }) => {
  // Check for duplicate webhook
  const existing = await prisma.webhookEvent.findFirst({
    where: {
      paymentId,
      eventType,
      processed: true,
    },
  });

  if (existing) {
    logger.warn('Duplicate webhook received — ignoring', { paymentId, eventType });
    return { duplicate: true };
  }

  // Store webhook event
  const webhookEvent = await prisma.webhookEvent.create({
    data: {
      paymentId,
      eventType,
      payload: JSON.stringify(payload),
      processed: false,
    },
  });

  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });

  if (!payment) {
    logger.error('Webhook received for unknown payment', { paymentId });
    throw new Error('Payment not found');
  }

  // Handle conflicting states
  if (payment.status === 'SUCCESS' && eventType === 'PAYMENT_FAILED') {
    logger.warn('Conflicting webhook — payment already succeeded', { paymentId });
    await prisma.webhookEvent.update({
      where: { id: webhookEvent.id },
      data: { processed: true },
    });
    return { conflict: true, currentStatus: payment.status };
  }

  if (payment.status === 'FAILED' && eventType === 'PAYMENT_SUCCESS') {
    logger.warn('Conflicting webhook — payment already failed', { paymentId });
    await prisma.webhookEvent.update({
      where: { id: webhookEvent.id },
      data: { processed: true },
    });
    return { conflict: true, currentStatus: payment.status };
  }

  // Update payment status based on webhook
  if (eventType === 'PAYMENT_SUCCESS') {
    await prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'SUCCESS',
        gatewayRef: payload.gatewayRef || null,
      },
    });
    logger.info('Payment marked SUCCESS via webhook', { paymentId });
  }

  if (eventType === 'PAYMENT_FAILED') {
    await prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'FAILED' },
    });
    logger.info('Payment marked FAILED via webhook', { paymentId });
  }

  // Mark webhook as processed
  await prisma.webhookEvent.update({
    where: { id: webhookEvent.id },
    data: { processed: true },
  });

  logger.info('Webhook processed', { paymentId, eventType });
  return { success: true };
};

module.exports = { handleWebhook };