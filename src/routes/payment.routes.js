const express = require('express');
const router = express.Router();
const { create, process, getOne, getAll } = require('../controllers/payment.controller');
const validate = require('../middleware/validate');
const { z } = require('zod');

const createPaymentSchema = z.object({
  amount: z.number().positive(),
  currency: z.string().min(3).max(3),
});

router.post('/', validate(createPaymentSchema), create);
router.post('/:id/process', process);
router.get('/:id', getOne);
router.get('/', getAll);

module.exports = router;