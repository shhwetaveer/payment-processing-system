require('dotenv').config();

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  payment: {
    maxRetries: 3,
    baseRetryDelay: 1000, // 1 second
  },
};