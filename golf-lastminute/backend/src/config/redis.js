const Redis = require('ioredis');
const config = require('./index');
const logger = require('../utils/logger');

let client = null;

function getRedisClient() {
  if (!client) {
    client = new Redis(config.redis.url, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times) => Math.min(times * 50, 2000),
      lazyConnect: true,
    });
    client.on('connect', () => logger.info('Redis connected'));
    client.on('error', (err) => logger.error('Redis error', { error: err.message }));
  }
  return client;
}

module.exports = { getRedisClient };
