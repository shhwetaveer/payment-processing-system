const locks = new Map();

const acquireLock = async (key) => {
  if (locks.has(key)) {
    throw new Error(`Payment ${key} is already being processed`);
  }
  locks.set(key, true);
};

const releaseLock = (key) => {
  locks.delete(key);
};

module.exports = { acquireLock, releaseLock };