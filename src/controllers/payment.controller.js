const { createPayment, processPayment, getPaymentById, getAllPayments } = require('../services/payment.service');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

const create = async (req, res, next) => {
  try {
    const { amount, currency } = req.body;
    const idempotencyKey = req.headers['idempotency-key'] || uuidv4();

    const payment = await createPayment({ amount, currency, idempotencyKey });
    res.status(201).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

const process = async (req, res, next) => {
  try {
    const { id } = req.params;
    const payment = await processPayment(id);
    res.status(200).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

const getOne = async (req, res, next) => {
  try {
    const { id } = req.params;
    const payment = await getPaymentById(id);
    res.status(200).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

const getAll = async (req, res, next) => {
  try {
    const payments = await getAllPayments();
    res.status(200).json({ success: true, count: payments.length, payments });
  } catch (error) {
    next(error);
  }
};

module.exports = { create, process, getOne, getAll };