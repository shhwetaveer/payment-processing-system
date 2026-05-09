const app = require('./app');
const config = require('./src/config');
const logger = require('./src/utils/logger');
const { startRetryScheduler } = require('./src/services/retry.service');

const PORT = config.port;

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  startRetryScheduler();
});