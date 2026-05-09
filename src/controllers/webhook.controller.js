const { handleWebhook } = require('../services/webhook.service');
const logger = require('../utils/logger');

const handle = async (req, res, next) => {
  try {
    const { paymentId, eventType, payload } = req.body;

    if (!paymentId || !eventType) {
      return res.status(400).json({ success: false, error: 'paymentId and eventType are required' });
    }

    const result = await handleWebhook({ paymentId, eventType, payload });

    if (result.duplicate) {
      return res.status(200).json({ success: true, message: 'Duplicate webhook ignored' });
    }

    if (result.conflict) {
      return res.status(200).json({ success: true, message: 'Conflicting webhook ignored', currentStatus: result.currentStatus });
    }

    res.status(200).json({ success: true, message: 'Webhook processed' });
  } catch (error) {
    next(error);
  }
};

module.exports = { handle };