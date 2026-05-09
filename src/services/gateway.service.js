const logger = require('../utils/logger');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const simulateGateway = async (paymentId, amount) => {
  const random = Math.random();

  // 10% chance → timeout
  if (random < 0.1) {
    logger.warn('Gateway timeout', { paymentId });
    await sleep(5000);
    throw new Error('GATEWAY_TIMEOUT');
  }

  // 20% chance → failure
  if (random < 0.3) {
    logger.warn('Gateway failure', { paymentId });
    throw new Error('GATEWAY_FAILURE');
  }

  // 70% chance → success
  const delay = Math.floor(Math.random() * 1000) + 200;
  await sleep(delay);

  logger.info('Gateway success', { paymentId, amount });

  return {
    gatewayRef: `GW-${Date.now()}`,
    status: 'SUCCESS',
  };
};

module.exports = { simulateGateway };