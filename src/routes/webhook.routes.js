const express = require('express');
const router = express.Router();
const { handle } = require('../controllers/webhook.controller');

router.post('/', handle);

module.exports = router;